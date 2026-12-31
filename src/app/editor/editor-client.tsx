"use client";
import * as React from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useStore } from "@/lib/store";
import { loadAudio } from "@/lib/audio-db";
import { computeEnvelope, computePeaks, decodeBlob } from "@/lib/audio";
import type { Project } from "@/lib/types";
import { FullPageSpinner, useGuard } from "@/components/app/guard";
import { AudiogramCanvas } from "@/components/app/audiogram";
import { LogoMark } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import { Tooltip } from "@/components/ui/tooltip";
import { Segmented } from "@/components/ui/misc";
import { Timeline } from "@/components/editor/timeline";
import { usePlayer } from "@/components/editor/use-player";
import { ExportDialog } from "@/components/editor/export-dialog";
import { TrimPanel, WaveformPanel, CaptionsPanel, BackgroundPanel, FormatPanel, BrandPanel, type PanelProps } from "@/components/editor/panels";
import {
  CaretLeft, ArrowCounterClockwise, ArrowClockwise, DownloadSimple, Play, Pause, SkipBack, SkipForward, SpeakerHigh, SpeakerSlash,
  Scissors, Waveform, Subtitles, ImageIcon, Crop, Palette, Check, WarningCircle, type Icon,
} from "@/components/icons";
import { formatTime, cn } from "@/lib/utils";

const TABS: { id: string; label: string; icon: Icon; Panel: React.ComponentType<PanelProps> }[] = [
  { id: "trim", label: "Trim", icon: Scissors, Panel: TrimPanel },
  { id: "waveform", label: "Waveform", icon: Waveform, Panel: WaveformPanel },
  { id: "captions", label: "Captions", icon: Subtitles, Panel: CaptionsPanel },
  { id: "background", label: "Background", icon: ImageIcon, Panel: BackgroundPanel },
  { id: "format", label: "Format", icon: Crop, Panel: FormatPanel },
  { id: "brand", label: "Brand", icon: Palette, Panel: BrandPanel },
];

export function EditorPage() {
  const ok = useGuard();
  const id = useSearchParams().get("id") ?? "";
  const project = useStore((s) => s.projects.find((p) => p.id === id));
  if (!ok) return <FullPageSpinner />;
  if (!project) return <Missing />;
  return <Editor key={project.id} project={project} />;
}

function Missing() {
  return (
    <div className="grid min-h-dvh place-items-center px-6 text-center">
      <div className="grid justify-items-center gap-3">
        <LogoMark size={40} />
        <h1 className="text-xl font-semibold">We can’t find that clip</h1>
        <p className="max-w-sm text-sm text-muted-foreground">It may have been deleted, or it was made on another device. Projects live in this browser for now.</p>
        <Button asChild className="mt-2"><Link href="/home">Back to home</Link></Button>
      </div>
    </div>
  );
}

function useHistory(project: Project) {
  const updateProject = useStore((s) => s.updateProject);
  const past = React.useRef<Project[]>([]);
  const future = React.useRef<Project[]>([]);
  const pending = React.useRef<Project | null>(null);
  const [, force] = React.useReducer((x) => x + 1, 0);
  const snapshot = (p: Project) => { past.current = [...past.current.slice(-49), p]; future.current = []; };
  const update = React.useCallback((fn: (p: Project) => Partial<Project>, commit = true) => {
    const cur = useStore.getState().projects.find((p) => p.id === project.id)!;
    if (!commit) { if (!pending.current) pending.current = cur; }
    else { snapshot(pending.current ?? cur); pending.current = null; force(); }
    updateProject(project.id, fn);
  }, [project.id, updateProject]);
  const restore = (p: Project) => updateProject(project.id, () => ({ ...p, updatedAt: Date.now() }));
  const cur = () => useStore.getState().projects.find((p) => p.id === project.id)!;
  const undo = () => { const p = past.current.pop(); if (!p) return; future.current.push(cur()); restore(p); force(); };
  const redo = () => { const p = future.current.pop(); if (!p) return; past.current.push(cur()); restore(p); force(); };
  return { update, undo, redo, canUndo: past.current.length > 0, canRedo: future.current.length > 0 };
}

