"use client";
import * as React from "react";
import Link from "next/link";
import type { Project, WaveStyle, Position, Ratio, TemplateId, CaptionSegment } from "@/lib/types";
import { TEMPLATES, SWATCHES } from "@/lib/templates";
import { MAX_CLIP } from "@/lib/project";
import { timeTranscript } from "@/lib/captions";
import { imageFileToDataUrl } from "@/lib/image";
import { formatTime, clamp, cn, uid } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input, Label, Textarea } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Slider } from "@/components/ui/slider";
import { Segmented } from "@/components/ui/misc";
import { ColorSwatches, CaptionStylePicker } from "@/components/app/brand-controls";
import { PLATFORMS, PlatformTile } from "@/components/brand/platform-icons";
import { Plus, Trash, UploadSimple, ArrowsClockwise, Check, ArrowRight } from "@/components/icons";
import { useStore } from "@/lib/store";

type Upd = (fn: (p: Project) => Partial<Project>, commit?: boolean) => void;
export interface PanelProps { project: Project; update: Upd; t: number; seek: (t: number) => void }

function Section({ title, children, aside }: { title: string; children: React.ReactNode; aside?: React.ReactNode }) {
  return (
    <section className="grid gap-3">
      <div className="flex items-center justify-between"><h3 className="text-[11px] font-medium uppercase tracking-[0.08em] text-muted-foreground">{title}</h3>{aside}</div>
      {children}
    </section>
  );
}

function SliderRow({ label, value, unit, min, max, step = 1, onChange, onCommit }: { label: string; value: number; unit: string; min: number; max: number; step?: number; onChange: (v: number) => void; onCommit: () => void }) {
  return (
    <div className="grid gap-2">
      <div className="flex justify-between text-sm"><span>{label}</span><span className="font-mono text-xs text-muted-foreground">{value}{unit}</span></div>
      <Slider value={[value]} min={min} max={max} step={step} onValueChange={([v]) => onChange(v)} onValueCommit={onCommit} aria-label={label} />
    </div>
  );
}

const posOpts: { value: Position; label: string }[] = [{ value: "top", label: "Top" }, { value: "middle", label: "Middle" }, { value: "bottom", label: "Bottom" }];

function TimeInput({ value, onChange, label, max }: { value: number; onChange: (v: number) => void; label: string; max: number }) {
  const [s, setS] = React.useState(formatTime(value, true));
  React.useEffect(() => setS(formatTime(value, true)), [value]);
  const parse = (x: string) => { const m = x.match(/^(\d+):(\d{1,2})(?:\.(\d))?$/); if (!m) return null; return +m[1] * 60 + +m[2] + (m[3] ? +m[3] / 10 : 0); };
  return (
    <div className="grid gap-1.5">
      <Label className="text-xs text-muted-foreground">{label}</Label>
      <Input value={s} className="font-mono" onChange={(e) => setS(e.target.value)} onBlur={() => { const v = parse(s); if (v === null) setS(formatTime(value, true)); else onChange(clamp(v, 0, max)); }} onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()} />
    </div>
  );
}

