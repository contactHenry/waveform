"use client";
import { supabase } from "./supabase";
import type { BrandKit, Project } from "./types";

export interface CloudProfile {
  id: string;
  name: string;
  avatar_url: string;
  bio: string;
  onboarding: Record<string, unknown>;
  brand: Partial<BrandKit>;
  settings: Record<string, unknown>;
  exports_used: number;
  plan: string;
}

const fail = (what: string, e: { message: string } | null) => { if (e) throw new Error(`${what}: ${e.message}`); };

export async function loadAccount(userId: string) {
  const [{ data: profile, error: pe }, { data: rows, error: re }] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", userId).maybeSingle(),
    supabase.from("projects").select("data, is_public").eq("user_id", userId).order("updated_at", { ascending: false }),
  ]);
  fail("Loading your profile", pe); fail("Loading your projects", re);
  return {
    profile: profile as CloudProfile | null,
    projects: (rows ?? []).map((r) => r.data as Project),
    publicIds: (rows ?? []).filter((r) => r.is_public).map((r) => (r.data as Project).id),
  };
}

export async function saveProfile(userId: string, p: Omit<Partial<CloudProfile>, "id" | "plan">) {
  const { error } = await supabase.from("profiles").update({ ...p, updated_at: new Date().toISOString() }).eq("id", userId);
  fail("Saving your profile", error);
}

export async function upsertProjects(userId: string, list: Project[]) {
  if (!list.length) return;
  const { error } = await supabase.from("projects").upsert(list.map((p) => ({
    id: p.id, user_id: userId, title: p.title, audio_id: p.audioId, data: p,
    created_at: new Date(p.createdAt).toISOString(), updated_at: new Date(p.updatedAt).toISOString(),
  })));
  fail("Saving your clips", error);
}

export async function deleteProjects(ids: string[]) {
  if (!ids.length) return;
  const { error } = await supabase.from("projects").delete().in("id", ids);
  fail("Deleting a clip", error);
}

/** Turns on the public share link for a clip (its audio becomes streamable by link only). */
export async function makePublic(id: string) {
  const { error } = await supabase.from("projects").update({ is_public: true }).eq("id", id);
  fail("Creating the share link", error);
}

export async function makePrivate(id: string) {
  const { error } = await supabase.from("projects").update({ is_public: false }).eq("id", id);
  fail("Turning off the share link", error);
}

export async function loadSharedClip(id: string) {
  const { data, error } = await supabase.rpc("shared_clip", { clip_id: id });
  fail("Loading the clip", error);
  const row = (data as { data: Project; user_id: string; brand: Partial<BrandKit> }[] | null)?.[0];
  return row ? { project: row.data, ownerId: row.user_id, brand: row.brand } : null;
}

// ── Files ──────────────────────────────────────────────────────────────
export async function uploadFile(bucket: "audio" | "exports", userId: string, id: string, blob: Blob) {
  const { error } = await supabase.storage.from(bucket).upload(`${userId}/${id}`, blob, { upsert: true, contentType: blob.type || undefined });
  fail(bucket === "audio" ? "Uploading your audio" : "Saving your export", error);
}

export async function downloadFile(bucket: "audio" | "exports", ownerId: string, id: string) {
  const { data, error } = await supabase.storage.from(bucket).download(`${ownerId}/${id}`);
  return error ? null : data;
}

export async function removeFiles(bucket: "audio" | "exports", userId: string, ids: string[]) {
  if (!ids.length) return;
  await supabase.storage.from(bucket).remove(ids.map((id) => `${userId}/${id}`));
}

async function listAll(bucket: "audio" | "exports", userId: string) {
  const { data } = await supabase.storage.from(bucket).list(userId, { limit: 1000 });
  return (data ?? []).map((f) => f.name);
}

export async function deleteAccount(userId: string) {
  await Promise.all((["audio", "exports"] as const).map(async (b) => removeFiles(b, userId, await listAll(b, userId))));
  const { error } = await supabase.rpc("delete_my_account");
  fail("Deleting your account", error);
}
