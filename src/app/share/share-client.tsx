"use client";
import * as React from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useStore } from "@/lib/store";
import { loadSharedClip } from "@/lib/cloud";
import type { BrandKit, Project } from "@/lib/types";

const myBrandDefaults: BrandKit = { showName: "", handle: "", color: "#ff4f1a", font: "DM Sans", captionStyle: "karaoke" };
import { getBuffer } from "@/lib/buffer-cache";
import { computeEnvelope, computePeaks } from "@/lib/audio";
import { FADE_IN, FADE_OUT } from "@/lib/export";
import { usePlayer } from "@/components/editor/use-player";
import { AudiogramCanvas } from "@/components/app/audiogram";
import { Logo, LogoMark } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import { Play, Pause, LinkSimple, Check } from "@/components/icons";

/** Public share page (Figma D18). Opens any clip its creator shared, on any device. */
export function SharePage() {
  const id = useSearchParams().get("id") ?? "";
  const hydrated = useStore((s) => s.hydrated);
  const own = useStore((s) => s.projects.find((p) => p.id === id));
  const myBrand = useStore((s) => s.brand);
  const myId = useStore((s) => s.user?.id);
  // Someone else's clip (or the creator on another device): load it through its public link.
  const [remote, setRemote] = React.useState<{ project: Project; ownerId: string; brand: Partial<BrandKit> } | null | "loading">("loading");
  React.useEffect(() => {
    if (!hydrated || own || !id) return;
    let live = true;
    loadSharedClip(id).then((r) => live && setRemote(r)).catch(() => live && setRemote(null));
    return () => { live = false; };
  }, [hydrated, own, id]);
  const project = own ?? (remote && remote !== "loading" ? remote.project : undefined);
  const ownerId = own ? myId : remote && remote !== "loading" ? remote.ownerId : undefined;
  const brand: BrandKit = own ? myBrand : { ...myBrandDefaults, ...(remote && remote !== "loading" ? remote.brand : {}) };
  const [buffer, setBuffer] = React.useState<AudioBuffer | null>(null);
  const [copied, setCopied] = React.useState(false);
  React.useEffect(() => { if (project) getBuffer(project.audioId, ownerId).then(setBuffer).catch(() => {}); }, [project?.audioId, ownerId]); // eslint-disable-line react-hooks/exhaustive-deps
  const a = project?.audio ?? { fadeIn: true, fadeOut: true };
  const player = usePlayer(buffer, project?.trim.start ?? 0, project?.trim.end ?? 0, false, { in: a.fadeIn ? FADE_IN : 0, out: a.fadeOut ? FADE_OUT : 0 });
  const peaks = React.useMemo(() => (buffer && project ? computePeaks(buffer, 160, project.trim.start, project.trim.end) : undefined), [buffer, project]);
  const env = React.useMemo(() => (buffer ? computeEnvelope(buffer, 30) : null), [buffer]);

  const shell = (children: React.ReactNode) => (
    <div className="dark min-h-dvh bg-[#0a0a0a] text-[#fafafa]">
      <header className="flex items-center justify-between px-5 py-4 md:px-8">
        <Link href="/" aria-label="WaveForm"><Logo size={28} /></Link>
        <Button variant="outline" size="sm" asChild className="border-white/20 bg-transparent text-white hover:bg-white/10 hover:text-white"><Link href="/signup">Make your own — free</Link></Button>
      </header>
      {children}
    </div>
  );
  if (!hydrated || (!own && remote === "loading" && !!id)) return shell(null);
  if (!project) return shell(
    <main className="mx-auto grid max-w-md place-items-center gap-3 px-6 py-24 text-center">
      <LogoMark size={40} />
      <h1 className="text-xl font-semibold">This clip isn’t available</h1>
      <p className="text-sm text-white/60">The link may be wrong, or the creator turned it off.</p>
    </main>
  );

  const level = env ? env[Math.min(env.length - 1, Math.floor((project.trim.start + player.t) * 30))] ?? 0 : 0.5;
  const line = project.captions.segments.slice(0, 2).map((x) => x.text).join(" ");
  const show = brand.showName || project.title;
  return shell(
    <main className="mx-auto grid max-w-[1000px] items-center gap-10 px-5 pb-16 pt-4 md:grid-cols-[minmax(0,380px)_1fr] md:px-8 md:pt-10">
      <div className="relative mx-auto aspect-[9/16] w-full max-w-[380px] [&_canvas]:rounded-xl">
        <AudiogramCanvas project={{ ...project, ratio: "9:16" }} brand={brand} t={player.t} peaks={peaks} level={level} />
        <button onClick={player.toggle} disabled={!buffer} aria-label={player.playing ? "Pause" : "Play"} className="absolute inset-0 grid place-items-center rounded-xl outline-none focus-visible:ring-[3px] focus-visible:ring-white/50">
          {!player.playing && <span className="grid size-16 place-items-center rounded-full bg-white/90 text-black shadow-lg"><Play size={24} weight="fill" /></span>}
        </button>
      </div>
      <div className="grid content-center gap-4">
        <p className="font-mono text-[11px] uppercase tracking-[0.04em] text-white/50">{show} · {project.episode.split("·")[0].trim()}</p>
        <h1 className="text-[26px] font-semibold leading-tight tracking-[-0.01em] md:text-3xl">{line ? `“${line}”` : project.title}</h1>
        <p className="text-sm text-white/60">A {Math.round(project.trim.end - project.trim.start)}-second moment from “{project.episode.split("·").pop()?.trim() || project.title}”{brand.showName ? ` on ${brand.showName}` : ""}.</p>
        <div className="flex flex-wrap gap-2">
          <Button onClick={player.toggle} disabled={!buffer} className="bg-white text-black hover:bg-white/90">{player.playing ? <Pause weight="fill" /> : <Play weight="fill" />}{player.playing ? "Pause" : "Listen to this clip"}</Button>
          <Button variant="outline" className="border-white/20 bg-transparent text-white hover:bg-white/10 hover:text-white" onClick={async () => { try { await navigator.clipboard.writeText(location.href); } catch {} setCopied(true); setTimeout(() => setCopied(false), 1800); }}>{copied ? <Check /> : <LinkSimple />}{copied ? "Copied" : "Copy link"}</Button>
        </div>
        <Link href="/signup" className="flex w-fit items-center gap-3 rounded-lg bg-white/10 px-3 py-2 text-xs text-white/70 hover:bg-white/15"><LogoMark size={22} />Made with WaveForm — turn any audio into video in minutes.</Link>
      </div>
    </main>
  );
}
