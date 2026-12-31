"use client";
import * as React from "react";
import Link from "next/link";
import type { Project, WaveStyle, Position, Ratio, TemplateId, CaptionSegment, Moment } from "@/lib/types";
import { TEMPLATES, SWATCHES } from "@/lib/templates";
import { MAX_CLIP } from "@/lib/project";
import { timeTranscript } from "@/lib/captions";
import { findMoments } from "@/lib/moments";
import { imageFileToDataUrl } from "@/lib/image";
import { FADE_IN, FADE_OUT } from "@/lib/export";
import { formatTime, clamp, cn, uid } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input, Label, Textarea, NativeSelect } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Slider } from "@/components/ui/slider";
import { Badge, ChipGroup, Eyebrow, SwitchRow } from "@/components/ui/misc";
import { ColorSwatches, ArtworkPicker } from "@/components/app/brand-controls";
import { Plus, Trash, UploadSimple, ArrowsClockwise, Check, ArrowRight, Sparkle, MagnifyingGlass, Info, X } from "@/components/icons";
import { useStore } from "@/lib/store";

type Upd = (fn: (p: Project) => Partial<Project>, commit?: boolean) => void;
export interface PanelProps { project: Project; update: Upd; t: number; seek: (t: number) => void; buffer: AudioBuffer | null }

export const PANEL_META: Record<string, { title: string; description: string }> = {
  trim: { title: "Trim", description: `Drag the handles on the timeline or type exact times. Clips run up to ${MAX_CLIP} s.` },
  waveform: { title: "Waveform", description: "How your audio looks on screen." },
  captions: { title: "Captions", description: "Paste what’s said — we time it to your clip." },
  background: { title: "Background", description: "Pick a template, or set your own colour or photo." },
  format: { title: "Format & background", description: "Design once — export every format." },
  brand: { title: "Brand", description: "Your show’s look, applied to every clip." },
};

function Section({ title, children, aside }: { title: string; children: React.ReactNode; aside?: React.ReactNode }) {
  return (
    <section className="grid gap-3">
      <div className="flex min-h-5 items-center justify-between gap-2"><Eyebrow>{title}</Eyebrow>{aside}</div>
      {children}
    </section>
  );
}

function SliderRow({ label, value, unit, min, max, step = 1, onChange, onCommit }: { label: string; value: number; unit: string; min: number; max: number; step?: number; onChange: (v: number) => void; onCommit: () => void }) {
  return (
    <div className="grid gap-2.5">
      <div className="flex justify-between text-sm"><span>{label}</span><span className="font-mono text-xs text-muted-foreground">{value}{unit}</span></div>
      <Slider value={[value]} min={min} max={max} step={step} onValueChange={([v]) => onChange(v)} onValueCommit={onCommit} aria-label={label} />
    </div>
  );
}

const posOpts: { value: Position; label: string }[] = [{ value: "top", label: "Top" }, { value: "middle", label: "Middle" }, { value: "bottom", label: "Bottom" }];

function TimeInput({ value, onChange, label, max, readOnly }: { value: number; onChange?: (v: number) => void; label: string; max: number; readOnly?: boolean }) {
  const [s, setS] = React.useState(formatTime(value, true));
  React.useEffect(() => setS(formatTime(value, true)), [value]);
  const parse = (x: string) => { const m = x.trim().match(/^(\d+):(\d{1,2})(?:\.(\d))?$/); if (!m) return null; return +m[1] * 60 + +m[2] + (m[3] ? +m[3] / 10 : 0); };
  return (
    <div className="grid gap-1.5">
      <Label className="text-xs text-muted-foreground">{label}</Label>
      <Input value={s} readOnly={readOnly} aria-label={`Clip ${label.toLowerCase()}`} className={cn("px-2.5 font-mono text-[13px]", readOnly && "bg-muted shadow-none")} onChange={(e) => setS(e.target.value)} onBlur={() => { if (readOnly) return; const v = parse(s); if (v === null) setS(formatTime(value, true)); else onChange?.(clamp(v, 0, max)); }} onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()} />
    </div>
  );
}

