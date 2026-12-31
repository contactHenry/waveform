"use client";
import * as React from "react";
import Link from "next/link";
import Image from "next/image";
import { useStore } from "@/lib/store";
import { PageHeader } from "@/components/app/sidebar";
import { Dropzone } from "@/components/app/dropzone";
import { ProjectCard, ProjectRow, EmptyProjects } from "@/components/app/project-card";
import { useNewClip } from "@/components/app/new-clip";
import { SearchInput, NotificationsButton } from "@/components/app/search";
import { AudiogramCanvas } from "@/components/app/audiogram";
import { FilterChip } from "@/components/ui/misc";
import { Dropdown, DropdownContent, DropdownItem, DropdownTrigger } from "@/components/ui/dropdown";
import { CaretDown, CaretRight, UploadSimple, Scissors, Sparkle, DownloadSimple, Check, type Icon } from "@/components/icons";
import { baseProject } from "@/lib/project";
import { TEMPLATES } from "@/lib/templates";
import type { Project, ProjectStatus, TemplateId } from "@/lib/types";

const FILTERS: { id: "all" | ProjectStatus; label: string }[] = [
  { id: "all", label: "All" }, { id: "draft", label: "Drafts" }, { id: "rendering", label: "Rendering" }, { id: "ready", label: "Ready" },
];
const SORTS = { edited: "Last edited", created: "Date created", name: "Name", length: "Clip length" } as const;
type Sort = keyof typeof SORTS;
const sorters: Record<Sort, (a: Project, b: Project) => number> = {
  edited: (a, b) => b.updatedAt - a.updatedAt,
  created: (a, b) => b.createdAt - a.createdAt,
  name: (a, b) => a.title.localeCompare(b.title),
  length: (a, b) => (b.trim.end - b.trim.start) - (a.trim.end - a.trim.start),
};

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
}

export default function HomePage() {
  const user = useStore((s) => s.user);
  const projects = useStore((s) => s.projects);
  const [filter, setFilter] = React.useState<(typeof FILTERS)[number]["id"]>("all");
  const [sort, setSort] = React.useState<Sort>("edited");
  const [q, setQ] = React.useState("");
  const first = user?.name.split(" ")[0] ?? "there";
  const list = projects
    .filter((p) => (filter === "all" || p.status === filter || (filter === "rendering" && p.status === "processing")) && p.title.toLowerCase().includes(q.toLowerCase()))
    .sort(sorters[sort]);
  const header = (title: string, description: string) => (
    <PageHeader
      title={title}
      description={description}
      actions={<><SearchInput value={q} onChange={setQ} className="hidden w-[280px] sm:block" /><NotificationsButton /></>}
      mobileAvatar={user?.avatar}
    />
  );

  if (!projects.length) return <FirstRun header={header("Welcome to WaveForm", "Let’s make your first audiogram. It takes about two minutes.")} />;

  return (
    <>
      {header(`${greeting()}, ${first}`, "Pick up where you left off, or turn a new episode into clips.")}
      <div className="hidden md:block"><Dropzone /></div>
      <MobileNewClip />
      <section className="grid gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="mr-1 hidden text-lg font-semibold tracking-[-0.01em] md:block">Recent projects</h2>
          <div className="flex gap-1.5" role="tablist" aria-label="Filter projects">
            {FILTERS.map((f) => <FilterChip key={f.id} role="tab" aria-selected={filter === f.id} aria-pressed={undefined} selected={filter === f.id} onClick={() => setFilter(f.id)}>{f.label}</FilterChip>)}
          </div>
          <div className="flex-1" />
          <Dropdown>
            <DropdownTrigger className="hidden items-center gap-1.5 rounded-md px-2 py-1.5 text-sm text-muted-foreground transition-colors hover:bg-accent hover:text-foreground md:flex">
              {SORTS[sort]}<CaretDown size={14} />
            </DropdownTrigger>
            <DropdownContent className="w-44">
              {(Object.keys(SORTS) as Sort[]).map((k) => (
                <DropdownItem key={k} onSelect={() => setSort(k)}><span className="flex-1">{SORTS[k]}</span>{sort === k && <Check size={14} />}</DropdownItem>
              ))}
            </DropdownContent>
          </Dropdown>
        </div>
        {list.length ? (
          <>
            <div className="hidden grid-cols-2 gap-4 md:grid lg:grid-cols-4">{list.map((p) => <ProjectCard key={p.id} p={p} />)}</div>
            <div className="grid gap-2.5 md:hidden">{list.map((p) => <ProjectRow key={p.id} p={p} />)}</div>
          </>
        ) : (
          <EmptyProjects filtered />
        )}
      </section>
    </>
  );
}

