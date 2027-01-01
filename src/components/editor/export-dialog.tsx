"use client";
import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Checkbox, Eyebrow, FilterChip, Progress, StatusBadge, SwitchRow } from "@/components/ui/misc";
import { Tooltip } from "@/components/ui/tooltip";
import { DownloadSimple, LockSimple, WarningCircle, Sparkle, Info } from "@/components/icons";
import { downloadBlob, exportMp4, exportSupported } from "@/lib/export";
import { saveExport } from "@/lib/audio-db";
import { toSrt } from "@/lib/srt";
import { FREE_EXPORTS, useStore } from "@/lib/store";
import { PLAN_NAME, watermarkRequired } from "@/lib/plan";
import type { Project, Ratio } from "@/lib/types";
import { RATIO_SIZE } from "@/lib/templates";
import { formatTime, uid, cn } from "@/lib/utils";
import { useImage } from "@/components/app/audiogram";

const RATIOS: Ratio[] = ["9:16", "1:1", "16:9"];
const dims = (r: Ratio, q: "720p" | "1080p") => { const s = RATIO_SIZE[r]; const k = q === "720p" ? 2 / 3 : 1; return { w: Math.round((s.w * k) / 2) * 2, h: Math.round((s.h * k) / 2) * 2 }; };
type Job = { ratio: Ratio; state: "queued" | "rendering" | "ready" | "failed"; p: number; t0?: number; msg?: string };

