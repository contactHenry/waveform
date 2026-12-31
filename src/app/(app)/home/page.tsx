"use client";
import * as React from "react";
import { useStore } from "@/lib/store";
import { PageHeader } from "@/components/app/sidebar";
import { Dropzone } from "@/components/app/dropzone";
import { ProjectCard, EmptyProjects } from "@/components/app/project-card";
import { Input } from "@/components/ui/input";
import { MagnifyingGlass } from "@/components/icons";
import { cn } from "@/lib/utils";
import type { ProjectStatus } from "@/lib/types";

const FILTERS: { id: "all" | ProjectStatus; label: string }[] = [
  { id: "all", label: "All" }, { id: "draft", label: "Drafts" }, { id: "rendering", label: "Rendering" }, { id: "ready", label: "Ready" },
];

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
}

export default function HomePage() {
  const user = useStore((s) => s.user);
  const projects = useStore((s) => s.projects);
  const [filter, setFilter] = React.useState<(typeof FILTERS)[number]["id"]>("all");
  const [q, setQ] = React.useState("");
  const list = projects.filter((p) => (filter === "all" || p.status === filter) && p.title.toLowerCase().includes(q.toLowerCase()));
  return (
    <>
      <PageHeader
        title={`${greeting()}, ${user?.name.split(" ")[0]}`}
        description="Pick up where you left off, or turn a new episode into clips."
        actions={
          <div className="relative w-64">
            <MagnifyingGlass size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search projects" className="pl-9" aria-label="Search projects" />
          </div>
        }
      />
      <Dropzone />
      <section className="grid gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="mr-1 text-lg font-semibold tracking-tight">Recent projects</h2>
          <div className="flex gap-1.5" role="tablist">
            {FILTERS.map((f) => (
              <button key={f.id} role="tab" aria-selected={filter === f.id} onClick={() => setFilter(f.id)}
                className={cn("h-8 rounded-full border px-3 text-[13px] font-medium transition-colors", filter === f.id ? "border-primary bg-primary text-primary-foreground" : "bg-background hover:bg-accent")}>
                {f.label}
              </button>
            ))}
          </div>
        </div>
        {list.length ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">{list.map((p) => <ProjectCard key={p.id} p={p} />)}</div>
        ) : (
          <EmptyProjects filtered={projects.length > 0} />
        )}
      </section>
    </>
  );
}