export function TrimPanel({ project: p, update, t }: PanelProps) {
  const len = p.trim.end - p.trim.start;
  const setTrim = (start: number, end: number) => {
    start = clamp(start, 0, p.duration - 1); end = clamp(end, start + 1, Math.min(p.duration, start + MAX_CLIP));
    update((x) => ({ trim: { start, end }, captions: { ...x.captions, segments: rescale(x.captions.segments, x.trim.end - x.trim.start, end - start) } }));
  };
  return (
    <>
      <Section title="Clip range">
        <div className="grid grid-cols-2 gap-3">
          <TimeInput label="Start" value={p.trim.start} max={p.duration} onChange={(v) => setTrim(v, Math.max(v + 1, p.trim.end))} />
          <TimeInput label="End" value={p.trim.end} max={p.duration} onChange={(v) => setTrim(p.trim.start, v)} />
        </div>
        <div className="flex items-center justify-between rounded-lg bg-muted px-3 py-2.5 text-sm"><span className="text-muted-foreground">Clip length</span><span className="font-mono">{formatTime(len, true)}</span></div>
        <div className="grid grid-cols-2 gap-2">
          <Button variant="outline" size="sm" onClick={() => setTrim(p.trim.start + t, p.trim.end)}>Start at playhead</Button>
          <Button variant="outline" size="sm" onClick={() => setTrim(p.trim.start, p.trim.start + Math.max(1, t))}>End at playhead</Button>
        </div>
      </Section>
      <Section title="Quick lengths">
        <div className="grid grid-cols-4 gap-2">
          {[15, 30, 60, 90].map((s) => (
            <button key={s} disabled={p.duration < s} onClick={() => setTrim(p.trim.start, p.trim.start + s)}
              className={cn("rounded-md border py-2 font-mono text-xs transition-colors hover:bg-accent disabled:opacity-40", Math.round(len) === s && "border-ring bg-accent")}>{s}s</button>
          ))}
        </div>
        <p className="text-xs text-muted-foreground">TikTok and Reels favour 15–30 s. Shorts allow up to 60 s.</p>
      </Section>
      <Section title="Shortcuts">
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-[13px]">
          {[["Space", "Play / pause"], ["← →", "Nudge playhead 1 s"], ["I / O", "Set start / end at playhead"], ["⌘Z", "Undo"]].map(([k, v]) => (
            <React.Fragment key={k}><dt><kbd className="rounded border bg-muted px-1.5 py-0.5 font-mono text-[11px]">{k}</kbd></dt><dd className="text-muted-foreground">{v}</dd></React.Fragment>
          ))}
        </dl>
      </Section>
    </>
  );
}

function rescale(segs: CaptionSegment[], from: number, to: number) {
  if (!from || Math.abs(from - to) < 0.01) return segs;
  const k = to / from;
  return segs.map((s) => ({ ...s, start: +(s.start * k).toFixed(2), end: +(s.end * k).toFixed(2) }));
}

function StylePreview({ style }: { style: WaveStyle }) {
  const h = [5, 9, 14, 8, 18, 11, 6, 15, 20, 12, 7, 13, 17, 9, 5, 11, 16, 8];
  if (style === "line") return <svg viewBox="0 0 90 30" className="h-7 w-full"><path d="M2 15 Q 8 4 14 15 T 26 15 T 38 15 Q 44 2 50 15 T 62 15 T 74 15 T 88 15" fill="none" stroke="var(--brand)" strokeWidth="2" strokeLinecap="round" /></svg>;
  return (
    <div className={cn("flex h-7 w-full justify-center gap-[3px]", style === "bars" ? "items-end" : "items-center")}>
      {h.map((v, i) => style === "dots"
        ? <span key={i} className="flex flex-col gap-[2px]">{Array.from({ length: Math.max(1, Math.round(v / 6)) }).map((_, j) => <span key={j} className="size-[3px] rounded-full bg-brand" />)}</span>
        : <span key={i} className="w-[3px] rounded-full bg-brand" style={{ height: style === "bars" ? v + 4 : v * 1.2 }} />)}
    </div>
  );
}

export function WaveformPanel({ project: p, update }: PanelProps) {
  const w = p.waveform;
  const set = (x: Partial<Project["waveform"]>, commit = true) => update((pp) => ({ waveform: { ...pp.waveform, ...x } }), commit);
  return (
    <>
      <Section title="Style">
        <div className="grid grid-cols-2 gap-2.5">
          {(["bars", "mirror", "line", "dots"] as WaveStyle[]).map((s) => (
            <button key={s} onClick={() => set({ style: s })} aria-pressed={w.style === s}
              className={cn("grid gap-2 rounded-lg border px-3 pb-2 pt-3 text-[13px] font-medium capitalize transition-colors", w.style === s ? "border-ring bg-accent ring-1 ring-ring" : "hover:bg-accent/50")}>
              <StylePreview style={s} />{s}
            </button>
          ))}
        </div>
      </Section>
      <Section title="Colour">
        <ColorSwatches value={w.color} onChange={(color) => set({ color, matchAccent: false })} swatches={SWATCHES.slice(0, 5)} />
        <label className="flex items-center justify-between text-sm">Match template accent<Switch checked={w.matchAccent} onCheckedChange={(matchAccent) => set({ matchAccent })} /></label>
      </Section>
      <Section title="Position"><Segmented value={w.position} onChange={(position) => set({ position })} options={posOpts} className="w-full" /></Section>
      <Section title="Shape">
        <SliderRow label="Bar width" value={w.barWidth} unit=" px" min={2} max={10} onChange={(barWidth) => set({ barWidth }, false)} onCommit={() => set({}, true)} />
        <SliderRow label="Gap" value={w.gap} unit=" px" min={1} max={8} onChange={(gap) => set({ gap }, false)} onCommit={() => set({}, true)} />
        <SliderRow label="Sensitivity" value={w.sensitivity} unit="%" min={0} max={100} onChange={(sensitivity) => set({ sensitivity }, false)} onCommit={() => set({}, true)} />
      </Section>
    </>
  );
}