function Editor({ project }: { project: Project }) {
  const brand = useStore((s) => s.brand);
  const updateProject = useStore((s) => s.updateProject);
  const [tab, setTab] = React.useState("trim");
  const [buffer, setBuffer] = React.useState<AudioBuffer | null>(null);
  const [audioErr, setAudioErr] = React.useState<string | null>(null);
  const [loop, setLoop] = React.useState(true);
  const [exportOpen, setExportOpen] = React.useState(false);
  const [title, setTitle] = React.useState(project.title);
  const { update, undo, redo, canUndo, canRedo } = useHistory(project);
  const player = usePlayer(buffer, project.trim.start, project.trim.end, loop);

  React.useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const blob = await loadAudio(project.audioId);
        if (!blob) throw new Error("missing");
        const b = await decodeBlob(blob);
        if (alive) setBuffer(b);
      } catch { if (alive) setAudioErr("The audio for this clip isn’t on this device anymore. Start a new clip from the original file."); }
    })();
    return () => { alive = false; };
  }, [project.audioId]);

  const timelinePeaks = React.useMemo(() => (buffer ? computePeaks(buffer, 220) : project.thumbPeaks), [buffer, project.thumbPeaks]);
  const clipPeaks = React.useMemo(() => (buffer ? computePeaks(buffer, 160, project.trim.start, project.trim.end) : project.thumbPeaks), [buffer, project.trim.start, project.trim.end, project.thumbPeaks]);
  const env = React.useMemo(() => (buffer ? computeEnvelope(buffer, 30) : null), [buffer]);
  const level = env ? env[Math.min(env.length - 1, Math.floor((project.trim.start + player.t) * 30))] ?? 0 : 0.5;

  // keyboard shortcuts
  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement).tagName;
      if (["INPUT", "TEXTAREA", "SELECT"].includes(tag) || (e.target as HTMLElement).isContentEditable) return;
      if (e.code === "Space") { e.preventDefault(); player.toggle(); }
      else if (e.key === "ArrowLeft") player.seek(player.t - 1);
      else if (e.key === "ArrowRight") player.seek(player.t + 1);
      else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z") { e.preventDefault(); if (e.shiftKey) redo(); else undo(); }
      else if (e.key.toLowerCase() === "i") update((p) => ({ trim: { start: Math.min(p.trim.start + player.t, p.trim.end - 1), end: p.trim.end } }));
      else if (e.key.toLowerCase() === "o") update((p) => ({ trim: { start: p.trim.start, end: Math.max(p.trim.start + 1, p.trim.start + player.t) } }));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const active = TABS.find((t) => t.id === tab)!;
  const saved = Date.now() - project.updatedAt < 1500;

  return (
    <div className="flex h-dvh flex-col bg-background">
      {/* top bar */}
      <header className="flex h-14 shrink-0 items-center gap-3 border-b px-3">
        <Tooltip content="Back to projects"><Button asChild variant="ghost" size="icon-sm"><Link href="/home" aria-label="Back to projects"><CaretLeft /></Link></Button></Tooltip>
        <LogoMark size={24} />
        <div className="flex min-w-0 items-center gap-2">
          <input value={title} onChange={(e) => setTitle(e.target.value)} onBlur={() => title.trim() && updateProject(project.id, () => ({ title: title.trim() }))} onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
            aria-label="Clip title" className="w-64 truncate rounded-md px-2 py-1 text-sm font-medium outline-none hover:bg-accent focus:bg-accent" />
          <span className="hidden items-center gap-1 text-xs text-muted-foreground sm:flex"><Check size={12} weight="bold" className={saved ? "text-success" : ""} />{saved ? "Saving…" : "Saved on this device"}</span>
        </div>
        <div className="flex-1" />
        <Tooltip content="Undo (⌘Z)"><Button variant="ghost" size="icon-sm" disabled={!canUndo} onClick={undo} aria-label="Undo"><ArrowCounterClockwise /></Button></Tooltip>
        <Tooltip content="Redo (⇧⌘Z)"><Button variant="ghost" size="icon-sm" disabled={!canRedo} onClick={redo} aria-label="Redo"><ArrowClockwise /></Button></Tooltip>
        <Segmented value={project.ratio} mono onChange={(ratio) => update(() => ({ ratio }))} options={[{ value: "9:16", label: "9:16" }, { value: "1:1", label: "1:1" }, { value: "16:9", label: "16:9" }]} className="hidden md:flex" />
        <Button variant="brand" onClick={() => { player.pause(); setExportOpen(true); }} disabled={!buffer}><DownloadSimple weight="bold" />Export</Button>
      </header>

      <div className="flex min-h-0 flex-1">
        {/* rail */}
        <nav className="flex w-[76px] shrink-0 flex-col gap-1 border-r p-2" aria-label="Editor tools">
          {TABS.map(({ id, label, icon: I }) => {
            const on = tab === id;
            return (
              <button key={id} onClick={() => setTab(id)} aria-current={on ? "true" : undefined}
                className={cn("relative grid h-[60px] place-items-center content-center gap-1 rounded-lg text-[11px] font-medium transition-colors", on ? "bg-accent text-foreground" : "text-muted-foreground hover:bg-accent/60 hover:text-foreground")}>
                {on && <span className="absolute -left-2 top-1/2 h-7 w-[3px] -translate-y-1/2 rounded-r-full bg-brand" />}
                <I size={22} weight={on ? "duotone" : "regular"} />{label}
              </button>
            );
          })}
        </nav>

        {/* panel */}
        <aside className="w-[320px] shrink-0 overflow-y-auto border-r">
          <div className="sticky top-0 z-10 border-b bg-background/95 px-5 py-4 backdrop-blur"><h2 className="text-base font-semibold">{active.label}</h2></div>
          <div className="grid gap-7 px-5 py-5"><active.Panel project={project} update={update} t={player.t} seek={player.seek} /></div>
        </aside>

        {/* stage */}
        <main className="flex min-w-0 flex-1 flex-col">
          <div className="relative min-h-0 flex-1 bg-muted/60 p-6" style={{ backgroundImage: "radial-gradient(var(--border) 1px, transparent 1px)", backgroundSize: "16px 16px" }}>
            <div className="mx-auto size-full overflow-hidden rounded-lg [&_canvas]:rounded-xl [&_canvas]:shadow-lg">
              <AudiogramCanvas project={project} brand={brand} t={player.t} peaks={clipPeaks} level={level} watermark />
            </div>
            {audioErr && <div className="absolute inset-x-6 top-6 mx-auto flex max-w-lg items-center gap-2 rounded-lg border bg-background p-3 text-sm shadow-md"><WarningCircle size={18} className="shrink-0 text-destructive" />{audioErr}</div>}
            {!buffer && !audioErr && <div className="absolute left-1/2 top-6 -translate-x-1/2 rounded-full border bg-background px-3 py-1 text-xs text-muted-foreground shadow-sm">Loading audio…</div>}
          </div>
          {/* transport */}
          <div className="flex items-center gap-3 border-t px-5 py-2.5">
            <Tooltip content="Back 5 s"><Button variant="ghost" size="icon-sm" onClick={() => player.seek(player.t - 5)} aria-label="Back 5 seconds"><SkipBack /></Button></Tooltip>
            <Button size="icon" className="rounded-full" onClick={player.toggle} disabled={!buffer} aria-label={player.playing ? "Pause" : "Play"}>{player.playing ? <Pause weight="fill" /> : <Play weight="fill" />}</Button>
            <Tooltip content="Forward 5 s"><Button variant="ghost" size="icon-sm" onClick={() => player.seek(player.t + 5)} aria-label="Forward 5 seconds"><SkipForward /></Button></Tooltip>
            <span className="font-mono text-xs tabular-nums"><span className="text-foreground">{formatTime(player.t, true)}</span><span className="text-muted-foreground"> / {formatTime(player.dur, true)}</span></span>
            <div className="flex-1" />
            <Tooltip content={player.muted ? "Unmute" : "Mute"}><Button variant="ghost" size="icon-sm" onClick={() => player.setMuted(!player.muted)} aria-label={player.muted ? "Unmute" : "Mute"}>{player.muted ? <SpeakerSlash /> : <SpeakerHigh />}</Button></Tooltip>
          </div>
          <Timeline project={project} peaks={timelinePeaks} t={player.t} onSeek={player.seek} loop={loop} setLoop={setLoop}
            onTrim={(trim, commit) => update(() => ({ trim }), commit)} />
        </main>
      </div>
      <ExportDialog open={exportOpen} onOpenChange={setExportOpen} project={project} buffer={buffer} />
    </div>
  );
}
