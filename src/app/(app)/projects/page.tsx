"use client";
import * as React from "react";
import Link from "next/link";
import { useStore } from "@/lib/store";
import { PageHeader } from "@/components/app/sidebar";
import { EmptyProjects, MiniWave, StatusBadge } from "@/components/app/project-card";
import { Button } from "@/components/ui/button";
import { Input, NativeSelect } from "@/components/ui/input";
import { Card } from "@/components/ui/misc";
import { MagnifyingGlass, Plus } from "@/components/icons";
import { TEMPLATES } from "@/lib/templates";
import { formatTime, timeAgo } from "@/lib/utils";
import { useNewClip } from "@/components/app/new-clip";

export default function ProjectsPage() {
  const projects = useStore((s) => s.projects);
  const [q, setQ] = React.useState("");
  const [sort, setSort] = React.useState("edited");
  const { pick, input } = useNewClip();
  const list = projects
    .filter((p) => p.title.toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => (sort === "edited" ? b.updatedAt - a.updatedAt : sort === "created" ? b.createdAt - a.createdAt : a.title.localeCompare(b.title)));
  return (
    <>
      <PageHeader title="Projects" description={`${projects.length} clip${projects.length === 1 ? "" : "s"} across your episodes.`} actions={<>{input}<Button onClick={pick}><Plus weight="bold" />New clip</Button></>} />
      <div className="flex flex-wrap gap-3">
        <div className="relative w-72">
          <MagnifyingGlass size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by title" className="pl-9" aria-label="Search projects" />
        </div>
        <NativeSelect value={sort} onChange={(e) => setSort(e.target.value)} className="w-44" aria-label="Sort">
          <option value="edited">Last edited</option><option value="created">Newest</option><option value="title">Title A–Z</option>
        </NativeSelect>
      </div>
      {list.length ? (
        <Card className="overflow-hidden">
          <div className="grid grid-cols-[1fr_90px_90px_120px_110px] gap-4 border-b bg-muted/50 px-5 py-2.5 text-xs font-medium text-muted-foreground">
            <span>Clip</span><span>Format</span><span>Length</span><span>Edited</span><span>Status</span>
          </div>
          {list.map((p) => {
            const t = TEMPLATES[p.template];
            return (
              <Link key={p.id} href={`/editor?id=${p.id}`} className="grid grid-cols-[1fr_90px_90px_120px_110px] items-center gap-4 border-b px-5 py-3 text-sm transition-colors last:border-0 hover:bg-accent/60">
                <span className="flex min-w-0 items-center gap-3">
                  <span className="grid h-10 w-14 shrink-0 place-items-center rounded-md" style={{ background: t.bg }}><MiniWave peaks={p.thumbPeaks.slice(0, 40)} accent={p.waveform.color} unplayed={t.unplayed} className="h-6 gap-[2px]" /></span>
                  <span className="grid min-w-0"><span className="truncate font-medium">{p.title}</span><span className="truncate text-xs text-muted-foreground">{p.audioName || "Sample audio"}</span></span>
                </span>
                <span className="font-mono text-xs">{p.ratio}</span>
                <span className="font-mono text-xs">{formatTime(p.trim.end - p.trim.start)}</span>
                <span className="text-muted-foreground">{timeAgo(p.updatedAt)}</span>
                <span><StatusBadge status={p.status} /></span>
              </Link>
            );
          })}
        </Card>
      ) : <EmptyProjects filtered={projects.length > 0} />}
    </>
  );
}