export function CaptionsPanel({ project: p, update, t, seek }: PanelProps) {
  const c = p.captions;
  const len = p.trim.end - p.trim.start;
  const set = (x: Partial<Project["captions"]>, commit = true) => update((pp) => ({ captions: { ...pp.captions, ...x } }), commit);
  const setSeg = (id: string, x: Partial<CaptionSegment>) => set({ segments: c.segments.map((s) => (s.id === id ? { ...s, ...x } : s)) });
  return (
    <>
      <label className="flex items-center justify-between rounded-lg border px-3 py-2.5 text-sm font-medium">Show captions<Switch checked={c.enabled} onCheckedChange={(enabled) => set({ enabled })} /></label>
      <Section title="Style"><CaptionStylePicker value={c.style} onChange={(style) => set({ style })} /></Section>
      <Section title="Layout">
        <Segmented value={c.position} onChange={(position) => set({ position })} options={posOpts} className="w-full" />
        <SliderRow label="Text size" value={c.size} unit="%" min={60} max={140} step={5} onChange={(size) => set({ size }, false)} onCommit={() => set({}, true)} />
      </Section>
      <Section title="Transcript" aside={<Button variant="ghost" size="sm" className="-mr-2 h-7" onClick={() => set({ segments: timeTranscript(c.transcript, len) })}><ArrowsClockwise />Re-time</Button>}>
        <Textarea value={c.transcript} rows={4} onChange={(e) => set({ transcript: e.target.value }, false)} onBlur={() => set({ segments: timeTranscript(c.transcript, len) })} placeholder="Paste what’s said in this clip…" />
        <p className="text-xs text-muted-foreground">We spread the words across your clip. Fine-tune each line below — click a time to jump there.</p>
      </Section>
      <Section title={`Lines · ${c.segments.length}`} aside={<Button variant="ghost" size="sm" className="-mr-2 h-7" onClick={() => { const last = c.segments[c.segments.length - 1]; const s = last ? last.end : 0; if (s < len) set({ segments: [...c.segments, { id: uid("c_"), start: s, end: Math.min(len, s + 2.5), text: "New line" }] }); }}><Plus />Add</Button>}>
        <div className="grid gap-2">
          {c.segments.map((s) => {
            const on = t >= s.start && t < s.end;
            return (
              <div key={s.id} className={cn("grid gap-1.5 rounded-lg border p-2.5 transition-colors", on && "border-ring bg-accent/60")}>
                <div className="flex items-center gap-1.5 font-mono text-[11px] text-muted-foreground">
                  <button className="rounded px-1 hover:bg-background hover:text-foreground" onClick={() => seek(s.start + 0.01)}>{formatTime(s.start, true)}</button>→
                  <input type="number" step={0.1} min={s.start + 0.2} max={len} value={s.end} aria-label="Line end (seconds)" onChange={(e) => setSeg(s.id, { end: clamp(+e.target.value, s.start + 0.2, len) })} className="w-14 rounded bg-transparent px-1 hover:bg-background focus:bg-background focus:outline-none" />s
                  <span className="flex-1" />
                  <button aria-label="Delete line" className="rounded p-1 hover:bg-background hover:text-destructive" onClick={() => set({ segments: c.segments.filter((x) => x.id !== s.id) })}><Trash size={13} /></button>
                </div>
                <input value={s.text} onChange={(e) => setSeg(s.id, { text: e.target.value })} aria-label="Caption text" className="w-full bg-transparent text-sm outline-none" />
              </div>
            );
          })}
        </div>
      </Section>
    </>
  );
}

