"use client";
import * as React from "react";
import { useRouter } from "next/navigation";
import { ACCEPT, projectFromBlob, sampleProject, UploadError } from "@/lib/project";
import { useStore } from "@/lib/store";

/** File picker + sample flow shared by the sidebar, dashboard and empty states. */
export function useNewClip() {
  const router = useRouter();
  const ref = React.useRef<HTMLInputElement>(null);
  const addProject = useStore((s) => s.addProject);
  const brand = useStore((s) => s.brand);
  const tpl = useStore((s) => s.onboarding.template);
  const ratio = useStore((s) => s.settings.defaultRatio);
  const [busy, setBusy] = React.useState<null | "upload" | "sample">(null);
  const [error, setError] = React.useState<string | null>(null);

  const fromFile = React.useCallback(async (file: File) => {
    setError(null); setBusy("upload");
    try {
      const p = await projectFromBlob(file, file.name, { template: tpl, ratio, brand });
      addProject(p);
      router.push(`/editor?id=${p.id}`);
    } catch (e) {
      setError(e instanceof UploadError ? e.message : "Something went wrong reading that file. Please try again.");
    } finally { setBusy(null); }
  }, [addProject, brand, ratio, router, tpl]);

  const fromSample = React.useCallback(async () => {
    setError(null); setBusy("sample");
    try {
      const p = await sampleProject({ template: tpl, ratio, brand });
      addProject(p);
      router.push(`/editor?id=${p.id}`);
    } catch { setError("Couldn’t create the sample clip in this browser."); }
    finally { setBusy(null); }
  }, [addProject, brand, ratio, router, tpl]);

  const input = (
    <input ref={ref} type="file" accept={ACCEPT} className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) fromFile(f); e.target.value = ""; }} />
  );
  return { pick: () => ref.current?.click(), input, fromFile, fromSample, busy, error, setError };
}