function MobileNewClip() {
  const { open } = useNewClip();
  return (
    <button onClick={() => open()} className="flex items-center gap-3 rounded-xl border-[1.5px] border-dashed border-input p-4 text-left md:hidden">
      <span className="grid size-10 place-items-center rounded-full bg-muted"><UploadSimple size={18} /></span>
      <span className="grid"><span className="text-sm font-medium">New clip from audio</span><span className="text-xs text-muted-foreground">Files app, voice memo or link</span></span>
    </button>
  );
}

const STEPS: { n: string; title: string; body: string; icon: Icon }[] = [
  { n: "01", title: "Upload audio", body: "Drop a file or paste a podcast RSS / link.", icon: UploadSimple },
  { n: "02", title: "Pick the moment", body: "Trim by hand or start from a suggested highlight.", icon: Scissors },
  { n: "03", title: "Style it", body: "Template, waveform, captions & brand.", icon: Sparkle },
  { n: "04", title: "Export everywhere", body: "MP4 in 9:16, 1:1 and 16:9 at once.", icon: DownloadSimple },
];

function FirstRun({ header }: { header: React.ReactNode }) {
  const { fromSample, busy } = useNewClip();
  const brand = useStore((s) => s.brand);
  const [pending, setPending] = React.useState<TemplateId | null>(null);
  return (
    <>
      {header}
      <Dropzone hero />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {STEPS.map(({ n, title, body, icon: I }) => (
          <div key={n} className="grid content-start gap-2 rounded-xl border bg-card p-5 shadow-xs">
            <div className="flex items-center justify-between"><I size={18} /><span className="font-mono text-[11px] text-muted-foreground">{n}</span></div>
            <p className="mt-2 text-lg font-semibold tracking-[-0.01em]">{title}</p>
            <p className="text-xs leading-relaxed text-muted-foreground">{body}</p>
          </div>
        ))}
      </div>
      <section className="grid gap-4">
        <div className="flex items-center justify-between">
          <div className="grid gap-0.5">
            <h2 className="text-lg font-semibold tracking-[-0.01em]">Or start from a template</h2>
            <p className="text-xs text-muted-foreground">Opens the editor with a 96-second sample episode in that style.</p>
          </div>
          <Link href="/templates" className="flex items-center gap-1.5 rounded-md px-2 py-1.5 text-sm font-medium hover:bg-accent"><CaretRight size={14} />See all templates</Link>
        </div>
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {(Object.keys(TEMPLATES) as TemplateId[]).map((id) => {
            const p = baseProject({ template: id, brand });
            p.waveform.matchAccent = true;
            return (
              <button key={id} disabled={!!busy} onClick={() => { setPending(id); fromSample(id); }} className="group grid gap-2 text-left disabled:opacity-70" aria-label={`Start with the ${TEMPLATES[id].name} template`}>
                <span className="relative grid h-[220px] place-items-center rounded-xl border bg-muted/70 transition-colors group-hover:bg-muted">
                  <span className="h-[186px] w-[124px] overflow-hidden rounded-md shadow-md"><AudiogramCanvas project={p} brand={{ ...brand, color: TEMPLATES[id].accent }} t={14} /></span>
                  {pending === id && busy && <span className="absolute inset-0 grid place-items-center rounded-xl bg-background/70 text-sm font-medium">Creating sample…</span>}
                </span>
                <span className="flex items-center justify-between text-sm font-medium">{TEMPLATES[id].name}<span className="font-mono text-[11px] font-normal text-muted-foreground">9:16 · 1:1 · 16:9</span></span>
              </button>
            );
          })}
        </div>
      </section>
      <Image src="/avatar-ada.jpg" alt="" width={1} height={1} className="hidden" />
    </>
  );
}
