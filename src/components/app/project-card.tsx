"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { TEMPLATES } from "@/lib/templates";
import type { Project, ProjectStatus } from "@/lib/types";
import { useStore } from "@/lib/store";
import { formatTime, timeAgo, cn } from "@/lib/utils";
import { Badge } from "@/components/ui/misc";
import { Dropdown, DropdownContent, DropdownItem, DropdownSeparator, DropdownTrigger } from "@/components/ui/dropdown";
import { DotsThree, PencilSimple, Copy, Trash, Waveform } from "@/components/icons";
import { deleteAudio } from "@/lib/audio-db";

export function StatusBadge({ status }: { status: ProjectStatus }) {
  const map = { draft: ["muted", "Draft"], rendering: ["warning", "Rendering"], ready: ["success", "Ready"], failed: ["destructive", "Failed"] } as const;
  const [v, l] = map[status];
  return <Badge variant={v} dot>{l}</Badge>;
}

export function MiniWave({ peaks, played = 0.5, accent, unplayed, className }: { peaks: number[]; played?: number; accent: string; unplayed: string; className?: string }) {
  return (
    <div className={cn("flex h-16 items-center gap-[3px]", className)} aria-hidden>
      {peaks.filter((_, i) => i % 2 === 0).map((v, i, a) => (
        <span key={i} className="w-[3px] rounded-full" style={{ height: `${Math.max(8, v * 100)}%`, background: i / a.length < played ? accent : unplayed }} />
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
        <div className="relative grid h-36 place-items-center" style={{ background: tpl.bg }}>
          <MiniWave peaks={p.thumbPeaks} played={0.5} accent={p.waveform.matchAccent ? tpl.accent : p.waveform.color} unplayed={tpl.unplayed} className="h-14 px-6" />
          <span className="absolute bottom-2.5 right-2.5 rounded-md bg-black/60 px-1.5 py-0.5 font-mono text-[11px] text-white">{formatTime(p.trim.end - p.trim.start)}</span>
          <span className="absolute left-2.5 top-2.5 rounded-md bg-black/40 px-1.5 py-0.5 font-mono text-[11px] text-white/90">{p.ratio}</span>
        </div>
      </Link>
      <div className="grid gap-1.5 px-3.5 pb-3 pt-3">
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
          <span>{p.ratio} · Edited {timeAgo(p.updatedAt)}</span>
          <StatusBadge status={p.status} />
        </div>
      </div>
    </div>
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
