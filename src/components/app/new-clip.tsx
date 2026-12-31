"use client";
import * as React from "react";
import { useRouter } from "next/navigation";
import { ACCEPT, projectFromBlob, readAudio, sampleProject, UploadError } from "@/lib/project";
import { useStore } from "@/lib/store";
import type { TemplateId } from "@/lib/types";
import { NewClipDialog } from "./new-clip-dialog";
import { rememberBuffer } from "@/lib/buffer-cache";

type Tab = "upload" | "link";
interface Ctx {
  /** Opens the "New clip" dialog, optionally with a file already chosen. */
  open: (o?: { tab?: Tab; file?: File }) => void;
  /** Opens the system file picker; the chosen file lands in the dialog. */
  pick: () => void;
  fromSample: (template?: TemplateId) => Promise<void>;
  busy: null | "sample";
  error: string | null;
}
const NewClipCtx = React.createContext<Ctx | null>(null);

export function NewClipProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const addProject = useStore((s) => s.addProject);
  const brand = useStore((s) => s.brand);
  const tpl = useStore((s) => s.onboarding.template);
  const ratio = useStore((s) => s.settings.defaultRatio);
  const [state, setState] = React.useState<{ open: boolean; tab: Tab; file?: File; key: number }>({ open: false, tab: "upload", key: 0 });
  const [busy, setBusy] = React.useState<null | "sample">(null);
  const [error, setError] = React.useState<string | null>(null);
  const ref = React.useRef<HTMLInputElement>(null);

  const open = React.useCallback((o: { tab?: Tab; file?: File } = {}) => setState((s) => ({ open: true, tab: o.tab ?? "upload", file: o.file, key: s.key + 1 })), []);
  const fromSample = React.useCallback(async (template?: TemplateId) => {
    setError(null); setBusy("sample");
    try {
      const p = await sampleProject({ template: template ?? tpl, ratio, brand });
      addProject(p);
      router.push(`/editor?id=${p.id}`);
    } catch { setError("Couldn’t create the sample clip in this browser."); }
    finally { setBusy(null); }
  }, [addProject, brand, ratio, router, tpl]);

  return (
    <NewClipCtx.Provider value={{ open, pick: () => ref.current?.click(), fromSample, busy, error }}>
      {children}
      <input ref={ref} type="file" accept={ACCEPT} className="hidden" data-testid="file-input" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) open({ file: f }); }} />
      <NewClipDialog key={state.key} open={state.open} onOpenChange={(o: boolean) => setState((s) => ({ ...s, open: o }))} initialTab={state.tab} initialFile={state.file} />
    </NewClipCtx.Provider>
  );
}

export function useNewClip() {
  const c = React.useContext(NewClipCtx);
  if (!c) throw new Error("useNewClip must be used inside NewClipProvider");
  return c;
}

/** Turns a decoded file into a project and routes to the next step. */
export function useCreateProject() {
  const router = useRouter();
  const addProject = useStore((s) => s.addProject);
  const brand = useStore((s) => s.brand);
  const tpl = useStore((s) => s.onboarding.template);
  const ratio = useStore((s) => s.settings.defaultRatio);
  return React.useCallback(async (blob: Blob, name: string, buffer: AudioBuffer, findMoments: boolean) => {
    const p = await projectFromBlob(blob, name, { template: tpl, ratio, brand }, buffer);
    rememberBuffer(p.audioId, buffer);
    addProject({ ...p, status: findMoments ? "processing" : "draft" });
    router.push(findMoments ? `/clip/processing?id=${p.id}` : `/editor?id=${p.id}`);
  }, [addProject, brand, ratio, router, tpl]);
}

export { readAudio, UploadError };
