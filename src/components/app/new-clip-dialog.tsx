"use client";
import * as React from "react";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Badge, Checkbox, FilterChip, Progress, SwitchRow } from "@/components/ui/misc";
import { UploadSimple, MusicNotes, X, WarningCircle, CheckCircle, LinkSimple, ArrowRight, CircleNotch } from "@/components/icons";
import { ACCEPT, readAudio, UploadError } from "@/lib/project";
import { resolveLink, fetchAudio, type FeedEpisode } from "@/lib/rss";
import { formatTime, cn } from "@/lib/utils";
import { useCreateProject } from "./new-clip";

type Tab = "upload" | "link";
type FileState =
  | { k: "none" }
  | { k: "loading"; name: string; size: number; p: number; phase: string; t0: number }
  | { k: "ready"; name: string; size: number; blob: Blob; buffer: AudioBuffer }
  | { k: "error"; name: string; size: number; msg: string };

const mb = (b: number) => (b >= 1024 * 1024 ? `${Math.round(b / 1024 / 1024)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);

export function NewClipDialog({ open, onOpenChange, initialTab, initialFile }: { open: boolean; onOpenChange: (o: boolean) => void; initialTab: Tab; initialFile?: File }) {
  const create = useCreateProject();
  const [tab, setTab] = React.useState<Tab>(initialTab);
  const [file, setFile] = React.useState<FileState>({ k: "none" });
  const [moments, setMoments] = React.useState(true);
  const [rights, setRights] = React.useState(false);
  const [over, setOver] = React.useState(false);
  const [submitting, setSubmitting] = React.useState(false);
  const run = React.useRef(0);
  const pickRef = React.useRef<HTMLInputElement>(null);

  const load = React.useCallback(async (blob: Blob, name: string) => {
    const id = ++run.current;
    const t0 = performance.now();
    setFile({ k: "loading", name, size: blob.size, p: 0, phase: "reading", t0 });
    try {
      const buffer = await readAudio(blob, (p, phase) => id === run.current && setFile({ k: "loading", name, size: blob.size, p: phase === "decoding" ? 0.96 : p * 0.95, phase, t0 }));
      if (id === run.current) setFile({ k: "ready", name, size: blob.size, blob, buffer });
    } catch (e) {
      if (id === run.current) setFile({ k: "error", name, size: blob.size, msg: e instanceof UploadError ? e.message : "Something went wrong reading that file. Please try again." });
    }
  }, []);

  React.useEffect(() => { if (initialFile) load(initialFile, initialFile.name); }, [initialFile, load]);

  const ready = file.k === "ready";
  const submit = async () => {
    if (file.k !== "ready") return;
    setSubmitting(true);
    try {
      await create(file.blob, file.name, file.buffer, moments);
      onOpenChange(false);
    } catch (e) {
      setFile({ k: "error", name: file.name, size: file.size, msg: (e as Error).message || "Couldn’t save the audio. Check your connection and storage space." });
    } finally { setSubmitting(false); }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !submitting && onOpenChange(o)}>
      <DialogContent
        title="New clip"
        description="Bring in the audio you want to turn into a video."
        className="max-w-[600px]"
        footer={
          <>
            <label className="flex flex-1 items-center gap-2.5 text-[13px] text-muted-foreground">
              <Checkbox checked={rights} onCheckedChange={setRights} />I own or have rights to this audio
            </label>
            <Button variant="ghost" onClick={() => onOpenChange(false)} disabled={submitting}>Cancel</Button>
            <Button onClick={submit} disabled={!ready || !rights || submitting}>{submitting ? <><CircleNotch className="animate-spin" />Saving…</> : "Continue"}</Button>
          </>
        }
      >
        <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Source">
          <FilterChip role="tab" aria-selected={tab === "upload"} selected={tab === "upload"} onClick={() => setTab("upload")}>Upload file</FilterChip>
          <FilterChip role="tab" aria-selected={tab === "link"} selected={tab === "link"} onClick={() => setTab("link")}>Podcast RSS / link</FilterChip>
          <FilterChip role="tab" aria-selected={false} disabled className="opacity-100 text-subtle-foreground shadow-none">Record<Badge variant="muted" className="px-1.5 py-0 font-mono text-[10px] uppercase tracking-wide">Soon</Badge></FilterChip>
        </div>

        {tab === "upload" ? (
          <button
            type="button"
            onClick={() => pickRef.current?.click()}
            onDragOver={(e) => { e.preventDefault(); setOver(true); }}
            onDragLeave={() => setOver(false)}
            onDrop={(e) => { e.preventDefault(); setOver(false); const f = e.dataTransfer.files?.[0]; if (f) load(f, f.name); }}
            className={cn("grid place-items-center gap-2 rounded-xl border-[1.5px] border-dashed px-6 py-8 text-center transition-colors outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40", over ? "border-brand bg-brand-muted" : "border-foreground/70 bg-muted/60 hover:bg-muted")}
          >
            <UploadSimple size={20} className={over ? "text-brand" : ""} />
            <span className="text-base font-semibold">{over ? "Drop it here" : file.k === "none" ? "Drop to upload" : "Drop another file to replace"}</span>
            <span className="text-xs text-muted-foreground">MP3 · WAV · M4A · AAC · FLAC — max 2 h / 500 MB · or click to browse</span>
          </button>
        ) : (
          <LinkPanel onAudio={load} />
        )}
        <input ref={pickRef} type="file" accept={ACCEPT} className="hidden" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) load(f, f.name); }} />

        {file.k !== "none" && <FileRow f={file} onRemove={() => { run.current++; setFile({ k: "none" }); }} />}

        <div className="grid gap-4">
          <SwitchRow disabled title={<span className="flex items-center gap-2">Transcribe for captions<Badge variant="muted" className="px-1.5 py-0 font-mono text-[10px] uppercase tracking-wide">Soon</Badge></span>} hint="Automatic transcripts are coming. For now, paste your script in the Captions panel.">
            <Switch checked={false} disabled aria-label="Transcribe for captions" />
          </SwitchRow>
          <SwitchRow title="Find the best moments" hint="Scores the audio for lively, steady 20–42 s stretches to start from.">
            <Switch checked={moments} onCheckedChange={setMoments} aria-label="Find the best moments" />
          </SwitchRow>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function FileRow({ f, onRemove }: { f: Exclude<FileState, { k: "none" }>; onRemove: () => void }) {
  const pct = f.k === "loading" ? f.p : f.k === "ready" ? 1 : 0;
  const eta = f.k === "loading" && f.p > 0.05 ? Math.max(1, Math.round(((performance.now() - f.t0) / f.p) * (1 - f.p) / 1000)) : null;
  return (
    <div className={cn("flex items-center gap-3 rounded-xl border p-3", f.k === "error" && "border-destructive/40")}>
      <span className="grid size-10 shrink-0 place-items-center rounded-md bg-muted"><MusicNotes size={18} /></span>
      <div className="grid min-w-0 flex-1 gap-1.5">
        <div className="flex items-center justify-between gap-3">
          <span className="truncate text-sm font-medium">{f.name}</span>
          <span className="shrink-0 font-mono text-xs text-muted-foreground">
            {f.k === "loading" ? `${Math.round(pct * 100)}%` : f.k === "ready" ? <span className="flex items-center gap-1 text-success"><CheckCircle size={14} weight="fill" />Ready</span> : null}
          </span>
        </div>
        {f.k !== "error" && <Progress value={pct} label="Upload progress" className="h-1 [&>div]:bg-foreground" />}
        <span className={cn("truncate font-mono text-[11px] text-muted-foreground", f.k === "error" && "flex items-center gap-1.5 font-sans text-xs text-destructive")}>
          {f.k === "error" ? <><WarningCircle size={14} className="shrink-0" />{f.msg}</>
            : f.k === "ready" ? `${mb(f.size)} · ${formatTime(f.buffer.duration)} · ${f.buffer.numberOfChannels === 1 ? "mono" : "stereo"} · ${Math.round(f.buffer.sampleRate / 100) / 10} kHz`
            : `${mb(f.size)} · ${f.phase === "decoding" ? "decoding audio…" : `reading${eta ? ` — about ${eta}s left` : "…"}`}`}
        </span>
      </div>
      <button type="button" onClick={onRemove} aria-label="Remove file" className="rounded-md p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground"><X size={16} /></button>
    </div>
  );
}

function LinkPanel({ onAudio }: { onAudio: (b: Blob, name: string) => void }) {
  const [url, setUrl] = React.useState("");
  const [busy, setBusy] = React.useState<string | null>(null);
  const [err, setErr] = React.useState<string | null>(null);
  const [feed, setFeed] = React.useState<{ title: string; episodes: FeedEpisode[] } | null>(null);
  const go = async () => {
    setErr(null); setFeed(null); setBusy("link");
    try {
      const r = await resolveLink(url);
      if (r.kind === "audio") onAudio(r.blob, r.name); else setFeed(r);
    } catch (e) { setErr((e as Error).message); } finally { setBusy(null); }
  };
  const pickEpisode = async (ep: FeedEpisode) => {
    setErr(null); setBusy(ep.url);
    try { const r = await fetchAudio(ep.url); onAudio(r.blob, `${ep.title}.${r.name.split(".").pop() || "mp3"}`); setFeed(null); }
    catch (e) { setErr((e as Error).message); } finally { setBusy(null); }
  };
  return (
    <div className="grid gap-3">
      <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (url.trim()) go(); }}>
        <div className="relative flex-1">
          <LinkSimple size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://feeds.example.com/show.rss or a .mp3 link" className="pl-9" aria-label="Podcast RSS feed or audio link" autoFocus />
        </div>
        <Button type="submit" variant="outline" disabled={!url.trim() || !!busy}>{busy === "link" ? <CircleNotch className="animate-spin" /> : <ArrowRight />}Fetch</Button>
      </form>
      <p className="text-xs text-muted-foreground">Paste an RSS feed to pick an episode, or a direct audio link. Some hosts block browser downloads — if so, download the file and upload it instead.</p>
      {err && <p className="flex items-start gap-2 rounded-lg bg-destructive-muted p-3 text-[13px] text-destructive"><WarningCircle size={16} className="mt-px shrink-0" />{err}</p>}
      {feed && (
        <div className="grid max-h-56 gap-1 overflow-y-auto rounded-xl border p-1.5">
          <p className="px-2 py-1 text-xs font-medium text-muted-foreground">{feed.title} · latest episodes</p>
          {feed.episodes.map((ep) => (
            <button key={ep.url} onClick={() => pickEpisode(ep)} disabled={!!busy} className="flex items-center gap-3 rounded-md px-2 py-2 text-left text-sm hover:bg-accent disabled:opacity-60">
              <span className="min-w-0 flex-1 truncate">{ep.title}</span>
              <span className="shrink-0 font-mono text-[11px] text-muted-foreground">{busy === ep.url ? "fetching…" : ep.duration ?? ""}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
