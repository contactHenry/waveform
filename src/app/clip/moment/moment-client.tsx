"use client";
import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useStore } from "@/lib/store";
import { getBuffer } from "@/lib/buffer-cache";
import { computePeaks } from "@/lib/audio";
import { MAX_CLIP } from "@/lib/project";
import { timeTranscript } from "@/lib/captions";
import { useGuard, FullPageSpinner } from "@/components/app/guard";
import { FlowHeader } from "@/components/app/flow-header";
import { usePlayer } from "@/components/editor/use-player";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { ChipGroup } from "@/components/ui/misc";
import { Play, Pause, Sparkle, CaretRight, Info } from "@/components/icons";
import type { Moment } from "@/lib/types";
import { formatTime, clamp, cn } from "@/lib/utils";

export function MomentPage() {
  const ok = useGuard();
  const router = useRouter();
  const id = useSearchParams().get("id") ?? "";
  const project = useStore((s) => s.projects.find((p) => p.id === id));
  const updateProject = useStore((s) => s.updateProject);
  const [buffer, setBuffer] = React.useState<AudioBuffer | null>(null);
  const [sel, setSel] = React.useState<{ start: number; end: number } | null>(null);
  const [err, setErr] = React.useState<string | null>(null);
  const [previewing, setPreviewing] = React.useState<number | null>(null);

  React.useEffect(() => { if (project && !sel) setSel(project.trim); }, [project, sel]);
  React.useEffect(() => { if (project) getBuffer(project.audioId).then(setBuffer).catch(() => setErr("We couldn’t load the audio. Check your connection and try again.")); }, [project?.audioId]); // eslint-disable-line react-hooks/exhaustive-deps

  const range = sel ?? { start: 0, end: 0 };
  const player = usePlayer(buffer, range.start, range.end, false);
  const peaks = React.useMemo(() => (buffer ? computePeaks(buffer, 160) : project?.thumbPeaks ?? []), [buffer, project?.thumbPeaks]);
  const zoomPeaks = React.useMemo(() => (buffer && sel ? computePeaks(buffer, 90, sel.start, sel.end) : []), [buffer, sel]);

  if (!ok) return <FullPageSpinner />;
  if (!project || !sel) return <div className="grid min-h-dvh place-items-center text-sm text-muted-foreground">We couldn’t find that clip in your account. <Link href="/home" className="underline">Back to home</Link></div>;

  const D = project.duration;
  const moments = project.moments ?? [];
  const len = sel.end - sel.start;
  const setRange = (start: number, end: number) => {
    start = clamp(start, 0, D - 1);
    end = clamp(end, start + 1, Math.min(D, start + MAX_CLIP));
    player.pause(); setPreviewing(null);
    setSel({ start: +start.toFixed(1), end: +end.toFixed(1) });
  };
  const choose = (m: Moment, i: number, play: boolean) => {
    setSel({ start: m.start, end: m.end });
    if (play) { setPreviewing(i); setTimeout(() => player.seek(0), 0); }
  };
  const go = () => {
    player.pause();
    updateProject(project.id, (p) => ({ trim: sel, status: "draft", captions: { ...p.captions, segments: timeTranscript(p.captions.transcript, sel.end - sel.start) } }));
    router.push(`/editor?id=${project.id}`);
  };

  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <FlowHeader step={2} exitHref={`/editor?id=${project.id}`} />
      <main className="grid flex-1 gap-6 px-5 py-6 md:px-8 lg:grid-cols-[minmax(0,1fr)_400px]">
        <div className="grid content-start gap-5">
          <div className="grid gap-1">
            <h1 className="text-[30px] font-semibold leading-9 tracking-[-0.02em]">Pick your moment</h1>
            <p className="text-sm text-muted-foreground">Start from a suggestion, or drag across the waveform to select any passage.</p>
          </div>

          <section className="grid gap-4 rounded-xl border bg-card p-5 shadow-xs" aria-label="Full episode">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-medium">Full episode · {formatTime(D)}</h2>
              <div className="flex items-center gap-4 text-xs text-muted-foreground">
                <span className="flex items-center gap-1.5"><span className="size-2 rounded-full bg-brand" />Selected</span>
                <span className="flex items-center gap-1.5"><span className="size-2 rounded-full bg-warning" />Suggested</span>
              </div>
            </div>
            <EpisodeWave peaks={peaks} duration={D} sel={sel} moments={moments} playhead={player.playing ? sel.start + player.t : null} onSelect={setRange} />
          </section>

          <section className="grid gap-4 rounded-xl border bg-card p-5 shadow-xs" aria-label="Selection">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-sm font-medium">Selection</h2>
              <ChipGroup size="sm" mono label="Clip length" value={String(Math.round(len))} onChange={(v) => setRange(sel.start, sel.start + Number(v))}
                options={[15, 30, 42, 60, 90].map((s) => ({ value: String(s), label: `${s}s`, disabled: D < s }))} />
            </div>
            <div className="flex items-center gap-4">
              <Button size="icon" className="size-11 shrink-0 rounded-full" disabled={!buffer} onClick={() => { setPreviewing(null); player.toggle(); }} aria-label={player.playing ? "Pause selection" : "Play selection"}>
                {player.playing ? <Pause weight="fill" /> : <Play weight="fill" />}
              </Button>
              <div className="relative flex h-14 flex-1 items-center gap-[2px]">
                {(zoomPeaks.length ? zoomPeaks : peaks.slice(0, 90)).map((v, i, a) => (
                  <span key={i} className={cn("flex-1 rounded-full", i / a.length <= player.t / Math.max(0.1, len) ? "bg-brand" : "bg-wave-unplayed")} style={{ height: `${Math.max(8, v * 100)}%` }} />
                ))}
              </div>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <TimeField label="Start" value={sel.start} onCommit={(v) => setRange(v, v + len)} />
              <TimeField label="End" value={sel.end} onCommit={(v) => setRange(sel.start, v)} />
              <div className="grid gap-1.5"><Label className="text-xs text-muted-foreground">Length</Label><div className="flex h-9 items-center rounded-md bg-muted px-3 font-mono text-sm">{formatTime(len, true)}</div></div>
            </div>
            <p className="flex items-center gap-2 text-xs text-muted-foreground"><Info size={14} />Transcript search arrives with automatic transcripts. For now, listen and drag to choose.</p>
          </section>
        </div>

        <aside className="grid content-start gap-4 lg:sticky lg:top-6 lg:h-[calc(100dvh-7rem)] lg:grid-rows-[auto_minmax(0,1fr)_auto]">
          <h2 className="flex items-center gap-2 text-lg font-semibold tracking-[-0.01em]"><Sparkle size={18} />Suggested moments</h2>
          <div className="grid content-start gap-2.5 overflow-y-auto">
            {moments.length ? moments.map((m, i) => {
              const on = Math.abs(m.start - sel.start) < 0.05 && Math.abs(m.end - sel.end) < 0.05;
              const playing = on && previewing === i && player.playing;
              return (
                <div key={i} role="button" tabIndex={0} onClick={() => choose(m, i, false)} onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), choose(m, i, false))}
                  className={cn("flex cursor-pointer gap-3 rounded-xl border bg-card p-3.5 text-left transition-colors outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40", on ? "border-foreground ring-1 ring-foreground" : "hover:bg-accent/50")}>
                  <button type="button" onClick={(e) => { e.stopPropagation(); if (playing) player.pause(); else choose(m, i, true); }} aria-label={playing ? "Pause moment" : "Play moment"}
                    className={cn("grid size-9 shrink-0 place-items-center rounded-full transition-colors", on ? "bg-primary text-primary-foreground" : "bg-muted hover:bg-accent")}>
                    {playing ? <Pause size={14} weight="fill" /> : <Play size={14} weight="fill" />}
                  </button>
                  <div className="grid min-w-0 flex-1 gap-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[13px]">{formatTime(m.start)} – {formatTime(m.end)} · {Math.round(m.end - m.start)}s</span>
                      <span className={cn("shrink-0 text-xs", on ? "font-medium text-foreground" : "text-muted-foreground")}>{m.tag} · {m.score}</span>
                    </div>
                    <span className="text-xs text-muted-foreground">{m.note}</span>
                  </div>
                </div>
              );
            }) : <p className="rounded-xl border p-4 text-sm text-muted-foreground">No suggestions for this audio — drag across the waveform to choose a passage.</p>}
          </div>
          <div className="grid gap-3 rounded-xl bg-primary p-5 text-primary-foreground">
            {err && <p className="text-sm text-destructive">{err}</p>}
            <div className="flex justify-between text-sm"><span className="opacity-70">Selected</span><span className="font-mono">{formatTime(sel.start, true)} – {formatTime(sel.end, true)}</span></div>
            <div className="flex justify-between text-sm"><span className="opacity-70">Length</span><span className="font-mono">{formatTime(len, true)} / {formatTime(MAX_CLIP)}</span></div>
            <Button variant="outline" className="mt-1 border-transparent bg-background text-foreground hover:bg-background/90" onClick={go}><CaretRight />Continue to editor</Button>
          </div>
        </aside>
      </main>
    </div>
  );
}

