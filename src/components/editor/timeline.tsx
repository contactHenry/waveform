"use client";
import * as React from "react";
import type { Project } from "@/lib/types";
import { MAX_CLIP } from "@/lib/project";
import { formatTime, clamp, cn } from "@/lib/utils";
import { MagnifyingGlassMinus, MagnifyingGlassPlus, Scissors } from "@/components/icons";
import { Switch } from "@/components/ui/switch";
import { Tooltip } from "@/components/ui/tooltip";
import { activeSegment } from "@/lib/captions";

const MIN_CLIP = 1;

export function Timeline({
  project, peaks, t, onSeek, onTrim, snap, setSnap, onSplit, compact,
}: {
  project: Project; peaks: number[]; t: number; onSeek: (clipT: number) => void;
  onTrim: (trim: { start: number; end: number }, commit: boolean) => void; snap: boolean; setSnap: (v: boolean) => void;
  onSplit: () => void; compact?: boolean;
}) {
  const [zoom, setZoom] = React.useState(1);
  const track = React.useRef<HTMLDivElement>(null);
  const scroller = React.useRef<HTMLDivElement>(null);
  const D = project.duration;
  const { start, end } = project.trim;
  const pct = (sec: number) => (sec / D) * 100;
  const drag = React.useRef<null | { kind: "start" | "end" | "body" | "seek"; x0: number; s0: number; e0: number }>(null);

  const secAt = (clientX: number) => {
    const r = track.current!.getBoundingClientRect();
    return clamp(((clientX - r.left) / r.width) * D, 0, D);
  };

  const onDown = (kind: "start" | "end" | "body" | "seek") => (e: React.PointerEvent) => {
    e.stopPropagation();
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    drag.current = { kind, x0: e.clientX, s0: start, e0: end };
    if (kind === "seek") { const s = secAt(e.clientX); if (s >= start && s <= end) onSeek(s - start); }
  };
  const onMove = (e: React.PointerEvent) => {
    const d = drag.current; if (!d) return;
    const r = track.current!.getBoundingClientRect();
    const delta = ((e.clientX - d.x0) / r.width) * D;
    if (d.kind === "start") onTrim({ start: clamp(d.s0 + delta, Math.max(0, d.e0 - MAX_CLIP), d.e0 - MIN_CLIP), end: d.e0 }, false);
    else if (d.kind === "end") onTrim({ start: d.s0, end: clamp(d.e0 + delta, d.s0 + MIN_CLIP, Math.min(D, d.s0 + MAX_CLIP)) }, false);
    else if (d.kind === "body") { const len = d.e0 - d.s0; const s = clamp(d.s0 + delta, 0, D - len); onTrim({ start: s, end: s + len }, false); }
    else { const s = secAt(e.clientX); if (s >= start && s <= end) onSeek(s - start); }
  };
  const onUp = () => { if (drag.current && drag.current.kind !== "seek") onTrim(project.trim, true); drag.current = null; };

  const ticks = React.useMemo(() => {
    const target = 10 * zoom;
    const steps = [1, 2, 5, 10, 15, 30, 60, 120, 300, 600, 900, 1800];
    const step = steps.find((s) => D / s <= target) ?? 1800;
    return Array.from({ length: Math.floor(D / step) + 1 }, (_, i) => i * step);
  }, [D, zoom]);

  const bars = peaks.length;
  const seg = activeSegment(project.captions.segments, t);
  const clipLen = end - start;

  return (
    <section className={cn("grid gap-2.5 border-t bg-background pb-4 pt-3", compact ? "px-4" : "px-6")} aria-label="Timeline">
      <div className="flex items-center gap-3">
        <span className="text-sm font-semibold">Timeline</span>
        <span className="rounded-md bg-muted px-2 py-0.5 font-mono text-[11px] text-muted-foreground">CLIP {formatTime(clipLen, true)} / MAX {formatTime(MAX_CLIP)}</span>
        <div className="flex-1" />
        {!compact && <>
          <Tooltip content="Trim handles land on the nearest pause"><label className="flex items-center gap-2 text-xs text-muted-foreground">Snap to pauses<Switch checked={snap} onCheckedChange={setSnap} aria-label="Snap to pauses" /></label></Tooltip>
          <Tooltip content="Split the caption line at the playhead"><button onClick={onSplit} disabled={!seg} className="flex items-center gap-1.5 rounded-md px-2 py-1.5 text-[13px] font-medium hover:bg-accent disabled:opacity-40"><Scissors size={16} />Split</button></Tooltip>
          <Tooltip content="Zoom out"><button className="rounded-md p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground disabled:opacity-40" disabled={zoom <= 1} onClick={() => setZoom((z) => Math.max(1, z / 2))} aria-label="Zoom out"><MagnifyingGlassMinus size={16} /></button></Tooltip>
          <Tooltip content="Zoom in"><button className="rounded-md p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground disabled:opacity-40" disabled={zoom >= 16} onClick={() => { setZoom((z) => Math.min(16, z * 2)); requestAnimationFrame(() => { const sc = scroller.current; if (sc) sc.scrollLeft = (start / D) * sc.scrollWidth - 40; }); }} aria-label="Zoom in"><MagnifyingGlassPlus size={16} /></button></Tooltip>
        </>}
      </div>
      <div ref={scroller} className="overflow-x-auto pb-1">
        <div style={{ width: `${zoom * 100}%` }} className="min-w-full">
          <div className="relative mb-1 h-4 font-mono text-[10px] text-subtle-foreground">
            {ticks.map((s) => <span key={s} className="absolute -translate-x-1/2" style={{ left: `${pct(s)}%` }}>{formatTime(s)}</span>)}
          </div>
          <div ref={track} className={cn("relative touch-none select-none rounded-lg bg-muted", compact ? "h-12" : "h-[72px]")} onPointerDown={onDown("seek")} onPointerMove={onMove} onPointerUp={onUp}>
            <div className="absolute inset-0 flex items-center gap-[2px] px-2">
              {peaks.map((v, i) => {
                const sec = ((i + 0.5) / bars) * D;
                const inClip = sec >= start && sec <= end;
                return <span key={i} className={cn("flex-1 rounded-full", inClip ? "bg-brand" : "bg-wave-unplayed")} style={{ height: `${Math.max(8, v * 80)}%` }} />;
              })}
            </div>
            {/* selection */}
            <div className="absolute inset-y-0 cursor-grab rounded-md border-2 border-brand bg-brand/15 active:cursor-grabbing" style={{ left: `${pct(start)}%`, width: `${pct(clipLen)}%` }} onPointerDown={onDown("body")} onPointerMove={onMove} onPointerUp={onUp} aria-label="Clip selection">
              <Handle side="left" onPointerDown={onDown("start")} onPointerMove={onMove} onPointerUp={onUp} label="Clip start" value={start} min={0} max={end - MIN_CLIP}
                onNudge={(d) => onTrim({ start: clamp(start + d, Math.max(0, end - MAX_CLIP), end - MIN_CLIP), end }, true)} />
              <Handle side="right" onPointerDown={onDown("end")} onPointerMove={onMove} onPointerUp={onUp} label="Clip end" value={end} min={start + MIN_CLIP} max={Math.min(D, start + MAX_CLIP)}
                onNudge={(d) => onTrim({ start, end: clamp(end + d, start + MIN_CLIP, Math.min(D, start + MAX_CLIP)) }, true)} />
            </div>
            <div className="pointer-events-none absolute -bottom-1 -top-1 w-0.5 rounded-full bg-foreground" style={{ left: `${pct(start + t)}%` }}>
              <span className="absolute -left-[4px] -top-1 size-2.5 rounded-full bg-foreground" />
            </div>
          </div>
          <div className={cn("relative mt-2 h-6", compact && "hidden")}>
            {project.captions.enabled && project.captions.segments.map((s) => (
              <button key={s.id} onClick={() => onSeek(s.start + 0.01)} title={s.text}
                className={cn("absolute top-0 h-6 truncate rounded-xs px-2 text-left text-[11px] transition-colors", seg?.id === s.id ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:bg-accent hover:text-foreground")}
                style={{ left: `calc(${pct(start + s.start)}% + 1px)`, width: `calc(${pct(s.end - s.start)}% - 2px)` }}>
                {s.text}
              </button>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

function Handle({ side, label, value, min, max, onNudge, ...rest }: { side: "left" | "right"; label: string; value: number; min: number; max: number; onNudge: (d: number) => void } & React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div role="slider" aria-label={label} aria-valuenow={Math.round(value * 10) / 10} aria-valuemin={Math.round(min * 10) / 10} aria-valuemax={Math.round(max * 10) / 10} aria-valuetext={formatTime(value, true)} tabIndex={0} {...rest}
      onKeyDown={(e) => { const step = e.shiftKey ? 1 : 0.1; if (e.key === "ArrowLeft") { e.preventDefault(); e.stopPropagation(); onNudge(-step); } if (e.key === "ArrowRight") { e.preventDefault(); e.stopPropagation(); onNudge(step); } }}
      className={cn("absolute top-1/2 grid h-7 w-2.5 -translate-y-1/2 cursor-ew-resize place-items-center rounded-[3px] bg-brand shadow-sm outline-none focus-visible:ring-[3px] focus-visible:ring-brand/40", side === "left" ? "-left-[6px]" : "-right-[6px]")}>
      <span className="h-3 w-px rounded-full bg-white/90" />
    </div>
  );
}
