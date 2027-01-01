"use client";
import * as React from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useStore } from "@/lib/store";
import { loadExport } from "@/lib/audio-db";
import { setShareLink } from "@/lib/account";
import { postCaption } from "@/lib/srt";
import { useGuard, FullPageSpinner } from "@/components/app/guard";
import { Logo } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import { Badge, Card } from "@/components/ui/misc";
import { Tooltip } from "@/components/ui/tooltip";
import { Check, Copy, DownloadSimple, House, ArrowsClockwise, Sparkle, X, CaretLeft, ArrowSquareOut, LinkSimple } from "@/components/icons";
import { downloadBlob } from "@/lib/export";
import { cn, formatTime } from "@/lib/utils";

const PLATFORMS = ["TikTok", "Instagram Reels", "YouTube Shorts", "X", "LinkedIn"];

export function ReadyPage() {
  const ok = useGuard();
  const params = useSearchParams();
  const id = params.get("id") ?? "";
  const ids = (params.get("e") ?? "").split(",").filter(Boolean);
  const project = useStore((s) => s.projects.find((p) => p.id === id));
  const brand = useStore((s) => s.brand);
  const isPublic = useStore((s) => s.publicIds.includes(id));
  const [sharing, setSharing] = React.useState(false);
  const [shareErr, setShareErr] = React.useState<string | null>(null);
  const [blobs, setBlobs] = React.useState<Record<string, Blob | null>>({});
  const [variant, setVariant] = React.useState(0);
  const [copied, setCopied] = React.useState<string | null>(null);

  const exps = React.useMemo(() => {
    if (!project) return [];
    const list = ids.length ? project.exports.filter((e) => ids.includes(e.id)) : project.exports.slice(0, 3);
    return list.sort((a, b) => ["9:16", "1:1", "16:9"].indexOf(a.ratio) - ["9:16", "1:1", "16:9"].indexOf(b.ratio));
  }, [project, ids.join(",")]); // eslint-disable-line react-hooks/exhaustive-deps

  React.useEffect(() => { exps.forEach((e) => loadExport(e.id).then((b) => setBlobs((m) => ({ ...m, [e.id]: b ?? null })))); }, [exps]);
  const urls = React.useMemo(() => Object.fromEntries(Object.entries(blobs).map(([k, b]) => [k, b ? URL.createObjectURL(b) : null])), [blobs]);

  if (!ok) return <FullPageSpinner />;
  if (!project) return <div className="grid min-h-dvh place-items-center text-sm text-muted-foreground">We couldn’t find that clip in your account. <Link href="/home" className="underline">Back to home</Link></div>;

  const shareUrl = typeof window !== "undefined" ? `${location.origin}/share/?id=${project.id}` : "";
  const toggleShare = async (on: boolean) => {
    setSharing(true); setShareErr(null);
    try { const url = await setShareLink(project.id, on); if (on) await copy(url, "link"); }
    catch (e) { setShareErr(e instanceof Error ? e.message : "Couldn’t update the share link."); }
    setSharing(false);
  };
  const caption = postCaption(project, brand.showName, variant);
  const copy = async (text: string, key: string) => { try { await navigator.clipboard.writeText(text); } catch {} setCopied(key); setTimeout(() => setCopied(null), 1800); };
  const others = (project.moments ?? []).filter((m) => Math.abs(m.start - project.trim.start) > 1).length;
  const nameFor = (e: (typeof exps)[number]) => e.name ?? `${project.title.replace(/\s+/g, "-").toLowerCase()}-${e.ratio.replace(":", "x")}.mp4`;

  return (
    <div className="min-h-dvh bg-background">
      <header className="flex h-16 items-center gap-3 border-b px-4 md:px-6">
        <Link href="/home" className="hidden md:block" aria-label="WaveForm home"><Logo size={28} /></Link>
        <Link href={`/editor?id=${project.id}`} className="grid size-8 place-items-center rounded-md hover:bg-accent md:hidden" aria-label="Back to editor"><X size={18} /></Link>
        <span className="flex-1 text-center text-sm font-medium md:hidden">Ready</span>
        <div className="ml-auto hidden items-center gap-2 md:flex">
          <Button variant="ghost" asChild><Link href={`/editor?id=${project.id}`}><CaretLeft />Back to editor</Link></Button>
          <Button variant="outline" asChild><Link href="/home"><House />Dashboard</Link></Button>
        </div>
      </header>
      <main className="mx-auto grid max-w-[1200px] gap-8 px-5 py-8 md:px-10 md:py-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
        <section className="grid content-start gap-6">
          <div className="grid gap-3">
            <Badge variant="success" className="w-fit"><Check size={12} weight="bold" />{exps.length} video{exps.length === 1 ? "" : "s"} ready</Badge>
            <h1 className="text-[34px] font-semibold leading-[1.1] tracking-[-0.02em] md:text-[44px]">Your clips are ready to post</h1>
            <p className="max-w-md text-sm text-muted-foreground">Download the MP4s, grab a share link, and copy a ready-made caption.</p>
          </div>
          <div className="flex flex-wrap items-end gap-4">
            {exps.map((e) => (
              <div key={e.id} className={cn("grid gap-2", e.ratio === "9:16" ? "w-[180px]" : e.ratio === "1:1" ? "w-[180px]" : "w-full max-w-[360px]")}>
                <div className={cn("overflow-hidden rounded-lg bg-[#111113]", e.ratio === "9:16" ? "aspect-[9/16]" : e.ratio === "1:1" ? "aspect-square" : "aspect-video")}>
                  {urls[e.id] ? <video src={urls[e.id]!} controls playsInline className="size-full object-contain" aria-label={`${e.ratio} video`} />
                    : <div className="grid size-full place-items-center px-3 text-center text-xs text-white/60">{blobs[e.id] === null ? "This file is no longer saved — export again from the editor." : "Loading…"}</div>}
                </div>
                <span className="font-mono text-[11px] text-muted-foreground">{e.ratio} · {e.width ?? "—"}×{e.height ?? "—"} · {(e.size / 1024 / 1024).toFixed(1)} MB</span>
                <Button disabled={!blobs[e.id]} onClick={() => blobs[e.id] && downloadBlob(blobs[e.id]!, nameFor(e))}><DownloadSimple /><span className="md:hidden">Save video</span><span className="hidden md:inline">Download MP4</span></Button>
              </div>
            ))}
            {!exps.length && <Card className="p-6 text-sm text-muted-foreground">No exports yet. <Link href={`/editor?id=${project.id}`} className="underline">Open the editor</Link> to make one.</Card>}
          </div>
        </section>

        <section className="grid content-start gap-4">
          <Card className="grid gap-3 p-5">
            <h2 className="text-base font-semibold">Share link</h2>
            {isPublic ? (<>
              <div className="flex gap-2">
                <code className="flex h-9 min-w-0 flex-1 items-center truncate rounded-md bg-muted px-3 font-mono text-[13px]">{shareUrl.replace(/^https?:\/\//, "")}</code>
                <Button variant="outline" onClick={() => copy(shareUrl, "link")}>{copied === "link" ? <Check /> : <Copy />}{copied === "link" ? "Copied" : "Copy"}</Button>
                <Tooltip content="Open the share page"><Button variant="ghost" size="icon" asChild><a href={shareUrl} target="_blank" rel="noopener" aria-label="Open share page"><ArrowSquareOut /></a></Button></Tooltip>
              </div>
              <p className="text-xs text-muted-foreground">Anyone with the link can play this clip, on any device. <button className="underline underline-offset-4 hover:text-foreground disabled:opacity-50" disabled={sharing} onClick={() => toggleShare(false)}>Turn off link</button></p>
            </>) : (<>
              <p className="text-sm text-muted-foreground">Create a public page with a player for this clip. Only people with the link can open it, and you can turn it off any time.</p>
              <Button className="w-fit" disabled={sharing} onClick={() => toggleShare(true)}><LinkSimple />{sharing ? "Creating link…" : "Create share link"}</Button>
            </>)}
            {shareErr && <p className="text-xs text-destructive" role="alert">{shareErr}</p>}
          </Card>
          <Card className="grid gap-3 p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold">Post caption</h2>
              <Button variant="ghost" size="sm" onClick={() => setVariant((v) => v + 1)}><ArrowsClockwise />Regenerate</Button>
            </div>
            <p className="whitespace-pre-line rounded-lg bg-muted p-4 text-[13px] leading-5">{caption}</p>
            <Button variant="outline" size="sm" className="w-fit" onClick={() => copy(caption, "caption")}>{copied === "caption" ? <Check /> : <Copy />}{copied === "caption" ? "Copied" : "Copy caption"}</Button>
          </Card>
          <Card className="grid gap-3 p-5">
            <h2 className="flex items-center gap-2 text-base font-semibold">Post directly<Badge variant="muted" className="font-mono text-[10px] uppercase">Phase 2</Badge></h2>
            <div className="flex flex-wrap gap-1.5">{PLATFORMS.map((p) => <span key={p} className="rounded-md border px-2.5 py-1 text-[13px] text-muted-foreground">{p}</span>)}</div>
          </Card>
          <div className="flex flex-wrap items-center gap-3 rounded-xl bg-primary p-4 text-primary-foreground">
            <div className="grid flex-1 gap-0.5">
              <span className="text-sm font-medium">Make another clip from {project.title.split("—")[0].trim()}</span>
              <span className="text-xs opacity-70">{others ? `${others} more suggested moment${others === 1 ? "" : "s"} waiting` : `Pick any other passage from the ${formatTime(project.duration)} episode`}</span>
            </div>
            <NextMoment projectId={project.id} />
          </div>
        </section>
      </main>
    </div>
  );
}

function NextMoment({ projectId }: { projectId: string }) {
  const dup = useStore((s) => s.duplicateProject);
  return (
    <Button variant="outline" size="sm" className="border-transparent bg-background text-foreground hover:bg-background/90"
      onClick={() => { const id = dup(projectId); if (id) location.href = `/clip/moment/?id=${id}`; }}>
      <Sparkle />Next moment
    </Button>
  );
}