function rescale(segs: CaptionSegment[], from: number, to: number) {
  if (!from || Math.abs(from - to) < 0.01) return segs;
  const k = to / from;
  return segs.map((s) => ({ ...s, start: +(s.start * k).toFixed(2), end: +(s.end * k).toFixed(2) }));
}

/** Sets the clip range and keeps caption timing proportional. */
export function trimTo(update: Upd, p: Project, start: number, end: number) {
  start = clamp(start, 0, p.duration - 1); end = clamp(end, start + 1, Math.min(p.duration, start + MAX_CLIP));
  update((x) => ({ trim: { start, end }, captions: { ...x.captions, segments: rescale(x.captions.segments, x.trim.end - x.trim.start, end - start) } }));
}

export function TrimPanel({ project: p, update, buffer }: PanelProps) {
  const len = p.trim.end - p.trim.start;
  const audio = p.audio ?? { fadeIn: true, fadeOut: true };
  const [finding, setFinding] = React.useState(false);
  const setTrim = (s: number, e: number) => trimTo(update, p, s, e);
  const moments = p.moments ?? [];
  const isOn = (m: Moment) => Math.abs(m.start - p.trim.start) < 0.05 && Math.abs(m.end - p.trim.end) < 0.05;
  return (
    <>
      <div className="grid grid-cols-3 gap-2">
        <TimeInput label="Start" value={p.trim.start} max={p.duration} onChange={(v) => setTrim(v, Math.max(v + 1, p.trim.end))} />
        <TimeInput label="End" value={p.trim.end} max={p.duration} onChange={(v) => setTrim(p.trim.start, v)} />
        <TimeInput label="Length" value={len} max={MAX_CLIP} onChange={(v) => setTrim(p.trim.start, p.trim.start + v)} />
      </div>
      <div className="grid gap-3.5">
        <SwitchRow title={`Fade in (${FADE_IN}s)`}><Switch checked={audio.fadeIn} onCheckedChange={(fadeIn) => update(() => ({ audio: { ...audio, fadeIn } }))} aria-label="Fade in" /></SwitchRow>
        <SwitchRow title={`Fade out (${FADE_OUT.toFixed(1)}s)`}><Switch checked={audio.fadeOut} onCheckedChange={(fadeOut) => update(() => ({ audio: { ...audio, fadeOut } }))} aria-label="Fade out" /></SwitchRow>
        <SwitchRow disabled title={<span className="flex items-center gap-2">Remove silences &gt; 1s<Badge variant="muted" className="px-1.5 py-0 font-mono text-[10px] uppercase">Soon</Badge></span>}><Switch checked={false} disabled aria-label="Remove silences" /></SwitchRow>
      </div>
      <Section title="Suggested moments" aside={<span className="flex items-center gap-1 font-mono text-[11px] uppercase tracking-[0.04em] text-muted-foreground"><Sparkle size={12} />From audio</span>}>
        {moments.length ? (
          <div className="grid gap-2">
            {moments.map((m, i) => (
              <button key={i} onClick={() => setTrim(m.start, m.end)} aria-pressed={isOn(m)}
                className={cn("grid gap-1.5 rounded-lg border p-3 text-left transition-colors", isOn(m) ? "border-foreground ring-1 ring-foreground" : "hover:bg-accent/50")}>
                <span className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[13px]">{formatTime(m.start)} – {formatTime(m.end)}</span>
                  <Badge variant={isOn(m) ? "default" : "secondary"}>{m.tag}</Badge>
                </span>
                <span className="text-xs text-muted-foreground">{Math.round(m.end - m.start)}s · {m.note}</span>
              </button>
            ))}
          </div>
        ) : <p className="text-xs text-muted-foreground">We haven’t scored this audio yet.</p>}
        <Button variant="outline" disabled={!buffer || finding} onClick={() => { if (!buffer) return; setFinding(true); setTimeout(() => { update(() => ({ moments: findMoments(buffer, { count: Math.max(6, moments.length + 2) }) })); setFinding(false); }, 30); }}>
          <Sparkle />{finding ? "Scoring…" : moments.length ? "Find more moments" : "Find moments"}
        </Button>
        <p className="flex items-start gap-1.5 text-[11px] leading-4 text-muted-foreground"><Info size={12} className="mt-0.5 shrink-0" />Scored from loudness and pauses — not from what’s said.</p>
      </Section>
    </>
  );
}

