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
  user: { name: string; email: string; avatar: string; bio: string } | null;
  onboarding: { done: boolean; contentType: string; platforms: PlatformId[]; template: TemplateId };
  brand: BrandKit;
  projects: Project[];
  exportsUsed: number;
  /** Set by billing once checkout is connected; every account starts on Free. */
  plan: Plan;
  settings: Settings;
  setHydrated: () => void;
  signUp: (email: string, name?: string) => void;
  signOut: () => void;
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

export const useStore = create<State>()(
  persist(
    (set, get) => ({
      hydrated: false,
      user: null,
      onboarding: { done: false, contentType: "podcast", platforms: ["tiktok", "instagram"], template: "signal" },
      brand: { showName: "", handle: "", color: "#ff4f1a", font: "DM Sans", captionStyle: "karaoke" },
      projects: [],
      exportsUsed: 0,
      plan: FREE_PLAN,
      settings: {
        notifications: defaultNotifications,
        quietHours: true,
        connected: {},
        rss: "",
        language: "en-US",
        timezone: "Africa/Lagos",
        defaultRatio: "9:16",
      },
      setHydrated: () => set({ hydrated: true }),
      signUp: (email, name) =>
        set({
          user: {
            email,
            name: name || email.split("@")[0].replace(/[._-]/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()),
            avatar: "/avatar-ada.jpg",
            bio: "",
          },
        }),
      signOut: () => set({ user: null }),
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
      partialize: ({ hydrated, ...rest }) => rest, // eslint-disable-line @typescript-eslint/no-unused-vars
      onRehydrateStorage: () => (state) => state?.setHydrated(),
    }
  )
);