export function BackgroundPanel({ project: p, update }: PanelProps) {
  const b = p.background;
  const ref = React.useRef<HTMLInputElement>(null);
  const [err, setErr] = React.useState<string | null>(null);
  const set = (x: Partial<Project["background"]>, commit = true) => update((pp) => ({ background: { ...pp.background, ...x } }), commit);
  return (
    <>
      <Section title="Template">
        <div className="grid grid-cols-2 gap-2.5">
          {(Object.keys(TEMPLATES) as TemplateId[]).map((id) => {
            const tp = TEMPLATES[id];
            const on = p.template === id && b.type === "template";
            return (
              <button key={id} onClick={() => update(() => ({ template: id, background: { ...b, type: "template" } }))} aria-pressed={on}
                className={cn("grid gap-2 rounded-lg border p-2 text-left text-[13px] font-medium transition-colors", on ? "border-ring ring-1 ring-ring" : "hover:bg-accent/50")}>
                <span className="flex h-14 items-center justify-center gap-[3px] rounded-md" style={{ background: tp.bg }}>
                  {[6, 12, 18, 10, 22, 14, 8, 16].map((v, i) => <span key={i} className="w-[3px] rounded-full" style={{ height: v, background: i < 4 ? tp.accent : tp.unplayed }} />)}
                </span>
                <span className="flex items-center gap-1.5 px-0.5">{on && <Check size={12} weight="bold" />}{tp.name}</span>
              </button>
            );
          })}
        </div>
      </Section>
      <Section title="Custom background">
        <Segmented value={b.type === "template" ? "solid" : b.type} onChange={(type) => set({ type })} options={[{ value: "solid", label: "Solid" }, { value: "gradient", label: "Gradient" }, { value: "image", label: "Image" }]} className="w-full" />
        {(b.type === "solid" || b.type === "gradient") && (
          <div className="grid gap-3">
            <ColorSwatches value={b.color} onChange={(color) => set({ color })} swatches={["#111111", "#ffffff", "#f1ece4", "#17112e", "#1f4a33", "#ff4f1a"]} />
            {b.type === "gradient" && <><Label className="text-xs text-muted-foreground">Fade to</Label><ColorSwatches value={b.color2} onChange={(color2) => set({ color2 })} swatches={["#ff4f1a", "#8b5cf6", "#2563eb", "#c6f432", "#f43f5e", "#0a0a0a"]} /></>}
          </div>
        )}
        {b.type === "image" && (
          <div className="grid gap-3">
            <input ref={ref} type="file" accept="image/*" className="hidden" onChange={async (e) => { const f = e.target.files?.[0]; e.target.value = ""; if (!f) return; try { setErr(null); set({ image: await imageFileToDataUrl(f, 1600) }); } catch (x) { setErr((x as Error).message); } }} />
            <Button variant="outline" onClick={() => ref.current?.click()}><UploadSimple />{b.image ? "Replace image" : "Upload image"}</Button>
            {err && <p className="text-xs text-destructive">{err}</p>}
            {b.image && <SliderRow label="Blur" value={b.blur} unit=" px" min={0} max={40} onChange={(blur) => set({ blur }, false)} onCommit={() => set({}, true)} />}
            <p className="text-xs text-muted-foreground">We darken photos slightly so captions stay readable.</p>
          </div>
        )}
        {b.type === "template" && <p className="text-xs text-muted-foreground">Pick a colour, gradient or photo to replace the template background.</p>}
      </Section>
    </>
  );
}