function StylePreview({ style }: { style: WaveStyle }) {
  const h = [6, 10, 15, 9, 19, 12, 7, 16, 21, 13, 8, 14, 18, 10, 6, 12, 17, 9, 14, 7];
  if (style === "line") return <svg viewBox="0 0 90 30" className="h-7 w-full"><path d="M2 15 Q 8 4 14 15 T 26 15 T 38 15 Q 44 2 50 15 T 62 15 T 74 15 T 88 15" fill="none" stroke="var(--brand)" strokeWidth="1.5" strokeLinecap="round" /></svg>;
  return (
    <div className={cn("flex h-7 w-full justify-center gap-[2px]", style === "bars" ? "items-end" : "items-center")}>
      {h.map((v, i) => style === "dots"
        ? <span key={i} className="flex flex-col gap-[2px]">{Array.from({ length: Math.max(1, Math.round(v / 6)) }).map((_, j) => <span key={j} className="size-[2.5px] rounded-full bg-brand" />)}</span>
        : <span key={i} className="w-[2px] rounded-full bg-brand" style={{ height: style === "bars" ? v + 4 : v * 1.2 }} />)}
    </div>
  );
}

export function WaveformPanel({ project: p, update }: PanelProps) {
  const w = p.waveform;
  const set = (x: Partial<Project["waveform"]>, commit = true) => update((pp) => ({ waveform: { ...pp.waveform, ...x } }), commit);
  return (
    <>
      <Section title="Style">
        <div className="grid grid-cols-2 gap-2">
          {(["bars", "mirror", "line", "dots"] as WaveStyle[]).map((s) => (
            <button key={s} onClick={() => set({ style: s })} aria-pressed={w.style === s}
              className={cn("grid gap-2 rounded-lg border px-3 pb-2.5 pt-3.5 text-[13px] capitalize transition-colors", w.style === s ? "border-foreground bg-accent font-medium ring-1 ring-foreground" : "bg-muted/50 text-muted-foreground hover:bg-accent")}>
              <StylePreview style={s} />{s}
            </button>
          ))}
        </div>
      </Section>
      <Section title="Color">
        <ColorSwatches value={w.color} onChange={(color) => set({ color, matchAccent: false })} swatches={SWATCHES.slice(0, 5)} />
        <SwitchRow title="Match template accent"><Switch checked={w.matchAccent} onCheckedChange={(matchAccent) => set({ matchAccent })} aria-label="Match template accent" /></SwitchRow>
      </Section>
      <Section title="Position"><ChipGroup label="Waveform position" value={w.position} onChange={(position) => set({ position })} options={posOpts} /></Section>
      <div className="grid gap-5">
        <SliderRow label="Bar width" value={w.barWidth} unit=" px" min={2} max={10} onChange={(barWidth) => set({ barWidth }, false)} onCommit={() => set({}, true)} />
        <SliderRow label="Gap" value={w.gap} unit=" px" min={1} max={8} onChange={(gap) => set({ gap }, false)} onCommit={() => set({}, true)} />
        <SliderRow label="Sensitivity" value={w.sensitivity} unit="%" min={0} max={100} onChange={(sensitivity) => set({ sensitivity }, false)} onCommit={() => set({}, true)} />
      </div>
    </>
  );
}

const CAPTION_STYLES = [
  { id: "karaoke" as const, label: "Karaoke", demo: <span className="text-[13px] font-semibold">Listen</span> },
  { id: "block" as const, label: "Block", demo: <span className="rounded-[3px] bg-primary px-1.5 text-[13px] font-semibold text-primary-foreground">Listen</span> },
  { id: "minimal" as const, label: "Minimal", demo: <span className="text-[13px]">listening</span> },
];

