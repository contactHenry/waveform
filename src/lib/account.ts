"use client";
import type { Session } from "@supabase/supabase-js";
import { clear as clearLocalFiles, get as getLocalFile } from "idb-keyval";
import { supabase } from "./supabase";
import { useStore } from "./store";
import * as cloud from "./cloud";
import { FREE_PLAN, type Plan, type PlanId } from "./plan";
import type { Project } from "./types";

/**
 * Keeps the signed-in account in step with Supabase.
 * The zustand store stays the app's single source of truth in the browser; this module loads it on sign-in
 * and writes every change back (debounced), so pages never talk to the database directly.
 */
let currentUserId: string | null = null;
let applying = false;
let unsubscribe: (() => void) | null = null;
let timer: ReturnType<typeof setTimeout> | undefined;
const dirtyProjects = new Set<string>();
let profileDirty = false;
let queue: Promise<void> = Promise.resolve();

const PENDING_KEY = "waveform-pending-uploads";
type Pending = { bucket: "audio" | "exports"; id: string };
const readPending = (): Pending[] => { try { return JSON.parse(localStorage.getItem(PENDING_KEY) || "[]"); } catch { return []; } };
const writePending = (l: Pending[]) => localStorage.setItem(PENDING_KEY, JSON.stringify(l));

const planFrom = (id: string): Plan => (id === "creator" || id === "studio" ? { id: id as PlanId, status: "active" } : FREE_PLAN);
const filled = (o: unknown) => !!o && typeof o === "object" && Object.keys(o as object).length > 0;

/** Uploads a file in the background; if it fails it is retried the next time the app opens. */
export function uploadInBackground(bucket: Pending["bucket"], id: string, blob: Blob) {
  const uid = useStore.getState().user?.id;
  if (!uid) return;
  writePending([...readPending().filter((p) => !(p.bucket === bucket && p.id === id)), { bucket, id }]);
  cloud.uploadFile(bucket, uid, id, blob)
    .then(() => writePending(readPending().filter((p) => !(p.bucket === bucket && p.id === id))))
    .catch(() => useStore.getState().setSync("error"));
}

async function retryPending() {
  for (const p of readPending()) {
    const blob = await getLocalFile<Blob>(`${p.bucket === "audio" ? "audio" : "export"}:${p.id}`);
    if (blob) uploadInBackground(p.bucket, p.id, blob);
    else writePending(readPending().filter((x) => !(x.bucket === p.bucket && x.id === p.id)));
  }
}

async function wipeBrowser() {
  stopSync();
  applying = true;
  useStore.getState().resetAccount();
  applying = false;
  dirtyProjects.clear(); profileDirty = false;
  localStorage.removeItem(PENDING_KEY);
  await clearLocalFiles().catch(() => {});
}

async function handleSession(session: Session | null) {
  const store = useStore.getState();
  if (!session) {
    if (currentUserId || store.user) await wipeBrowser();
    currentUserId = null;
    useStore.getState().setHydrated();
    return;
  }
  const u = session.user;
  if (currentUserId === u.id) { useStore.getState().setHydrated(); return; } // token refresh or a second tab
  currentUserId = u.id;

  const local = useStore.getState();
  // The browser cache is trusted only if it belongs to this account (or to the device-only preview with the same email).
  const sameOwner = local.user?.id === u.id || (!local.user?.id && !!local.user?.email && local.user.email.toLowerCase() === (u.email ?? "").toLowerCase());
  if (!sameOwner) await wipeBrowser();
  const base = useStore.getState();

  try {
    const { profile, projects, publicIds } = await cloud.loadAccount(u.id);
    const byId = new Map(projects.map((p) => [p.id, p]));
    const toUpload: Project[] = [];
    if (sameOwner) for (const p of base.projects) {
      const remote = byId.get(p.id);
      if (!remote || p.updatedAt > remote.updatedAt) { byId.set(p.id, p); toUpload.push(p); }
    }
    const meta = u.user_metadata ?? {};
    applying = true;
    useStore.getState().applyAccount({
      user: {
        id: u.id,
        email: u.email ?? "",
        name: profile?.name || meta.full_name || meta.name || (u.email ?? "").split("@")[0],
        avatar: profile?.avatar_url || meta.avatar_url || "",
        bio: profile?.bio ?? "",
      },
      onboarding: { ...base.onboarding, ...(profile?.onboarding as object) },
      brand: { ...base.brand, ...profile?.brand },
      settings: { ...base.settings, ...(profile?.settings as object) },
      exportsUsed: Math.max(profile?.exports_used ?? 0, sameOwner ? base.exportsUsed : 0),
      plan: planFrom(profile?.plan ?? "free"),
      projects: [...byId.values()].sort((a, b) => b.updatedAt - a.updatedAt),
      publicIds,
    });
    applying = false;
    startSync();
    // Bring a device-only preview account up to the cloud the first time it signs in.
    if (toUpload.length) {
      toUpload.forEach((p) => dirtyProjects.add(p.id));
      for (const audioId of new Set(toUpload.map((p) => p.audioId))) {
        const blob = await getLocalFile<Blob>(`audio:${audioId}`);
        if (blob) uploadInBackground("audio", audioId, blob);
      }
    }
    if (sameOwner && (!filled(profile?.onboarding) || !filled(profile?.brand))) profileDirty = true;
    if (toUpload.length || profileDirty) schedule();
    retryPending();
    useStore.getState().setSync("saved");
  } catch {
    applying = false;
    useStore.getState().applyAccount({ ...base, user: { id: u.id, email: u.email ?? "", name: (u.email ?? "").split("@")[0], avatar: "", bio: "" } });
    useStore.getState().setSync("error");
  }
  useStore.getState().setHydrated();
}