export function ExportDialog({ open, onOpenChange, project, buffer }: { open: boolean; onOpenChange: (o: boolean) => void; project: Project; buffer: AudioBuffer | null }) {
  const router = useRouter();
  const brand = useStore((s) => s.brand);
  const used = useStore((s) => s.exportsUsed);
  const recordExport = useStore((s) => s.recordExport);
  const updateProject = useStore((s) => s.updateProject);
  const left = Math.max(0, FREE_EXPORTS - used);
  const slug = project.title.replace(/[^\w\- ]+/g, "").trim().replace(/\s+/g, "-").toLowerCase() || "clip";
  const [formats, setFormats] = React.useState<Ratio[]>([project.ratio]);
  const [fps, setFps] = React.useState<30 | 60>(30);
  const [quality, setQuality] = React.useState<"720p" | "1080p">("1080p");
  const [name, setName] = React.useState(slug);
  const [burn, setBurn] = React.useState(true);
  const [srt, setSrt] = React.useState(false);
  const plan = useStore((s) => s.plan);
  const required = watermarkRequired(plan);
  const [mark, setMark] = React.useState(false);
  const watermark = required || mark;
  const [jobs, setJobs] = React.useState<Job[] | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const abort = React.useRef<AbortController | null>(null);
  const art = useImage(project.brand.showArtwork ? brand.artwork : undefined);
  const bg = useImage(project.background.type === "image" ? project.background.image : undefined);
  const supported = typeof window !== "undefined" && exportSupported();
  const len = project.trim.end - project.trim.start;

  React.useEffect(() => { if (open) { setFormats([project.ratio]); setName(slug); setJobs(null); setError(null); } else abort.current?.abort(); }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  const n = formats.length;
  const px = quality === "1080p" ? 2.25 : 1;
  const estMb = Math.max(1, Math.round(len * 0.32 * px * (fps === 60 ? 1.4 : 1) * n));
  const estSec = Math.max(5, Math.round(len * 0.7 * px * (fps === 60 ? 1.8 : 1) * n));
  const toggle = (r: Ratio) => setFormats((f) => (f.includes(r) ? f.filter((x) => x !== r) : RATIOS.filter((x) => f.includes(x) || x === r)));

  const start = async () => {
    if (!buffer || !n) return;
    const ac = new AbortController(); abort.current = ac;
    const list: Job[] = formats.map((ratio) => ({ ratio, state: "queued", p: 0 }));
    setJobs(list); setError(null);
    updateProject(project.id, () => ({ status: "rendering" }));
    const ids: string[] = [];
    const base = name.trim().replace(/[^\w\-]+/g, "-") || slug;
    for (let i = 0; i < list.length; i++) {
      const ratio = list[i].ratio;
      const t0 = performance.now();
      setJobs((j) => j!.map((x, k) => (k === i ? { ...x, state: "rendering", t0 } : x)));
      try {
        const proj: Project = { ...project, ratio, captions: { ...project.captions, enabled: burn && project.captions.enabled } };
        const r = await exportMp4({ project: proj, brand, buffer, artwork: art, bgImage: bg, quality, fps, watermark, signal: ac.signal, onProgress: (p) => setJobs((j) => j!.map((x, k) => (k === i ? { ...x, p } : x))) });
        const id = uid("e_");
        await saveExport(id, r.blob).catch(() => {});
        recordExport(project.id, { id, ratio, createdAt: Date.now(), size: r.blob.size, mime: r.mime, name: `${base}-${ratio.replace(":", "x")}.mp4`, width: r.width, height: r.height });
        ids.push(id);
        setJobs((j) => j!.map((x, k) => (k === i ? { ...x, state: "ready", p: 1 } : x)));
      } catch (e) {
        if ((e as Error).name === "AbortError") { updateProject(project.id, () => ({ status: ids.length ? "ready" : "draft" })); setJobs(null); return; }
        setJobs((j) => j!.map((x, k) => (k === i ? { ...x, state: "failed", msg: (e as Error).message } : x)));
        updateProject(project.id, () => ({ status: "failed" }));
        setError((e as Error).message || "The render stopped unexpectedly.");
        return;
      }
    }
    if (srt) downloadBlob(new Blob([toSrt(project)], { type: "application/x-subrip" }), `${base}.srt`);
    onOpenChange(false);
    router.push(`/clip/ready/?id=${project.id}&e=${ids.join(",")}`);
  };

  const rendering = !!jobs && !error;
  return (
    <Dialog open={open} onOpenChange={(o) => { if (rendering && !o) return; onOpenChange(o); }}>
      {!jobs ? (
        <DialogContent
          title="Export clip"
          description={`${formatTime(len)} · ${project.title}`}
          className="max-w-[640px]"
          footer={<>
            <span className="flex-1 font-mono text-[11px] text-muted-foreground">{n} file{n === 1 ? "" : "s"} · MP4 H.264 · ~{estMb} MB · est. {estSec}s</span>
            <Button variant="ghost" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button disabled={!supported || !buffer || !n || left < n} onClick={start}><DownloadSimple />Export {n} video{n === 1 ? "" : "s"}</Button>
          </>}
        >
          <section className="grid gap-3">
            <Eyebrow>Formats</Eyebrow>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              {RATIOS.map((r) => {
                const on = formats.includes(r); const d = dims(r, quality);
                return (
                  <label key={r} className={cn("flex cursor-pointer items-center gap-3 rounded-lg border p-3 transition-colors", on ? "border-foreground bg-accent ring-1 ring-foreground" : "hover:bg-accent/50")}>
                    <Checkbox checked={on} onCheckedChange={() => toggle(r)} aria-label={`Export ${r}`} />
                    <span className="grid h-7 w-6 place-items-center"><span className="rounded-[3px] border-[1.5px] border-foreground" style={{ width: r === "16:9" ? 22 : r === "1:1" ? 16 : 11, height: r === "9:16" ? 20 : r === "1:1" ? 16 : 13 }} /></span>
                    <span className="grid"><span className="text-sm font-medium">{r}</span><span className="font-mono text-[11px] text-muted-foreground">{d.w}×{d.h}</span></span>
                  </label>
                );
              })}
            </div>
          </section>
          <div className="grid gap-5 sm:grid-cols-2">
            <section className="grid gap-3">
              <Eyebrow>Quality</Eyebrow>
              <div className="flex gap-1.5">
                {(["720p", "1080p"] as const).map((q) => <FilterChip key={q} selected={quality === q} onClick={() => setQuality(q)}>{q}</FilterChip>)}
                <Tooltip content="Creator plan"><span><FilterChip disabled className="text-muted-foreground"><LockSimple size={12} />4K</FilterChip></span></Tooltip>
              </div>
            </section>
            <section className="grid gap-3">
              <Eyebrow>Frame rate</Eyebrow>
              <div className="flex gap-1.5">{([30, 60] as const).map((f) => <FilterChip key={f} selected={fps === f} onClick={() => setFps(f)}>{f} fps</FilterChip>)}</div>
            </section>
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="exp-name" className="text-sm font-medium">File name</Label>
            <Input id="exp-name" value={name} onChange={(e) => setName(e.target.value)} className="max-w-xs" />
          </div>
          <section className="grid gap-3.5">
            <Eyebrow>Extras</Eyebrow>
            <SwitchRow title="Burn captions into video" hint="Recommended — most social video is watched on mute"><Switch checked={burn} onCheckedChange={setBurn} aria-label="Burn captions into video" /></SwitchRow>
            <SwitchRow title="Also export captions (.srt)" hint="For YouTube & LinkedIn native captions"><Switch checked={srt} onCheckedChange={setSrt} aria-label="Also export captions" /></SwitchRow>
            {required ? (
              <SwitchRow title="WaveForm watermark" hint={plan.status === "trialing" ? `Stays on during your ${PLAN_NAME[plan.id]} trial — removed once the plan is paid` : "Remove with the Creator plan"}>
                <span className="flex items-center gap-3">{plan.status !== "trialing" && <Link href="/settings/billing" className="flex items-center gap-1.5 text-[13px] font-medium hover:underline"><Sparkle size={14} />Upgrade</Link>}<Switch checked disabled aria-label="WaveForm watermark (required on your plan)" /></span>
              </SwitchRow>
            ) : (
              <SwitchRow title="WaveForm watermark" hint={`Off on your ${PLAN_NAME[plan.id]} plan — turn on to credit WaveForm`}>
                <Switch checked={mark} onCheckedChange={setMark} aria-label="WaveForm watermark" />
              </SwitchRow>
            )}
          </section>
          {!supported && <p className="flex items-center gap-2 text-sm text-destructive"><WarningCircle size={16} />This browser can’t encode video. Try a recent Chrome, Edge or Safari.</p>}
          {supported && left < n && <p className="flex items-center gap-2 text-sm text-destructive"><WarningCircle size={16} />{left === 0 ? "You’ve used this month’s free exports." : `You have ${left} free export${left === 1 ? "" : "s"} left — pick fewer formats.`}</p>}
        </DialogContent>
      ) : (
        <DialogContent
          title={error ? "Export stopped" : "Rendering your clips"}
          description="Rendered in this browser — keep this tab open. Nothing is uploaded."
          className="max-w-[560px]"
          hideClose={rendering}
          footer={<>
            <span className="flex-1" />
            {error ? <><Button variant="ghost" onClick={() => onOpenChange(false)}>Close</Button><Button onClick={start}>Try again</Button></>
              : <Button variant="outline" onClick={() => abort.current?.abort()}>Cancel export</Button>}
          </>}
        >
          <div className="grid gap-2.5">
            {jobs.map((j) => {
              const d = dims(j.ratio, quality);
              const eta = j.state === "rendering" && j.t0 && j.p > 0.05 ? Math.round(((performance.now() - j.t0) / j.p) * (1 - j.p) / 1000) : null;
              return (
                <div key={j.ratio} className="flex items-center gap-3 rounded-xl border p-3">
                  <span className="grid size-12 shrink-0 place-items-center rounded-md bg-[#111113]"><span className="rounded-[2px] border border-white/40" style={{ width: j.ratio === "16:9" ? 26 : j.ratio === "1:1" ? 18 : 12, height: j.ratio === "9:16" ? 22 : j.ratio === "1:1" ? 18 : 15 }} /></span>
                  <div className="grid min-w-0 flex-1 gap-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-medium">{j.ratio} · {d.w}×{d.h}</span>
                      <StatusBadge status={j.state === "queued" ? "processing" : j.state} label={j.state === "queued" ? "Queued" : undefined} />
                    </div>
                    <Progress value={j.p} label={`${j.ratio} progress`} />
                    <span className="font-mono text-[11px] text-muted-foreground">
                      {j.state === "queued" ? "Queued · starts next" : j.state === "ready" ? "Saved to your account" : j.state === "failed" ? j.msg : `${Math.round(j.p * 100)}%${eta !== null ? ` · ~${eta}s left` : ""}`}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
          <p className="flex items-start gap-2.5 rounded-lg bg-muted p-3 text-xs text-muted-foreground"><Info size={16} className="shrink-0" />When every file is done we’ll open the download page{srt ? " and save the .srt" : ""}.</p>
        </DialogContent>
      )}
    </Dialog>
  );
}
