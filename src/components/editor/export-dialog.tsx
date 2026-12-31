"use client";
import * as React from "react";
import Link from "next/link";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/misc";
import { CheckCircle, DownloadSimple, LockSimple, WarningCircle, Sparkle } from "@/components/icons";
import { downloadBlob, exportMp4, exportSupported } from "@/lib/export";
import { FREE_EXPORTS, useStore } from "@/lib/store";
import type { Project } from "@/lib/types";
import { RATIO_SIZE } from "@/lib/templates";
import { formatTime, uid, cn } from "@/lib/utils";
import { useImage } from "@/components/app/audiogram";

type Phase = { k: "idle" } | { k: "rendering"; p: number } | { k: "done"; blob: Blob; w: number; h: number; ms: number } | { k: "error"; msg: string };

export function ExportDialog({ open, onOpenChange, project, buffer }: { open: boolean; onOpenChange: (o: boolean) => void; project: Project; buffer: AudioBuffer | null }) {
  const brand = useStore((s) => s.brand);
  const used = useStore((s) => s.exportsUsed);
  const recordExport = useStore((s) => s.recordExport);
  const updateProject = useStore((s) => s.updateProject);
  const [phase, setPhase] = React.useState<Phase>({ k: "idle" });
  const abort = React.useRef<AbortController | null>(null);
  const art = useImage(project.brand.showArtwork ? brand.artwork : undefined);
  const bg = useImage(project.background.type === "image" ? project.background.image : undefined);
  const left = Math.max(0, FREE_EXPORTS - used);
  const supported = typeof window !== "undefined" && exportSupported();
  const len = project.trim.end - project.trim.start;
  const size = RATIO_SIZE[project.ratio];
  const out = { w: Math.round((size.w * 2) / 3 / 2) * 2, h: Math.round((size.h * 2) / 3 / 2) * 2 };
  const fileName = `${project.title.replace(/[^\w\- ]+/g, "").trim().replace(/\s+/g, "-").toLowerCase() || "clip"}-${project.ratio.replace(":", "x")}.mp4`;

  React.useEffect(() => { if (!open) { abort.current?.abort(); setPhase({ k: "idle" }); } }, [open]);

  const start = async () => {
    if (!buffer) return;
    const ac = new AbortController(); abort.current = ac;
    const t0 = performance.now();
    setPhase({ k: "rendering", p: 0 });
    updateProject(project.id, () => ({ status: "rendering" }));
    try {
      const r = await exportMp4({ project, brand, buffer, artwork: art, bgImage: bg, quality: "720p", watermark: true, signal: ac.signal, onProgress: (p) => setPhase({ k: "rendering", p }) });
      recordExport(project.id, { id: uid("e_"), ratio: project.ratio, createdAt: Date.now(), size: r.blob.size, mime: r.mime });
      setPhase({ k: "done", blob: r.blob, w: r.width, h: r.height, ms: performance.now() - t0 });
      downloadBlob(r.blob, fileName);
    } catch (e) {
      const cancelled = (e as Error).name === "AbortError";
      updateProject(project.id, () => ({ status: cancelled ? "draft" : "failed" }));
      setPhase(cancelled ? { k: "idle" } : { k: "error", msg: (e as Error).message || "The render stopped unexpectedly." });
    }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => { if (phase.k === "rendering" && !o) return; onOpenChange(o); }}>
      <DialogContent title={phase.k === "done" ? "Your clip is ready" : "Export MP4"} description={phase.k === "done" ? "The download started automatically." : "Rendered in your browser — nothing is uploaded."} className="max-w-md">
        {phase.k === "idle" && (
          <div className="grid gap-4">
            <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border bg-border text-sm">
              {[["Format", `MP4 · ${project.ratio}`], ["Resolution", `${out.w} × ${out.h}`], ["Length", formatTime(len, true)], ["Frame rate", "30 fps"]].map(([k, v]) => (
                <div key={k} className="grid gap-0.5 bg-background px-3.5 py-2.5"><dt className="text-xs text-muted-foreground">{k}</dt><dd className="font-mono text-[13px]">{v}</dd></div>
              ))}
            </dl>
            <div className="flex items-start gap-3 rounded-lg bg-brand-muted p-3.5">
              <Sparkle size={18} weight="duotone" className="mt-0.5 shrink-0 text-brand" />
              <div className="grid flex-1 gap-0.5 text-sm">
                <span className="font-medium">Free plan · {left} of {FREE_EXPORTS} exports left</span>
                <span className="text-[13px] text-muted-foreground">Includes a small “made with waveform” mark. Creator unlocks 1080p with no watermark.</span>
              </div>
            </div>
            <div className="flex items-center justify-between gap-2 rounded-lg border px-3.5 py-2.5 text-sm text-muted-foreground">
              <span className="flex items-center gap-2"><LockSimple size={14} />1080p · no watermark</span>
              <Link href="/settings/billing" className="font-medium text-foreground underline-offset-4 hover:underline">Upgrade</Link>
            </div>
            {!supported && <p className="flex items-center gap-2 text-sm text-destructive"><WarningCircle size={16} />This browser can’t encode video. Try a recent Chrome, Edge or Safari.</p>}
            {left === 0 && <p className="flex items-center gap-2 text-sm text-destructive"><WarningCircle size={16} />You’ve used this month’s free exports.</p>}
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
              <Button variant="brand" disabled={!supported || !buffer || left === 0} onClick={start}><DownloadSimple weight="bold" />Export MP4</Button>
            </div>
          </div>
        )}
        {phase.k === "rendering" && (
          <div className="grid gap-4">
            <div className="grid gap-2">
              <div className="flex justify-between text-sm"><span>{phase.p < 0.93 ? "Rendering frames…" : "Finishing the file…"}</span><span className="font-mono text-xs">{Math.round(phase.p * 100)}%</span></div>
              <div className="h-2 overflow-hidden rounded-full bg-muted" role="progressbar" aria-valuenow={Math.round(phase.p * 100)} aria-valuemin={0} aria-valuemax={100}>
                <div className="h-full rounded-full bg-brand transition-[width] duration-200" style={{ width: `${phase.p * 100}%` }} />
              </div>
              <p className="text-xs text-muted-foreground">Keep this tab open. A 30-second clip usually takes under a minute.</p>
            </div>
            <div className="flex justify-end"><Button variant="outline" onClick={() => abort.current?.abort()}>Cancel export</Button></div>
          </div>
        )}
        {phase.k === "done" && (
          <div className="grid gap-4">
            <div className="flex items-center gap-3 rounded-lg border p-3.5">
              <CheckCircle size={28} weight="fill" className="text-success" />
              <div className="grid min-w-0 flex-1 text-sm">
                <span className="truncate font-medium">{fileName}</span>
                <span className="font-mono text-xs text-muted-foreground">{phase.w}×{phase.h} · {(phase.blob.size / 1024 / 1024).toFixed(1)} MB · {(phase.ms / 1000).toFixed(1)} s</span>
              </div>
              <Badge variant="success">Ready</Badge>
            </div>
            <video src={URL.createObjectURL(phase.blob)} controls className={cn("mx-auto max-h-72 rounded-lg bg-black", project.ratio === "16:9" ? "w-full" : "h-72")} />
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => onOpenChange(false)}>Back to editor</Button>
              <Button onClick={() => downloadBlob(phase.blob, fileName)}><DownloadSimple weight="bold" />Download again</Button>
            </div>
          </div>
        )}
        {phase.k === "error" && (
          <div className="grid gap-4">
            <p className="flex items-start gap-2 rounded-lg bg-destructive/10 p-3.5 text-sm text-destructive"><WarningCircle size={18} className="mt-0.5 shrink-0" />{phase.msg}</p>
            <div className="flex justify-end gap-2"><Button variant="outline" onClick={() => onOpenChange(false)}>Close</Button><Button onClick={start}>Try again</Button></div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