function startSync() {
  stopSync();
  unsubscribe = useStore.subscribe((s, prev) => {
    if (applying || !s.user || !currentUserId) return;
    let changed = false;
    if (s.user !== prev.user || s.onboarding !== prev.onboarding || s.brand !== prev.brand || s.settings !== prev.settings || s.exportsUsed !== prev.exportsUsed) { profileDirty = true; changed = true; }
    if (s.projects !== prev.projects) {
      changed = true;
      const before = new Map(prev.projects.map((p) => [p.id, p]));
      const now = new Set<string>();
      for (const p of s.projects) { now.add(p.id); if (before.get(p.id) !== p) dirtyProjects.add(p.id); }
      const removed = prev.projects.filter((p) => !now.has(p.id));
      if (removed.length) removeClips(removed, s.projects);
    }
    // Only real data changes schedule a save (the sync flag itself also passes through here).
    if (changed && (profileDirty || dirtyProjects.size)) schedule();
  });
  window.addEventListener("pagehide", flushNow);
}

function stopSync() {
  unsubscribe?.(); unsubscribe = null;
  clearTimeout(timer);
  if (typeof window !== "undefined") window.removeEventListener("pagehide", flushNow);
}

function schedule(delay = 800) {
  useStore.getState().setSync("saving");
  clearTimeout(timer);
  timer = setTimeout(flushNow, delay);
}

function flushNow() {
  clearTimeout(timer);
  queue = queue.then(flush, flush);
  return queue;
}

async function flush() {
  const uid = currentUserId;
  const s = useStore.getState();
  if (!uid || !s.user) return;
  const ids = [...dirtyProjects]; dirtyProjects.clear();
  const sendProfile = profileDirty; profileDirty = false;
  try {
    if (sendProfile) await cloud.saveProfile(uid, {
      name: s.user.name, avatar_url: s.user.avatar, bio: s.user.bio,
      onboarding: s.onboarding as unknown as Record<string, unknown>, brand: s.brand,
      settings: s.settings as unknown as Record<string, unknown>, exports_used: s.exportsUsed,
    });
    await cloud.upsertProjects(uid, s.projects.filter((p) => ids.includes(p.id)));
    if (!dirtyProjects.size && !profileDirty) useStore.getState().setSync("saved");
  } catch {
    ids.forEach((id) => dirtyProjects.add(id));
    if (sendProfile) profileDirty = true;
    useStore.getState().setSync("error");
    clearTimeout(timer);
    timer = setTimeout(flushNow, 5000); // retry while the tab is open
  }
}

async function removeClips(removed: Project[], remaining: Project[]) {
  const uid = currentUserId;
  if (!uid) return;
  removed.forEach((p) => dirtyProjects.delete(p.id));
  try {
    await cloud.deleteProjects(removed.map((p) => p.id));
    await cloud.removeFiles("exports", uid, removed.flatMap((p) => p.exports.map((e) => e.id)));
    const stillUsed = new Set(remaining.map((p) => p.audioId));
    await cloud.removeFiles("audio", uid, [...new Set(removed.map((p) => p.audioId))].filter((a) => a && !stillUsed.has(a)));
  } catch { useStore.getState().setSync("error"); }
}

// ── Public API ────────────────────────────────────────────────────────
let started = false;
export function startAccount(onRecovery: () => void) {
  if (started) return;
  started = true;
  supabase.auth.onAuthStateChange((event, session) => {
    if (event === "PASSWORD_RECOVERY") onRecovery();
    // Defer: Supabase must not be called from inside this callback.
    setTimeout(() => { queue = queue.then(() => handleSession(session)); }, 0);
  });
}

export async function signOut() {
  await flushNow().catch(() => {});
  await supabase.auth.signOut();
}

export async function deleteMyAccount() {
  const uid = currentUserId;
  if (!uid) return;
  stopSync();
  await cloud.deleteAccount(uid);
  await supabase.auth.signOut().catch(() => {});
  await wipeBrowser();
  currentUserId = null;
}

/** Turns a clip's public share link on (or off) and returns the URL. */
export async function setShareLink(id: string, on = true) {
  await flushNow();
  if (on) await cloud.makePublic(id); else await cloud.makePrivate(id);
  useStore.getState().setPublic(id, on);
  return `${window.location.origin}/share/?id=${id}`;
}
