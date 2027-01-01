"use client";
import Link from "next/link";
import { useStore } from "@/lib/store";
import { PageHeader } from "@/components/app/sidebar";
import { Dropzone } from "@/components/app/dropzone";
import { Card } from "@/components/ui/misc";
import { MiniWave } from "@/components/app/project-card";
import { formatTime, timeAgo } from "@/lib/utils";
import { MusicNotes } from "@/components/icons";

export default function UploadsPage() {
  const projects = useStore((s) => s.projects);
  const sources = Object.values(
    projects.reduce<Record<string, { id: string; name: string; duration: number; peaks: number[]; clips: number; last: number; firstProject: string }>>((acc, p) => {
      if (!p.audioId) return acc;
      const a = acc[p.audioId] ?? { id: p.audioId, name: p.audioName, duration: p.duration, peaks: p.thumbPeaks, clips: 0, last: 0, firstProject: p.id };
      a.clips++; a.last = Math.max(a.last, p.updatedAt);
      acc[p.audioId] = a;
      return acc;
    }, {})
  );
  return (
    <>
      <PageHeader title="Uploads" description="Source audio saved to your account. One upload can become many clips." />
      <Dropzone compact />
      {sources.length ? (
        <Card className="divide-y overflow-hidden">
          {sources.map((s) => (
            <div key={s.id} className="flex items-center gap-4 px-5 py-3.5">
              <span className="grid size-10 place-items-center rounded-md bg-muted"><MusicNotes size={20} weight="duotone" /></span>
              <div className="grid min-w-0 flex-1">
                <span className="truncate text-sm font-medium">{s.name}</span>
                <span className="text-xs text-muted-foreground">{formatTime(s.duration)} · {s.clips} clip{s.clips > 1 ? "s" : ""} · used {timeAgo(s.last)}</span>
              </div>
              <MiniWave peaks={s.peaks.slice(0, 60)} played={0} accent="var(--brand)" unplayed="var(--wave-unplayed)" className="hidden h-8 gap-[2px] lg:flex" />
              <Link href={`/editor?id=${s.firstProject}`} className="text-sm font-medium underline-offset-4 hover:underline">Open</Link>
            </div>
          ))}
        </Card>
      ) : (
        <p className="text-sm text-muted-foreground">No uploads yet. Audio you add appears here.</p>
      )}
    </>
  );
}
