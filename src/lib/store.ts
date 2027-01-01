"use client";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { BrandKit, Project, Ratio, TemplateId } from "./types";
import type { PlatformId } from "@/components/brand/platform-icons";
import { uid } from "./utils";
import { FREE_PLAN, type Plan } from "./plan";

export const FREE_EXPORTS = 5;

interface Settings {
  notifications: Record<string, { email: boolean; inapp: boolean }>;
  quietHours: boolean;
  connected: Partial<Record<PlatformId, { handle: string; autoPost: boolean; since: number }>>;
  rss: string;
  language: string;
  timezone: string;
  defaultRatio: Ratio;
}

interface State {
  hydrated: boolean;
  user: { id: string; name: string; email: string; avatar: string; bio: string } | null;
  /** Clip ids whose public share link is on. */
  publicIds: string[];
  /** Cloud save state, shown next to the editor title. */
  sync: "saved" | "saving" | "error";
  onboarding: { done: boolean; contentType: string; platforms: PlatformId[]; template: TemplateId };
  brand: BrandKit;
  projects: Project[];
  exportsUsed: number;
  /** Set by billing once checkout is connected; every account starts on Free. */
  plan: Plan;
  settings: Settings;
  setHydrated: () => void;
  /** Replaces everything with the signed-in account loaded from the cloud. */
  applyAccount: (a: Pick<State, "user" | "onboarding" | "brand" | "projects" | "exportsUsed" | "plan" | "settings" | "publicIds">) => void;
  /** Clears the account from memory and this browser (used on sign-out). */
  resetAccount: () => void;
  setPublic: (id: string, on: boolean) => void;
  setSync: (s: State["sync"]) => void;
  updateUser: (u: Partial<NonNullable<State["user"]>>) => void;
  setOnboarding: (o: Partial<State["onboarding"]>) => void;
  setBrand: (b: Partial<BrandKit>) => void;
  addProject: (p: Project) => void;
  updateProject: (id: string, fn: (p: Project) => Partial<Project>) => void;
  deleteProject: (id: string) => void;
  duplicateProject: (id: string) => string | null;
  recordExport: (id: string, e: Project["exports"][number]) => void;
  setSettings: (s: Partial<Settings>) => void;
}

const defaultNotifications = {
  exportFinished: { email: true, inapp: true },
  renderFailed: { email: true, inapp: true },
  postPublished: { email: false, inapp: true },
  usageLimit: { email: true, inapp: true },
  receipts: { email: true, inapp: false },
  digest: { email: true, inapp: false },
  product: { email: false, inapp: false },
};

const initialData = () => ({
  user: null as State["user"],
  publicIds: [] as string[],
  sync: "saved" as State["sync"],
  onboarding: { done: false, contentType: "podcast", platforms: ["tiktok", "instagram"], template: "signal" } as State["onboarding"],
  brand: { showName: "", handle: "", color: "#ff4f1a", font: "DM Sans", captionStyle: "karaoke" } as BrandKit,
  projects: [] as Project[],
  exportsUsed: 0,
  plan: FREE_PLAN as Plan,
  settings: {
    notifications: defaultNotifications,
    quietHours: true,
    connected: {},
    rss: "",
    language: "en-US",
    timezone: "Africa/Lagos",
    defaultRatio: "9:16",
  } as Settings,
});

export const useStore = create<State>()(
  persist(
    (set, get) => ({
      hydrated: false,
      ...initialData(),
      setHydrated: () => set({ hydrated: true }),
      applyAccount: (a) => set(a),
      resetAccount: () => set({ ...initialData() }),
      setPublic: (id, on) => set((s) => ({ publicIds: on ? [...new Set([...s.publicIds, id])] : s.publicIds.filter((x) => x !== id) })),
      setSync: (sync) => set({ sync }),
      updateUser: (u) => set((s) => ({ user: s.user ? { ...s.user, ...u } : s.user })),
      setOnboarding: (o) => set((s) => ({ onboarding: { ...s.onboarding, ...o } })),
      setBrand: (b) => set((s) => ({ brand: { ...s.brand, ...b } })),
      addProject: (p) => set((s) => ({ projects: [p, ...s.projects] })),
      updateProject: (id, fn) =>
        set((s) => ({ projects: s.projects.map((p) => (p.id === id ? { ...p, ...fn(p), updatedAt: Date.now() } : p)) })),
      deleteProject: (id) => set((s) => ({ projects: s.projects.filter((p) => p.id !== id) })),
      duplicateProject: (id) => {
        const p = get().projects.find((x) => x.id === id);
        if (!p) return null;
        const copy: Project = { ...structuredClone(p), id: uid("p_"), title: `${p.title} (copy)`, createdAt: Date.now(), updatedAt: Date.now(), status: "draft", exports: [] };
        set((s) => ({ projects: [copy, ...s.projects] }));
        return copy.id;
      },
      recordExport: (id, e) =>
        set((s) => ({
          exportsUsed: s.exportsUsed + 1,
          projects: s.projects.map((p) => (p.id === id ? { ...p, status: "ready", exports: [e, ...p.exports], updatedAt: Date.now() } : p)),
        })),
      setSettings: (x) => set((s) => ({ settings: { ...s.settings, ...x } })),
    }),
    {
      name: "waveform-v1",
      partialize: ({ hydrated, sync, ...rest }) => rest, // eslint-disable-line @typescript-eslint/no-unused-vars
      // `hydrated` means "the signed-in account is known"; AccountProvider sets it once Supabase answers.
    }
  )
);
