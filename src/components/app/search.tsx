"use client";
import * as React from "react";
import { Bell, MagnifyingGlass, CheckCircle, WarningCircle } from "@/components/icons";
import { Kbd } from "@/components/ui/misc";
import { Dropdown, DropdownContent, DropdownTrigger } from "@/components/ui/dropdown";
import { useStore } from "@/lib/store";
import { cn, timeAgo } from "@/lib/utils";
import Link from "next/link";

/** Figma "Search Input": icon, placeholder, ⌘K hint. ⌘K / Ctrl+K focuses it from anywhere. */
export function SearchInput({ value, onChange, className, placeholder = "Search projects…" }: { value: string; onChange: (v: string) => void; className?: string; placeholder?: string }) {
  const ref = React.useRef<HTMLInputElement>(null);
  const [mac, setMac] = React.useState(true);
  React.useEffect(() => {
    setMac(/Mac|iPhone|iPad/.test(navigator.platform));
    const onKey = (e: KeyboardEvent) => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); ref.current?.focus(); ref.current?.select(); } };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  return (
    <div className={cn("relative", className)}>
      <MagnifyingGlass size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
      <input ref={ref} type="search" value={value} onChange={(e) => onChange(e.target.value)} onKeyDown={(e) => e.key === "Escape" && (onChange(""), ref.current?.blur())} placeholder={placeholder} aria-label="Search projects"
        className="h-10 w-full rounded-md border border-input bg-background pl-9 pr-14 text-sm shadow-xs outline-none transition-shadow placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/25 [&::-webkit-search-cancel-button]:hidden" />
      <Kbd className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2">{mac ? "⌘K" : "Ctrl K"}</Kbd>
    </div>
  );
}

/** Bell with recent export / failure events from this device. */
export function NotificationsButton() {
  const projects = useStore((s) => s.projects);
  const events = projects
    .flatMap((p) => [
      ...p.exports.map((e) => ({ id: e.id, at: e.createdAt, ok: true, text: `${p.title} · ${e.ratio} exported`, href: `/clip/ready?id=${p.id}` })),
      ...(p.status === "failed" ? [{ id: p.id + "f", at: p.updatedAt, ok: false, text: `${p.title} · render failed`, href: `/editor?id=${p.id}` }] : []),
    ])
    .sort((a, b) => b.at - a.at)
    .slice(0, 6);
  return (
    <Dropdown>
      <DropdownTrigger aria-label="Notifications" className="relative grid size-10 shrink-0 place-items-center rounded-md border border-input bg-background shadow-xs transition-colors hover:bg-accent">
        <Bell size={16} />
        {events.length > 0 && <span className="absolute right-2 top-2 size-1.5 rounded-full bg-brand" />}
      </DropdownTrigger>
      <DropdownContent className="w-80 p-0">
        <p className="border-b px-4 py-3 text-sm font-semibold">Notifications</p>
        {events.length ? (
          <div className="grid p-1">
            {events.map((e) => (
              <Link key={e.id} href={e.href} className="flex items-start gap-3 rounded-md px-3 py-2.5 text-sm hover:bg-accent">
                {e.ok ? <CheckCircle size={16} weight="fill" className="mt-0.5 shrink-0 text-success" /> : <WarningCircle size={16} weight="fill" className="mt-0.5 shrink-0 text-destructive" />}
                <span className="grid gap-0.5"><span>{e.text}</span><span className="text-xs text-muted-foreground">{timeAgo(e.at)}</span></span>
              </Link>
            ))}
          </div>
        ) : (
          <p className="px-4 py-6 text-center text-sm text-muted-foreground">You’re all caught up. Finished exports show up here.</p>
        )}
      </DropdownContent>
    </Dropdown>
  );
}
