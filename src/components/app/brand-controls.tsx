"use client";
import * as React from "react";
import Image from "next/image";
import { Button } from "@/components/ui/button";
import { Check, UploadSimple } from "@/components/icons";
import { SWATCHES } from "@/lib/templates";
import { imageFileToDataUrl } from "@/lib/image";
import { cn } from "@/lib/utils";
import type { CaptionStyle } from "@/lib/types";

export function ColorSwatches({ value, onChange, swatches = SWATCHES.slice(0, 6) }: { value: string; onChange: (c: string) => void; swatches?: string[] }) {
  const [hex, setHex] = React.useState(value.replace("#", "").toUpperCase());
  React.useEffect(() => setHex(value.replace("#", "").toUpperCase()), [value]);
  return (
    <div className="flex flex-wrap items-center gap-2.5">
      {swatches.map((c) => {
        const on = c.toLowerCase() === value.toLowerCase();
        return (
          <button key={c} onClick={() => onChange(c)} aria-label={`Colour ${c}`} aria-pressed={on}
            className={cn("relative grid size-8 place-items-center rounded-full ring-offset-2 ring-offset-background transition-shadow", on ? "ring-2 ring-foreground" : "ring-1 ring-border hover:ring-ring")}>
            <span className="size-full rounded-full" style={{ background: c }} />
          </button>
        );
      })}
      <label className="flex h-8 items-center gap-1 rounded-md border border-input bg-background px-2.5 font-mono text-xs shadow-xs focus-within:ring-[3px] focus-within:ring-ring/25">
        <span className="text-muted-foreground">#</span>
        <input aria-label="Hex colour" value={hex} maxLength={6} className="w-14 bg-transparent uppercase outline-none"
          onChange={(e) => { const v = e.target.value.replace(/[^0-9a-f]/gi, ""); setHex(v); if (v.length === 6) onChange("#" + v.toLowerCase()); }} />
      </label>
    </div>
  );
}

export function ArtworkPicker({ value, onChange, name = "show-artwork" }: { value?: string; onChange: (v?: string) => void; name?: string }) {
  const ref = React.useRef<HTMLInputElement>(null);
  const [err, setErr] = React.useState<string | null>(null);
  return (
    <div className="flex items-center gap-3.5 rounded-lg border p-3">
      {value ? <Image src={value} alt="Show artwork" width={56} height={56} unoptimized className="size-14 rounded-md object-cover" />
        : <span className="size-14 rounded-md bg-gradient-to-br from-brand to-[#ffd2bf]" aria-hidden />}
      <div className="grid min-w-0 flex-1 gap-0.5">
        <span className="truncate text-sm font-medium">{value ? `${name}.jpg` : "No artwork yet"}</span>
        <span className="text-xs text-muted-foreground">{err ?? "Square, 1400 px or larger looks sharpest."}</span>
      </div>
      <input ref={ref} type="file" accept="image/*" className="hidden" onChange={async (e) => {
        const f = e.target.files?.[0]; e.target.value = "";
        if (!f) return;
        try { setErr(null); onChange(await imageFileToDataUrl(f, 640)); } catch (x) { setErr((x as Error).message); }
      }} />
      {value && <Button variant="ghost" size="sm" onClick={() => onChange(undefined)}>Remove</Button>}
      <Button variant="outline" size="sm" onClick={() => ref.current?.click()}><UploadSimple />{value ? "Replace" : "Upload"}</Button>
    </div>
  );
}

export function CaptionStylePicker({ value, onChange }: { value: CaptionStyle; onChange: (v: CaptionStyle) => void }) {
  const opts: { id: CaptionStyle; label: string; demo: React.ReactNode }[] = [
    { id: "karaoke", label: "Karaoke", demo: <><span>listen</span> <span className="text-brand">first</span></> },
    { id: "block", label: "Block", demo: <span className="rounded-sm bg-white px-1 text-neutral-900">listen first</span> },
    { id: "minimal", label: "Minimal", demo: <span className="font-normal">listen first</span> },
  ];
  return (
    <div className="grid grid-cols-3 gap-2.5" role="radiogroup">
      {opts.map((o) => (
        <button key={o.id} role="radio" aria-checked={value === o.id} onClick={() => onChange(o.id)}
          className={cn("grid gap-2.5 rounded-lg border p-3 text-sm font-medium transition-colors", value === o.id ? "border-ring bg-accent ring-1 ring-ring" : "hover:bg-accent/60")}>
          <span className="rounded-md bg-neutral-900 py-2.5 text-center text-[13px] font-semibold text-white">{o.demo}</span>
          <span className="flex items-center justify-center gap-1.5">{value === o.id && <Check size={14} weight="bold" />}{o.label}</span>
        </button>
      ))}
    </div>
  );
}