export function CaptionsPanel({ project: p, update, t, seek }: PanelProps) {
  const brand = useStore((s) => s.brand);
  const c = p.captions;
  const len = p.trim.end - p.trim.start;
  const [find, setFind] = React.useState<{ q: string; r: string } | null>(null);
  const set = (x: Partial<Project["captions"]>, commit = true) => update((pp) => ({ captions: { ...pp.captions, ...x } }), commit);
  const setSeg = (id: string, x: Partial<CaptionSegment>) => set({ segments: c.segments.map((s) => (s.id === id ? { ...s, ...x } : s)) });
  const matches = find?.q ? c.segments.reduce((n, s) => n + (s.text.toLowerCase().split(find.q.toLowerCase()).length - 1), 0) : 0;
  const replaceAll = () => {
    if (!find?.q) return;
    const re = new RegExp(find.q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "gi");
    set({ segments: c.segments.map((s) => ({ ...s, text: s.text.replace(re, find.r) })), transcript: c.transcript.replace(re, find.r) });
  };
  return (
    <>
      <Section title="Style">
        <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Caption style">
          {CAPTION_STYLES.map((o) => (
            <button key={o.id} role="radio" aria-checked={c.style === o.id} onClick={() => set({ style: o.id })}
              className={cn("grid h-[68px] place-items-center content-center gap-1.5 rounded-lg border transition-colors", c.style === o.id ? "border-foreground ring-1 ring-foreground" : "bg-muted/50 hover:bg-accent")}>
              {o.demo}<span className="text-[11px] text-muted-foreground">{o.label}</span>
            </button>
          ))}
        </div>
      </Section>
      <div className="grid grid-cols-[1fr_88px] gap-2">
        <div className="grid gap-1.5">
          <Label htmlFor="cap-font" className="text-xs text-muted-foreground">Font</Label>
          <NativeSelect id="cap-font" value={c.font ?? brand.font} onChange={(e) => set({ font: e.target.value as Project["captions"]["font"] })}>
            <option value="DM Sans">DM Sans Bold</option><option value="Georgia">Georgia (serif)</option><option value="DM Mono">DM Mono</option>
          </NativeSelect>
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="cap-size" className="text-xs text-muted-foreground">Size %</Label>
          <Input id="cap-size" type="number" min={60} max={140} step={5} value={c.size} onChange={(e) => set({ size: clamp(+e.target.value || 100, 60, 140) })} className="font-mono" />
        </div>
      </div>
      <Section title="Position"><ChipGroup label="Caption position" value={c.position} onChange={(position) => set({ position })} options={[{ value: "top", label: "Top" }, { value: "middle", label: "Center" }, { value: "bottom", label: "Lower third" }]} /></Section>
      <Section title="Transcript" aside={
        <div className="flex gap-1">
          <Button variant="ghost" size="sm" className="h-7 px-2" onClick={() => setFind(find ? null : { q: "", r: "" })}><MagnifyingGlass />Find & replace</Button>
          <Button variant="ghost" size="sm" className="-mr-2 h-7 px-2" onClick={() => set({ segments: timeTranscript(c.transcript, len) })} aria-label="Re-time lines"><ArrowsClockwise /></Button>
        </div>}>
        {find && (
          <div className="grid gap-2 rounded-lg border p-2.5">
            <div className="grid grid-cols-2 gap-2">
              <Input value={find.q} onChange={(e) => setFind({ ...find, q: e.target.value })} placeholder="Find" aria-label="Find" className="h-8" autoFocus />
              <Input value={find.r} onChange={(e) => setFind({ ...find, r: e.target.value })} placeholder="Replace with" aria-label="Replace with" className="h-8" />
            </div>
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>{find.q ? `${matches} match${matches === 1 ? "" : "es"}` : "Type a word to find"}</span>
              <div className="flex gap-1"><Button size="sm" variant="ghost" className="h-7" onClick={() => setFind(null)}><X />Close</Button><Button size="sm" className="h-7" disabled={!matches} onClick={replaceAll}>Replace all</Button></div>
            </div>
          </div>
        )}
        <Textarea value={c.transcript} rows={3} onChange={(e) => set({ transcript: e.target.value }, false)} onBlur={() => set({ segments: timeTranscript(c.transcript, len) })} placeholder="Paste what’s said in this clip…" aria-label="Transcript" />
        <div className="grid gap-1">
          {c.segments.map((s) => {
            const on = t >= s.start && t < s.end;
            return (
              <div key={s.id} className={cn("group grid grid-cols-[44px_1fr_auto] items-start gap-2 rounded-md px-2 py-2 transition-colors", on ? "bg-muted" : "hover:bg-muted/60")}>
                <button className="pt-0.5 text-left font-mono text-[11px] text-muted-foreground hover:text-foreground" onClick={() => seek(s.start + 0.01)} aria-label={`Jump to ${formatTime(s.start, true)}`}>{formatTime(s.start, true)}</button>
                <input value={s.text} onChange={(e) => setSeg(s.id, { text: e.target.value })} aria-label="Caption text" className="w-full bg-transparent text-[13px] leading-5 outline-none" />
                <button aria-label="Delete line" className="rounded p-0.5 text-muted-foreground opacity-0 hover:text-destructive group-hover:opacity-100 focus:opacity-100" onClick={() => set({ segments: c.segments.filter((x) => x.id !== s.id) })}><Trash size={13} /></button>
              </div>
            );
          })}
          <Button variant="ghost" size="sm" className="justify-start text-muted-foreground" onClick={() => { const last = c.segments[c.segments.length - 1]; const s = last ? last.end : 0; if (s < len) set({ segments: [...c.segments, { id: uid("c_"), start: s, end: Math.min(len, s + 2.5), text: "New line" }] }); }}><Plus />Add line</Button>
        </div>
        <p className="flex items-start gap-2 rounded-lg bg-warning-muted px-3 py-2.5 text-xs text-foreground"><Info size={14} className="mt-px shrink-0 text-warning" />Lines are spread by length. Click a time to hear it, then nudge lines with Split on the timeline.</p>
      </Section>
    </>
  );
}