const RATIOS: { value: Ratio; title: string; hint: string; ids: string[] }[] = [
  { value: "9:16", title: "Vertical 9:16", hint: "TikTok, Reels, Shorts, Spotify", ids: ["tiktok", "instagram", "youtube", "spotify"] },
  { value: "1:1", title: "Square 1:1", hint: "Feeds, LinkedIn", ids: ["linkedin", "instagram"] },
  { value: "16:9", title: "Landscape 16:9", hint: "YouTube, X, websites", ids: ["x"] },
];

export function FormatPanel({ project: p, update }: PanelProps) {
  return (
    <>
      <Section title="Aspect ratio">
        <div className="grid gap-2.5">
          {RATIOS.map((r) => (
            <button key={r.value} onClick={() => update(() => ({ ratio: r.value }))} aria-pressed={p.ratio === r.value}
              className={cn("flex items-center gap-3 rounded-lg border p-3 text-left transition-colors", p.ratio === r.value ? "border-ring bg-accent ring-1 ring-ring" : "hover:bg-accent/50")}>
              <span className="grid size-10 place-items-center rounded-md bg-muted"><span className="rounded-[3px] border-2 border-foreground" style={{ width: r.value === "16:9" ? 26 : r.value === "1:1" ? 18 : 13, height: r.value === "9:16" ? 24 : r.value === "1:1" ? 18 : 15 }} /></span>
              <span className="grid flex-1 gap-0.5"><span className="text-sm font-medium">{r.title}</span><span className="text-xs text-muted-foreground">{r.hint}</span></span>
              <span className="flex -space-x-1.5">{PLATFORMS.filter((x) => r.ids.includes(x.id)).slice(0, 3).map((x) => <PlatformTile key={x.id} Icon={x.Icon} size={22} className="ring-2 ring-background" />)}</span>
            </button>
          ))}
        </div>
      </Section>
      <Section title="Text">
        <div className="grid gap-1.5"><Label htmlFor="ep" className="text-xs text-muted-foreground">Episode line</Label><Input id="ep" value={p.episode} onChange={(e) => update(() => ({ episode: e.target.value }), false)} onBlur={() => update(() => ({}), true)} /></div>
        <label className="flex items-center justify-between text-sm">Progress bar<Switch checked={p.brand.showProgress} onCheckedChange={(showProgress) => update((x) => ({ brand: { ...x.brand, showProgress } }))} /></label>
      </Section>
    </>
  );
}

export function BrandPanel({ project: p, update }: PanelProps) {
  const brand = useStore((s) => s.brand);
  const set = (x: Partial<Project["brand"]>) => update((pp) => ({ brand: { ...pp.brand, ...x } }));
  return (
    <>
      <Section title="On this clip">
        <label className="flex items-center justify-between text-sm">Show artwork<Switch checked={p.brand.showArtwork} onCheckedChange={(showArtwork) => set({ showArtwork })} /></label>
        <label className="flex items-center justify-between text-sm">Show handle<Switch checked={p.brand.showHandle} onCheckedChange={(showHandle) => set({ showHandle })} /></label>
        <Button variant="outline" size="sm" onClick={() => update((x) => ({ waveform: { ...x.waveform, color: brand.color, matchAccent: false }, captions: { ...x.captions, style: brand.captionStyle } }))}>Re-apply brand kit</Button>
      </Section>
      <Section title="Brand kit">
        <div className="grid gap-2 rounded-lg border p-3 text-sm">
          <div className="flex justify-between"><span className="text-muted-foreground">Show</span><span className="font-medium">{brand.showName || "—"}</span></div>
          <div className="flex justify-between"><span className="text-muted-foreground">Handle</span><span className="font-medium">{brand.handle || "—"}</span></div>
          <div className="flex items-center justify-between"><span className="text-muted-foreground">Colour</span><span className="flex items-center gap-2 font-mono text-xs"><span className="size-4 rounded-full border" style={{ background: brand.color }} />{brand.color.toUpperCase()}</span></div>
          <div className="flex justify-between"><span className="text-muted-foreground">Font</span><span className="font-medium">{brand.font}</span></div>
        </div>
        <Button asChild variant="ghost" size="sm" className="justify-start px-0 hover:bg-transparent"><Link href="/brand">Edit brand kit<ArrowRight /></Link></Button>
      </Section>
    </>
  );
}
