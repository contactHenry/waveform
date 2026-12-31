"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { TEMPLATES } from "@/lib/templates";
import type { Project } from "@/lib/types";
import { useStore } from "@/lib/store";
import { formatTime, timeAgo, cn } from "@/lib/utils";
import { StatusBadge } from "@/components/ui/misc";
import { Dropdown, DropdownContent, DropdownItem, DropdownSeparator, DropdownTrigger } from "@/components/ui/dropdown";
import { DotsThree, PencilSimple, Copy, Trash, Waveform } from "@/components/icons";
import { deleteAudio } from "@/lib/audio-db";

export { StatusBadge };

export function MiniWave({ peaks, played = 0.5, accent, unplayed, className, bars = 48 }: { peaks: number[]; played?: number; accent: string; unplayed: string; className?: string; bars?: number }) {
  const step = Math.max(1, Math.floor(peaks.length / bars));
  const pts = peaks.filter((_, i) => i % step === 0).slice(0, bars);
  return (
    <div className={cn("flex h-16 items-center gap-[2.5px]", className)} aria-hidden>
      {pts.map((v, i, a) => (
        <span key={i} className="w-[3px] shrink-0 rounded-full" style={{ height: `${Math.max(10, v * 100)}%`, background: i / a.length < played ? accent : unplayed }} />
      ))}
    </div>
  );
}

export function ProjectCard({ p }: { p: Project }) {
  const router = useRouter();
  const del = useStore((s) => s.deleteProject);
  const dup = useStore((s) => s.duplicateProject);
  const projects = useStore((s) => s.projects);
  const tpl = TEMPLATES[p.template];
  return (
    <div className="group relative overflow-hidden rounded-xl border bg-card shadow-xs transition-shadow hover:shadow-md">
      <Link href={`/editor?id=${p.id}`} className="block" aria-label={`Open ${p.title}`}>
        <div className="relative grid h-[168px] place-items-center px-6" style={{ background: p.background.type === "solid" || p.background.type === "gradient" ? p.background.color : tpl.bg }}>
          <MiniWave peaks={p.thumbPeaks} played={0.5} bars={33} accent={p.waveform.matchAccent ? tpl.accent : p.waveform.color} unplayed={tpl.unplayed} className="h-16" />
          <span className="absolute bottom-3.5 right-2 rounded-xs bg-black px-1.5 py-0.5 font-mono text-[11px] font-medium leading-[14px] text-white">{formatTime(p.trim.end - p.trim.start).replace(/^0(\d)/, "$1")}</span>
        </div>
      </Link>
      <div className="grid gap-1.5 px-4 py-3.5">
        <div className="flex items-center gap-2">
          <Link href={`/editor?id=${p.id}`} className="min-w-0 flex-1 truncate text-sm font-medium hover:underline">{p.title}</Link>
          <Dropdown>
            <DropdownTrigger className="-mr-1 rounded-md p-1 text-muted-foreground hover:bg-accent hover:text-foreground" aria-label="Project actions"><DotsThree size={18} weight="bold" /></DropdownTrigger>
            <DropdownContent>
              <DropdownItem onSelect={() => router.push(`/editor?id=${p.id}`)}><PencilSimple />Open in editor</DropdownItem>
              <DropdownItem onSelect={() => { const id = dup(p.id); if (id) router.push(`/editor?id=${id}`); }}><Copy />Duplicate</DropdownItem>
              <DropdownSeparator />
              <DropdownItem destructive onSelect={() => { const shared = projects.some((x) => x.id !== p.id && x.audioId === p.audioId); del(p.id); if (!shared && p.audioId) deleteAudio(p.audioId); }}><Trash />Delete</DropdownItem>
            </DropdownContent>
          </Dropdown>
        </div>
        <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
          <span className="truncate">{p.ratio} · Edited {timeAgo(p.updatedAt)}</span>
          <StatusBadge status={p.status} />
        </div>
      </div>
    </div>
  );
}

/** Mobile list row (Figma M02). */
export function ProjectRow({ p }: { p: Project }) {
  const tpl = TEMPLATES[p.template];
  return (
    <Link href={`/editor?id=${p.id}`} className="flex items-center gap-3 rounded-xl border bg-card p-2.5 shadow-xs">
      <span className="grid h-12 w-14 shrink-0 place-items-center overflow-hidden rounded-md px-1.5" style={{ background: tpl.bg }}>
        <MiniWave peaks={p.thumbPeaks} bars={12} played={0.5} accent={p.waveform.matchAccent ? tpl.accent : p.waveform.color} unplayed={tpl.unplayed} className="h-6 gap-[2px]" />
      </span>
      <span className="grid min-w-0 flex-1 gap-0.5">
        <span className="truncate text-sm font-medium">{p.title}</span>
        <span className="truncate font-mono text-[11px] text-muted-foreground">{formatTime(p.trim.end - p.trim.start)} · {p.ratio} · {timeAgo(p.updatedAt)}</span>
      </span>
      <StatusBadge status={p.status} />
    </Link>
  );
}

export function EmptyProjects({ filtered }: { filtered?: boolean }) {
  return (
    <div className="grid place-items-center gap-3 rounded-2xl border bg-muted/40 px-6 py-14 text-center">
      <span className="grid size-12 place-items-center rounded-full bg-background shadow-xs"><Waveform size={22} weight="duotone" className="text-brand" /></span>
      <p className="text-base font-semibold">{filtered ? "Nothing matches that" : "Your first clip is one upload away"}</p>
      <p className="max-w-sm text-sm text-muted-foreground">{filtered ? "Try another filter or search term." : "Drop an episode above, or try the sample to see how trimming, captions and export work."}</p>
    </div>
  );
}