function BackgroundControls({ project: p, update }: Pick<PanelProps, "project" | "update">) {
  const b = p.background;
  const ref = React.useRef<HTMLInputElement>(null);
  const [err, setErr] = React.useState<string | null>(null);
  const set = (x: Partial<Project["background"]>, commit = true) => update((pp) => ({ background: { ...pp.background, ...x } }), commit);
  const kind = b.type === "template" ? "template" : b.type;
  return (
    <>
      <ChipGroup label="Background type" value={kind} onChange={(type) => set({ type })}
        options={[{ value: "template", label: "Template" }, { value: "solid", label: "Color" }, { value: "gradient", label: "Gradient" }, { value: "image", label: "Image" }]} />
      {(b.type === "solid" || b.type === "gradient") && (
        <div className="grid gap-3">
          <ColorSwatches value={b.color} onChange={(color) => set({ color })} swatches={["#f1ede4", "#111111", "#dfe8df", "#17112e", "#ff4f1a"]} />
          {b.type === "gradient" && <><Label className="text-xs text-muted-foreground">Fade to</Label><ColorSwatches value={b.color2} onChange={(color2) => set({ color2 })} swatches={["#ff4f1a", "#8b5cf6", "#2563eb", "#c6f432", "#0a0a0a"]} /></>}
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
      {b.type === "template" && <p className="text-xs text-muted-foreground">Using the {TEMPLATES[p.template].name} template colours.</p>}
    </>
  );
}

export function BackgroundPanel({ project: p, update }: PanelProps) {
  return (
    <>
      <Section title="Template">
        <div className="grid grid-cols-2 gap-2">
          {(Object.keys(TEMPLATES) as TemplateId[]).map((id) => {
            const tp = TEMPLATES[id];
            const on = p.template === id && p.background.type === "template";
            return (
              <button key={id} onClick={() => update(() => ({ template: id, background: { ...p.background, type: "template" } }))} aria-pressed={on}
                className={cn("grid gap-2 rounded-lg border p-2 text-left text-[13px] font-medium transition-colors", on ? "border-foreground ring-1 ring-foreground" : "hover:bg-accent/50")}>
                <span className="flex h-14 items-center justify-center gap-[3px] rounded-md" style={{ background: tp.bg }}>
                  {[6, 12, 18, 10, 22, 14, 8, 16].map((v, i) => <span key={i} className="w-[3px] rounded-full" style={{ height: v, background: i < 4 ? tp.accent : tp.unplayed }} />)}
                </span>
                <span className="flex items-center gap-1.5 px-0.5">{on && <Check size={12} weight="bold" />}{tp.name}</span>
              </button>
            );
          })}
        </div>
      </Section>
      <Section title="Background"><BackgroundControls project={p} update={update} /></Section>
    </>
  );
}

const RATIOS: { value: Ratio; hint: string; w: number; h: number }[] = [
  { value: "9:16", hint: "Reels · TikTok · Shorts", w: 12, h: 20 },
  { value: "1:1", hint: "Feed posts", w: 17, h: 17 },
  { value: "16:9", hint: "YouTube · X · LinkedIn", w: 22, h: 13 },
];

export function FormatPanel({ project: p, update }: PanelProps) {
  const brand = useStore((s) => s.brand);
  const setBrand = useStore((s) => s.setBrand);
  return (
    <>
      <Section title="Aspect ratio">
        <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Aspect ratio">
          {RATIOS.map((r) => (
            <button key={r.value} role="radio" aria-checked={p.ratio === r.value} onClick={() => update(() => ({ ratio: r.value }))}
              className={cn("grid justify-items-center gap-1.5 rounded-lg border px-1.5 pb-2.5 pt-3.5 text-center transition-colors", p.ratio === r.value ? "border-foreground bg-accent ring-1 ring-foreground" : "hover:bg-accent/50")}>
              <span className="grid h-7 place-items-center"><span className="rounded-[3px] border-[1.5px] border-foreground" style={{ width: r.w, height: r.h }} /></span>
              <span className="text-[13px] font-medium">{r.value}</span>
              <span className="text-[10px] leading-3 text-muted-foreground">{r.hint}</span>
            </button>
          ))}
        </div>
        <p className="flex items-center gap-2 rounded-md bg-muted px-3 py-2 text-xs text-muted-foreground"><ArrowsClockwise size={14} />Layout adapts automatically per ratio</p>
      </Section>
      <Section title="Background"><BackgroundControls project={p} update={update} /></Section>
      <Section title="Cover art"><ArtworkPicker value={brand.artwork} onChange={(artwork) => setBrand({ artwork })} name="cover" /></Section>
      <Section title="Text">
        <div className="grid gap-1.5"><Label htmlFor="ep" className="text-xs text-muted-foreground">Episode line</Label><Input id="ep" value={p.episode} onChange={(e) => update(() => ({ episode: e.target.value }), false)} onBlur={() => update(() => ({}), true)} /></div>
        <SwitchRow title="Progress bar"><Switch checked={p.brand.showProgress} onCheckedChange={(showProgress) => update((x) => ({ brand: { ...x.brand, showProgress } }))} aria-label="Progress bar" /></SwitchRow>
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
        <SwitchRow title="Show artwork"><Switch checked={p.brand.showArtwork} onCheckedChange={(showArtwork) => set({ showArtwork })} aria-label="Show artwork" /></SwitchRow>
        <SwitchRow title="Show handle"><Switch checked={p.brand.showHandle} onCheckedChange={(showHandle) => set({ showHandle })} aria-label="Show handle" /></SwitchRow>
        <Button variant="outline" size="sm" onClick={() => update((x) => ({ waveform: { ...x.waveform, color: brand.color, matchAccent: false }, captions: { ...x.captions, style: brand.captionStyle, font: brand.font } }))}>Re-apply brand kit</Button>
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
