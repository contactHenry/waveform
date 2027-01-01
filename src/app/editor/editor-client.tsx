"use client";
import * as React from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useStore } from "@/lib/store";
import { computeEnvelope, computePeaks } from "@/lib/audio";
import type { Project } from "@/lib/types";
import { FullPageSpinner, useGuard } from "@/components/app/guard";
import { AudiogramCanvas } from "@/components/app/audiogram";
import { LogoMark } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import { Tooltip } from "@/components/ui/tooltip";
import { ChipGroup } from "@/components/ui/misc";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Dropdown, DropdownContent, DropdownItem, DropdownSeparator, DropdownTrigger } from "@/components/ui/dropdown";
import { Timeline } from "@/components/editor/timeline";
import { usePlayer } from "@/components/editor/use-player";
import { ExportDialog } from "@/components/editor/export-dialog";
import { TrimPanel, WaveformPanel, CaptionsPanel, BackgroundPanel, FormatPanel, BrandPanel, PANEL_META, type PanelProps } from "@/components/editor/panels";
import {
  CaretLeft, CaretDown, ArrowCounterClockwise, ArrowClockwise, DownloadSimple, Play, Pause, SkipBack, SkipForward, SpeakerHigh, SpeakerSlash,
  Scissors, Waveform, Subtitles, ImageIcon, Crop, Palette, Check, WarningCircle, Eye, LinkSimple, CornersOut, Copy, Trash, PencilSimple, Sparkle, type Icon,
} from "@/components/icons";
import { Switch } from "@/components/ui/switch";
import { getBuffer } from "@/lib/buffer-cache";
import { watermarkRequired } from "@/lib/plan";
import { rmsSeries, snapToPause } from "@/lib/moments";
import { FADE_IN, FADE_OUT } from "@/lib/export";
import { deleteAudio } from "@/lib/audio-db";
import { UserAvatar } from "@/components/app/user-avatar";
import { setShareLink } from "@/lib/account";
import { activeSegment } from "@/lib/captions";
import { formatTime, cn, uid } from "@/lib/utils";
import { useRouter } from "next/navigation";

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
  const router = useRouter();
  const brand = useStore((s) => s.brand);
  const user = useStore((s) => s.user);
  const markOn = useStore((s) => watermarkRequired(s.plan));
  const updateProject = useStore((s) => s.updateProject);
  const duplicate = useStore((s) => s.duplicateProject);
  const remove = useStore((s) => s.deleteProject);
  const [tab, setTab] = React.useState("trim");
  const desktop = React.useSyncExternalStore(
    (cb) => { const m = matchMedia("(min-width: 768px)"); m.addEventListener("change", cb); return () => m.removeEventListener("change", cb); },
    () => matchMedia("(min-width: 768px)").matches, () => true);
  const [sheet, setSheet] = React.useState(true); // mobile bottom sheet open
  const [buffer, setBuffer] = React.useState<AudioBuffer | null>(null);
  const [audioErr, setAudioErr] = React.useState<string | null>(null);
  const [snap, setSnap] = React.useState(true);
  const [exportOpen, setExportOpen] = React.useState(false);
  const [previewOpen, setPreviewOpen] = React.useState(false);
  const [copied, setCopied] = React.useState(false);
  const [title, setTitle] = React.useState(project.title);
  const titleRef = React.useRef<HTMLInputElement>(null);
  const { update, undo, redo, canUndo, canRedo } = useHistory(project);
  const audio = project.audio ?? { fadeIn: true, fadeOut: true };
  const player = usePlayer(buffer, project.trim.start, project.trim.end, true, { in: audio.fadeIn ? FADE_IN : 0, out: audio.fadeOut ? FADE_OUT : 0 });

  React.useEffect(() => {
    let alive = true;
    getBuffer(project.audioId).then((b) => alive && setBuffer(b)).catch(() => alive && setAudioErr("We couldn’t load the audio for this clip. Check your connection, or start a new clip from the original file."));
    return () => { alive = false; };
  }, [project.audioId]);

  const timelinePeaks = React.useMemo(() => (buffer ? computePeaks(buffer, 180) : project.thumbPeaks), [buffer, project.thumbPeaks]);
  const clipPeaks = React.useMemo(() => (buffer ? computePeaks(buffer, 160, project.trim.start, project.trim.end) : project.thumbPeaks), [buffer, project.trim.start, project.trim.end, project.thumbPeaks]);
  const env = React.useMemo(() => (buffer ? computeEnvelope(buffer, 30) : null), [buffer]);
  const rms = React.useMemo(() => (buffer ? rmsSeries(buffer, 20) : null), [buffer]);
  const level = env ? env[Math.min(env.length - 1, Math.floor((project.trim.start + player.t) * 30))] ?? 0 : 0.5;

  const split = () => {
    const seg = activeSegment(project.captions.segments, player.t);
    if (!seg) return;
    const words = seg.text.split(/\s+/);
    const frac = (player.t - seg.start) / (seg.end - seg.start);
    const k = Math.min(words.length - 1, Math.max(1, Math.round(words.length * frac)));
    const mid = +player.t.toFixed(2);
    const a = { ...seg, end: mid, text: words.slice(0, k).join(" ") };
    const b = { id: uid("c_"), start: mid, end: seg.end, text: words.slice(k).join(" ") };
    update((p) => ({ captions: { ...p.captions, segments: p.captions.segments.flatMap((s) => (s.id === seg.id ? [a, b] : [s])) } }));
  };

  const onTrim = (trim: { start: number; end: number }, commit: boolean) => {
    if (commit && snap && rms) {
      const s = snapToPause(rms, 20, trim.start), e = snapToPause(rms, 20, trim.end);
      if (e - s >= 1) trim = { start: +s.toFixed(2), end: +e.toFixed(2) };
    }
    update(() => ({ trim }), commit);
  };

  const share = async () => {
    // Open the tab first (browsers block pop-ups that wait on the network), then point it at the public link.
    const tab = window.open("about:blank", "_blank");
    try {
      const url = await setShareLink(project.id);
      try { await navigator.clipboard.writeText(url); } catch {}
      setCopied(true); setTimeout(() => setCopied(false), 2000);
      if (tab) tab.location.href = url;
    } catch (e) {
      tab?.close();
      alert(e instanceof Error ? e.message : "Couldn’t create the share link. Check your connection and try again.");
    }
  };

  // keyboard shortcuts
  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement).tagName;
      if (["INPUT", "TEXTAREA", "SELECT"].includes(tag) || (e.target as HTMLElement).isContentEditable) return;
      if (e.code === "Space") { e.preventDefault(); player.toggle(); }
      else if (e.key === "ArrowLeft") player.seek(player.t - 1);
      else if (e.key === "ArrowRight") player.seek(player.t + 1);
      else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z") { e.preventDefault(); if (e.shiftKey) redo(); else undo(); }
      else if (e.key.toLowerCase() === "s" && !e.metaKey && !e.ctrlKey) split();
      else if (e.key.toLowerCase() === "i") update((p) => ({ trim: { start: Math.min(p.trim.start + player.t, p.trim.end - 1), end: p.trim.end } }));
      else if (e.key.toLowerCase() === "o") update((p) => ({ trim: { start: p.trim.start, end: Math.max(p.trim.start + 1, p.trim.start + player.t) } }));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const active = TABS.find((t) => t.id === tab)!;
  const meta = PANEL_META[tab];
  const sync = useStore((s) => s.sync);
  const saving = sync === "saving";
  const label = sync === "error" ? "Not saved — retrying" : saving ? "Saving…" : "Saved";
  const panelBody = <active.Panel project={project} update={update} t={player.t} seek={player.seek} buffer={buffer} />;
  const ratioControl = (
    <ChipGroup size="sm" mono label="Aspect ratio" value={project.ratio} onChange={(ratio) => update(() => ({ ratio }))}
      className="rounded-lg border bg-background p-1 shadow-xs [&>button]:h-7 [&>button]:border-transparent [&>button]:shadow-none"
      options={[{ value: "9:16", label: "9:16" }, { value: "1:1", label: "1:1" }, { value: "16:9", label: "16:9" }]} />
  );

  return (
    <div className="flex h-dvh flex-col bg-background">
      {/* top bar */}
      <header className="flex h-14 shrink-0 items-center gap-2 border-b px-3 md:h-[60px] md:px-4">
        <Tooltip content="Back to projects"><Button asChild variant="ghost" size="icon-sm"><Link href="/home" aria-label="Back to projects"><CaretLeft /></Link></Button></Tooltip>
        <div className="flex min-w-0 flex-1 items-center gap-1 md:flex-none">
          <div className="grid min-w-0 md:flex md:items-center md:gap-1">
            <input ref={titleRef} value={title} onChange={(e) => setTitle(e.target.value)} onBlur={() => title.trim() && updateProject(project.id, () => ({ title: title.trim() }))} onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
              aria-label="Clip title" className="w-full min-w-0 truncate rounded-md px-1.5 py-1 text-sm font-medium outline-none hover:bg-accent focus:bg-accent md:w-auto md:max-w-[260px]" style={{ fieldSizing: "content" } as React.CSSProperties} />
            <span className="px-1.5 text-[11px] text-muted-foreground md:hidden">{label}</span>
          </div>
          <Dropdown>
            <DropdownTrigger className="hidden rounded-md p-1 text-muted-foreground hover:bg-accent hover:text-foreground md:block" aria-label="Clip options"><CaretDown size={14} /></DropdownTrigger>
            <DropdownContent align="start" className="w-52">
              <DropdownItem onSelect={() => setTimeout(() => titleRef.current?.select(), 50)}><PencilSimple />Rename</DropdownItem>
              {!!project.moments?.length && <DropdownItem onSelect={() => router.push(`/clip/moment?id=${project.id}`)}><Sparkle />Pick another moment</DropdownItem>}
              <DropdownItem onSelect={() => { const id = duplicate(project.id); if (id) router.push(`/editor?id=${id}`); }}><Copy />Duplicate</DropdownItem>
              <DropdownSeparator />
              <DropdownItem destructive onSelect={() => { const shared = useStore.getState().projects.some((x) => x.id !== project.id && x.audioId === project.audioId); remove(project.id); if (!shared) deleteAudio(project.audioId); router.push("/home"); }}><Trash />Delete clip</DropdownItem>
            </DropdownContent>
          </Dropdown>
          <span className={cn("ml-1 hidden h-[22px] items-center gap-1 rounded-md px-2 text-xs font-medium md:inline-flex", sync === "error" ? "bg-destructive-muted text-destructive" : "bg-success-muted text-success")} role="status">
            {sync === "error" ? <WarningCircle size={12} weight="bold" /> : <Check size={12} weight="bold" />}{label}
          </span>
        </div>
        <div className="hidden flex-1 items-center justify-center gap-1 md:flex">
          <Tooltip content="Undo (⌘Z)"><Button variant="ghost" size="icon-sm" disabled={!canUndo} onClick={undo} aria-label="Undo"><ArrowCounterClockwise /></Button></Tooltip>
          <Tooltip content="Redo (⇧⌘Z)"><Button variant="ghost" size="icon-sm" disabled={!canRedo} onClick={redo} aria-label="Redo"><ArrowClockwise /></Button></Tooltip>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="ghost" className="hidden md:inline-flex" onClick={() => { setPreviewOpen(true); if (!player.playing) player.toggle(); }} disabled={!buffer}><Eye />Preview</Button>
          <Tooltip content={copied ? "Link copied" : "Copy a public link anyone can open"}><Button variant="outline" className="hidden md:inline-flex" onClick={share}><LinkSimple />{copied ? "Copied" : "Share"}</Button></Tooltip>
          <Button size="sm" className="md:h-9 md:px-4" onClick={() => { player.pause(); setExportOpen(true); }} disabled={!buffer}><DownloadSimple />Export</Button>
          <Link href="/settings/profile" className="hidden md:block" aria-label="Account"><UserAvatar src={user?.avatar} name={user?.name} size={32} /></Link>
        </div>
      </header>

      <div className="flex min-h-0 flex-1">
        {/* rail */}
        <nav className="hidden w-[76px] shrink-0 flex-col gap-1 border-r p-2 md:flex" aria-label="Editor tools">
          {TABS.map(({ id, label, icon: I }) => {
            const on = tab === id;
            return (
              <button key={id} onClick={() => setTab(id)} aria-current={on ? "true" : undefined}
                className={cn("relative grid h-[58px] place-items-center content-center gap-1 rounded-lg text-[11px] transition-colors", on ? "bg-accent font-medium text-foreground" : "text-muted-foreground hover:bg-accent/60 hover:text-foreground")}>
                {on && <span className="absolute -left-2 top-1/2 h-7 w-[3px] -translate-y-1/2 rounded-r-full bg-brand" />}
                <I size={20} />{label}
              </button>
            );
          })}
        </nav>

        {/* panel */}
        <aside className="hidden w-[340px] shrink-0 overflow-y-auto border-r md:block" aria-label={`${meta.title} settings`}>
          <div className="grid gap-6 px-6 pb-8 pt-6">
            <div className="flex items-start justify-between gap-3">
              <div className="grid gap-1"><h2 className="text-lg font-semibold tracking-[-0.01em]">{meta.title}</h2><p className="text-[13px] text-muted-foreground">{meta.description}</p></div>
              {tab === "captions" && <Switch className="mt-1" checked={project.captions.enabled} onCheckedChange={(enabled) => update((p) => ({ captions: { ...p.captions, enabled } }))} aria-label="Show captions" />}
            </div>
            {desktop && panelBody}
          </div>
        </aside>

        {/* stage */}
        <main className="flex min-w-0 flex-1 flex-col">
          <div className="relative flex min-h-0 flex-1 flex-col items-center gap-4 px-4 pb-3 pt-4 md:px-6">
            <div className="hidden md:block">{ratioControl}</div>
            <div className="min-h-0 w-full flex-1 [&_canvas]:rounded-lg [&_canvas]:shadow-lg">
              <AudiogramCanvas project={project} brand={brand} t={player.t} peaks={clipPeaks} level={level} watermark={markOn} />
            </div>
            {audioErr && <div className="absolute inset-x-6 top-16 mx-auto flex max-w-lg items-center gap-2 rounded-lg border bg-background p-3 text-sm shadow-md"><WarningCircle size={18} className="shrink-0 text-destructive" />{audioErr}</div>}
            {!buffer && !audioErr && <div className="absolute left-1/2 top-16 -translate-x-1/2 rounded-full border bg-background px-3 py-1 text-xs text-muted-foreground shadow-sm">Loading audio…</div>}
            {/* transport */}
            <div className="flex items-center gap-3 md:gap-4">
              <Tooltip content="Back 5 s"><Button variant="ghost" size="icon-sm" className="hidden md:inline-flex" onClick={() => player.seek(player.t - 5)} aria-label="Back 5 seconds"><SkipBack /></Button></Tooltip>
              <Button size="icon" className="size-10 rounded-full" onClick={player.toggle} disabled={!buffer} aria-label={player.playing ? "Pause" : "Play"}>{player.playing ? <Pause weight="fill" /> : <Play weight="fill" />}</Button>
              <Tooltip content="Forward 5 s"><Button variant="ghost" size="icon-sm" className="hidden md:inline-flex" onClick={() => player.seek(player.t + 5)} aria-label="Forward 5 seconds"><SkipForward /></Button></Tooltip>
              <span className="font-mono tabular-nums" aria-label="Playback time"><span className="text-base font-medium md:text-lg">{formatTime(player.t, true)}</span><span className="text-xs text-muted-foreground"> / {formatTime(player.dur, true)}</span></span>
              <Tooltip content={player.muted ? "Unmute" : "Mute"}><Button variant="ghost" size="icon-sm" className="hidden md:inline-flex" onClick={() => player.setMuted(!player.muted)} aria-label={player.muted ? "Unmute" : "Mute"}>{player.muted ? <SpeakerSlash /> : <SpeakerHigh />}</Button></Tooltip>
              <Tooltip content="Full-screen preview"><Button variant="ghost" size="icon-sm" className="hidden md:inline-flex" onClick={() => setPreviewOpen(true)} aria-label="Full-screen preview"><CornersOut /></Button></Tooltip>
            </div>
          </div>
          <div className="hidden md:block">
            {desktop && <Timeline project={project} peaks={timelinePeaks} t={player.t} onSeek={player.seek} snap={snap} setSnap={setSnap} onSplit={split} onTrim={onTrim} />}
          </div>
          {/* mobile bottom sheet */}
          <div className={cn("relative rounded-t-2xl border-t bg-background shadow-[0_-8px_24px_-12px_rgb(0_0_0/0.15)] md:hidden", sheet ? "max-h-[46dvh] overflow-y-auto" : "")}>
            <button className="sticky top-0 z-10 grid w-full place-items-center bg-background pb-1 pt-2" onClick={() => setSheet(!sheet)} aria-label={sheet ? "Collapse panel" : "Expand panel"}><span className="h-1 w-9 rounded-full bg-border" /></button>
            {sheet && !desktop && (
              <div className="grid gap-5 px-4 pb-5">
                <h2 className="text-base font-semibold">{meta.title}</h2>
                {tab === "trim" && <Timeline compact project={project} peaks={timelinePeaks.filter((_, i) => i % 3 === 0)} t={player.t} onSeek={player.seek} snap={snap} setSnap={setSnap} onSplit={split} onTrim={onTrim} />}
                {tab === "format" && ratioControl}
                {panelBody}
              </div>
            )}
          </div>
          <nav className="grid grid-cols-6 border-t md:hidden" aria-label="Editor tools">
            {TABS.map(({ id, label, icon: I }) => (
              <button key={id} onClick={() => { setTab(id); setSheet(true); }} aria-current={tab === id ? "true" : undefined}
                className={cn("relative grid h-14 place-items-center content-center gap-1 text-[10px]", tab === id ? "font-medium text-foreground" : "text-muted-foreground")}>
                {tab === id && <span className="absolute inset-x-3 top-0 h-[2px] rounded-b-full bg-brand" />}
                <I size={18} />{label}
              </button>
            ))}
          </nav>
        </main>
      </div>
      <ExportDialog open={exportOpen} onOpenChange={setExportOpen} project={project} buffer={buffer} />
      <Dialog open={previewOpen} onOpenChange={(o) => { setPreviewOpen(o); if (!o) player.pause(); }}>
        <DialogContent title="Preview" description={`${project.ratio} · ${formatTime(player.dur, true)} ${markOn ? " · watermark shows until you’re on a paid plan" : ""}`} className="h-[min(92dvh,900px)] max-w-[min(92vw,1100px)] grid-rows-[auto_minmax(0,1fr)_auto]">
          <div className="min-h-0 [&_canvas]:rounded-lg [&_canvas]:shadow-lg"><AudiogramCanvas project={project} brand={brand} t={player.t} peaks={clipPeaks} level={level} watermark={markOn} /></div>
          <div className="flex items-center justify-center gap-4">
            <Button size="icon" className="size-10 rounded-full" onClick={player.toggle} aria-label={player.playing ? "Pause" : "Play"}>{player.playing ? <Pause weight="fill" /> : <Play weight="fill" />}</Button>
            <span className="font-mono text-sm tabular-nums">{formatTime(player.t, true)} <span className="text-muted-foreground">/ {formatTime(player.dur, true)}</span></span>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