function TimeField({ label, value, onCommit }: { label: string; value: number; onCommit: (v: number) => void }) {
  const [s, setS] = React.useState(formatTime(value, true));
  React.useEffect(() => setS(formatTime(value, true)), [value]);
  const parse = (x: string) => { const m = x.trim().match(/^(\d+):(\d{1,2})(?:\.(\d))?$/); return m ? +m[1] * 60 + +m[2] + (m[3] ? +m[3] / 10 : 0) : null; };
  return (
    <div className="grid gap-1.5">
      <Label className="text-xs text-muted-foreground">{label}</Label>
      <Input value={s} className="font-mono" aria-label={`${label} time`} onChange={(e) => setS(e.target.value)} onBlur={() => { const v = parse(s); if (v === null) setS(formatTime(value, true)); else onCommit(v); }} onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()} />
    </div>
  );
}

function EpisodeWave({ peaks, duration: D, sel, moments, playhead, onSelect }: { peaks: number[]; duration: number; sel: { start: number; end: number }; moments: Moment[]; playhead: number | null; onSelect: (s: number, e: number) => void }) {
  const ref = React.useRef<HTMLDivElement>(null);
  const drag = React.useRef<{ x0: number; s0: number; moved: boolean } | null>(null);
  const [ghost, setGhost] = React.useState<{ a: number; b: number } | null>(null);
  const secAt = (x: number) => { const r = ref.current!.getBoundingClientRect(); return clamp(((x - r.left) / r.width) * D, 0, D); };
  const ticks = Array.from({ length: 7 }, (_, i) => (i / 6) * D);
  const n = peaks.length;
  return (
    <div className="grid gap-2">
      <div ref={ref} role="slider" tabIndex={0} aria-label="Selection start" aria-valuemin={0} aria-valuemax={Math.round(D)} aria-valuenow={Math.round(sel.start)} aria-valuetext={`${formatTime(sel.start)} to ${formatTime(sel.end)}`}
        onKeyDown={(e) => { const len = sel.end - sel.start; const d = e.shiftKey ? 10 : 1; if (e.key === "ArrowLeft") { e.preventDefault(); onSelect(sel.start - d, sel.start - d + len); } if (e.key === "ArrowRight") { e.preventDefault(); onSelect(sel.start + d, sel.start + d + len); } }}
        className="relative h-20 cursor-crosshair touch-none select-none rounded-md outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40"
        onPointerDown={(e) => { (e.target as HTMLElement).setPointerCapture(e.pointerId); drag.current = { x0: e.clientX, s0: secAt(e.clientX), moved: false }; }}
        onPointerMove={(e) => { const d = drag.current; if (!d) return; if (Math.abs(e.clientX - d.x0) > 4) d.moved = true; if (d.moved) { const s = secAt(e.clientX); setGhost({ a: Math.min(s, d.s0), b: Math.max(s, d.s0) }); } }}
        onPointerUp={(e) => {
          const d = drag.current; drag.current = null; setGhost(null); if (!d) return;
          const s = secAt(e.clientX);
          if (d.moved) { const a = Math.min(s, d.s0), b = Math.max(s, d.s0); onSelect(a, Math.max(a + 5, b)); }
          else { const len = sel.end - sel.start; const a = clamp(s - len / 2, 0, D - len); onSelect(a, a + len); }
        }}>
        <div className="absolute inset-0 flex items-center gap-[2px]">
          {peaks.map((v, i) => {
            const t = ((i + 0.5) / n) * D;
            const inSel = t >= sel.start && t <= sel.end;
            const inSug = moments.some((m) => t >= m.start && t <= m.end);
            return <span key={i} className={cn("flex-1 rounded-full", inSel ? "bg-brand" : inSug ? "bg-warning/80" : "bg-wave-unplayed")} style={{ height: `${Math.max(8, v * 92)}%` }} />;
          })}
        </div>
        <div className="pointer-events-none absolute inset-y-0 rounded-sm border-x-2 border-brand bg-brand/10" style={{ left: `${(sel.start / D) * 100}%`, width: `${((sel.end - sel.start) / D) * 100}%` }} />
        {ghost && <div className="pointer-events-none absolute inset-y-0 rounded-sm bg-foreground/10" style={{ left: `${(ghost.a / D) * 100}%`, width: `${((ghost.b - ghost.a) / D) * 100}%` }} />}
        {playhead !== null && <div className="pointer-events-none absolute -inset-y-1 w-0.5 bg-foreground" style={{ left: `${(playhead / D) * 100}%` }} />}
      </div>
      <div className="flex justify-between font-mono text-[11px] text-subtle-foreground">{ticks.map((t, i) => <span key={i}>{formatTime(t)}</span>)}</div>
    </div>
  );
}
