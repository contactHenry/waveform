import type { BrandKit, Project } from "./types";
import { TEMPLATES } from "./templates";
import { activeSegment, activeWordIndex } from "./captions";
import { formatTime } from "./utils";

export interface Fonts { sans: string; mono: string; serif: string }

export function resolveFonts(): Fonts {
  if (typeof window === "undefined") return { sans: "sans-serif", mono: "monospace", serif: "Georgia, serif" };
  const cs = getComputedStyle(document.body);
  return {
    sans: cs.getPropertyValue("--font-dm-sans").trim() || "sans-serif",
    mono: cs.getPropertyValue("--font-dm-mono").trim() || "monospace",
    serif: "Georgia, 'Times New Roman', serif",
  };
}

export interface FrameInput {
  w: number;
  h: number;
  project: Project;
  brand: BrandKit;
  t: number; // seconds into the clip
  peaks: number[]; // clip peaks 0..1 (any length)
  level: number; // current loudness 0..1
  artwork?: CanvasImageSource | null;
  bgImage?: CanvasImageSource | null;
  fonts: Fonts;
  watermark?: boolean;
}

function rr(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function drawCover(ctx: CanvasRenderingContext2D, img: CanvasImageSource, x: number, y: number, w: number, h: number) {
  const iw = (img as HTMLImageElement).naturalWidth || (img as ImageBitmap).width;
  const ih = (img as HTMLImageElement).naturalHeight || (img as ImageBitmap).height;
  if (!iw || !ih) return;
  const s = Math.max(w / iw, h / ih);
  const dw = iw * s, dh = ih * s;
  ctx.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
}

function resample(peaks: number[], n: number) {
  if (!peaks.length) return new Array(n).fill(0.15);
  const out = new Array(n);
  for (let i = 0; i < n; i++) {
    const a = Math.floor((i / n) * peaks.length);
    const b = Math.max(a + 1, Math.floor(((i + 1) / n) * peaks.length));
    let m = 0;
    for (let j = a; j < b && j < peaks.length; j++) m = Math.max(m, peaks[j]);
    out[i] = m;
  }
  return out;
}

const fontFor = (f: Fonts, font: BrandKit["font"]) => (font === "DM Mono" ? f.mono : font === "Georgia" ? f.serif : f.sans);

/** Layout specs measured from the Figma "Audiogram" component (design-size px). */
const SPEC = {
  "9:16": { dw: 270, px: 22, pt: 24, pb: 24, cover: 44, cap: 24, gap: 16, wave: 56 },
  "1:1": { dw: 360, px: 22, pt: 24, pb: 24, cover: 40, cap: 22, gap: 16, wave: 56 },
  "16:9": { dw: 480, px: 24, pt: 20, pb: 20, cover: 40, cap: 20, gap: 10, wave: 40 },
} as const;

/** Caption font size in design px, for showing in the editor. */
export const captionBasePx = (ratio: keyof typeof SPEC) => SPEC[ratio].cap;

export function drawFrame(ctx: CanvasRenderingContext2D, i: FrameInput) {
  const { w, h, project: p, brand, t, fonts } = i;
  const tpl = TEMPLATES[p.template];
  const sp = SPEC[p.ratio] ?? SPEC["9:16"];
  const k = w / sp.dw; // design px -> canvas px
  const s = k; // kept for effects sized in design px
  const PX = sp.px * k;
  const clipDur = Math.max(0.1, p.trim.end - p.trim.start);
  const prog = Math.min(1, Math.max(0, t / clipDur));
  const accent = p.waveform.matchAccent ? tpl.accent : p.waveform.color;

  // ---------- background
  ctx.save();
  const bg = p.background;
  if (bg.type === "solid") { ctx.fillStyle = bg.color; ctx.fillRect(0, 0, w, h); }
  else if (bg.type === "gradient") {
    const g = ctx.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, bg.color); g.addColorStop(1, bg.color2);
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  } else { ctx.fillStyle = tpl.bg; ctx.fillRect(0, 0, w, h); }
  if (bg.type === "image" && i.bgImage) {
    if (bg.blur) ctx.filter = `blur(${bg.blur * k * 0.25}px)`;
    drawCover(ctx, i.bgImage, -8 * k, -8 * k, w + 16 * k, h + 16 * k);
    ctx.filter = "none";
    ctx.fillStyle = "rgba(0,0,0,0.45)"; ctx.fillRect(0, 0, w, h);
  }
  ctx.restore();
  const onImage = bg.type === "image" && !!i.bgImage;
  const flat = bg.type === "solid" || bg.type === "gradient";
  const text = onImage ? "#ffffff" : flat ? pickText(bg.color) : tpl.text;
  const sub = onImage ? "rgba(255,255,255,.72)" : flat ? withAlpha(pickText(bg.color), 0.62) : tpl.subtext;
  const unplayed = onImage ? "rgba(255,255,255,.28)" : flat ? withAlpha(pickText(bg.color), 0.22) : tpl.unplayed;
  const highlight = p.waveform.matchAccent ? tpl.highlight : p.waveform.color;
  ctx.textBaseline = "alphabetic";
  ctx.textAlign = "left";

  // ---------- header: cover art + show / episode
  const cover = sp.cover * k;
  const top = sp.pt * k;
  if (p.brand.showArtwork) {
    ctx.save();
    rr(ctx, PX, top, cover, cover, 8 * k);
    ctx.clip();
    if (i.artwork) drawCover(ctx, i.artwork, PX, top, cover, cover);
    else {
      const g = ctx.createLinearGradient(PX, top, PX + cover, top + cover);
      g.addColorStop(0, brand.color || "#ff4f1a"); g.addColorStop(1, "#ffb59a");
      ctx.fillStyle = g; ctx.fillRect(PX, top, cover, cover);
    }
    ctx.restore();
  }
  const hx = p.brand.showArtwork ? PX + cover + 10 * k : PX;
  const metaTop = top + (cover - 38 * k) / 2;
  ctx.fillStyle = text;
  ctx.font = `500 ${14 * k}px ${fonts.sans}`;
  ctx.fillText(brand.showName || p.title, hx, metaTop + 15 * k, w - hx - PX);
  ctx.fillStyle = sub;
  ctx.font = `400 ${12 * k}px ${fonts.sans}`;
  ctx.fillText(p.episode, hx, metaTop + 34 * k, w - hx - PX);

  // ---------- caption layout (measured first so the body block can be centred)
  const style = p.captions.style;
  const capPx = sp.cap * k * (p.captions.size / 100) * (style === "minimal" ? 0.84 : 1);
  const lh = capPx * 1.12;
  const maxW = w - PX * 2;
  type Ln = { words: { w: string; i: number; x: number; width: number }[]; width: number };
  const lines: Ln[] = [];
  let wi = -1;
  const seg = p.captions.enabled && p.captions.segments.length
    ? activeSegment(p.captions.segments, t) ?? (t < p.captions.segments[0].start ? null : p.captions.segments[p.captions.segments.length - 1])
    : null;
  const weight = style === "minimal" ? 500 : 700;
  const capFont = `${weight} ${capPx}px ${fontFor(fonts, p.captions.font ?? brand.font)}`;
  if (seg) {
    ctx.font = capFont;
    try { (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = `${-0.02 * capPx}px`; } catch {}
    const words = seg.text.split(/\s+/);
    wi = activeWordIndex(seg, t);
    const space = ctx.measureText(" ").width;
    let line: Ln = { words: [], width: 0 };
    words.forEach((wd, idx) => {
      const ww = ctx.measureText(wd).width;
      const add = (line.words.length ? space : 0) + ww;
      if (line.width + add > maxW && line.words.length) { lines.push(line); line = { words: [], width: 0 }; }
      line.words.push({ w: wd, i: idx, x: line.width + (line.words.length ? space : 0), width: ww });
      line.width += add;
    });
    lines.push(line);
  }
  const capH = lines.length ? lines.length * lh : 0;
  const waveH = sp.wave * k;
  const gap = sp.gap * k;

  // vertical bands: top sits under the header, bottom above the footer, middle at 53%
  const headerBottom = top + cover;
  const footerTop = h - sp.pb * k - 18 * k;
  const yFor = (pos: "top" | "middle" | "bottom", blockH: number) =>
    pos === "top" ? headerBottom + 28 * k
    : pos === "bottom" ? footerTop - 28 * k - blockH
    : h * 0.53 - blockH / 2;
  let capY: number, waveY: number;
  if (p.captions.position === p.waveform.position || !lines.length) {
    const blockH = capH + (capH ? gap : 0) + waveH;
    const y0 = yFor(p.waveform.position, blockH);
    capY = y0; waveY = y0 + capH + (capH ? gap : 0);
  } else {
    capY = yFor(p.captions.position, capH);
    waveY = yFor(p.waveform.position, waveH);
  }

  // ---------- captions
  if (lines.length) {
    ctx.font = capFont;
    let y = capY + capPx * 0.9;
    for (const ln of lines) {
      for (const wd of ln.words) {
        const x = PX + wd.x;
        const isNow = wd.i === wi;
        if (style === "block" && isNow) {
          ctx.fillStyle = text;
          rr(ctx, x - 3 * k, y - capPx * 0.86, wd.width + 6 * k, capPx * 1.08, 3 * k);
          ctx.fill();
          ctx.fillStyle = onImage ? "#111" : flat ? pickText(text) : tpl.bg;
        } else if (style === "karaoke") ctx.fillStyle = isNow ? highlight : text;
        else ctx.fillStyle = text;
        ctx.fillText(wd.w, x, y);
      }
      y += lh;
    }
    try { (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = "0px"; } catch {}
  }

  // ---------- waveform
  const wy = waveY + waveH / 2;
  const wx = PX;
  const ww = w - PX * 2;
  const amp = waveH / 2;
  const sens = p.waveform.sensitivity / 100;
  const pulse = 0.72 + 0.36 * i.level * sens;
  const bw = Math.max(1, p.waveform.barWidth) * 0.72 * k;
  const bgap = Math.max(0.5, p.waveform.gap) * 1.18 * k;
  const n = Math.max(8, Math.floor((ww + bgap) / (bw + bgap)));
  const bars = resample(i.peaks, n);
  const playIdx = prog * n;
  const wstyle = p.waveform.style;
  const heightAt = (j: number) => {
    const near = Math.max(0, 1 - Math.abs(j - playIdx) / 6);
    return Math.min(1, Math.max(0.08, bars[j] * (pulse + near * 0.25 * i.level)));
  };
  if (wstyle === "line") {
    const path = () => {
      ctx.beginPath();
      for (let j = 0; j < n; j++) {
        const x = wx + j * (bw + bgap) + bw / 2;
        const y = wy + heightAt(j) * amp * 0.9 * Math.sin(j * 0.9 + t * 4);
        if (j) ctx.lineTo(x, y); else ctx.moveTo(x, y);
      }
    };
    ctx.lineWidth = 2 * k; ctx.lineJoin = "round"; ctx.lineCap = "round";
    const split = wx + prog * ww;
    ctx.save(); ctx.beginPath(); ctx.rect(wx - 10, wy - amp * 2, split - wx + 10, amp * 4); ctx.clip();
    ctx.strokeStyle = accent; path(); ctx.stroke(); ctx.restore();
    ctx.save(); ctx.beginPath(); ctx.rect(split, wy - amp * 2, w, amp * 4); ctx.clip();
    ctx.strokeStyle = unplayed; path(); ctx.stroke(); ctx.restore();
  } else {
    for (let j = 0; j < n; j++) {
      const x = wx + j * (bw + bgap);
      const hh = heightAt(j) * amp;
      ctx.fillStyle = j < playIdx ? accent : unplayed;
      if (wstyle === "bars") { rr(ctx, x, wy + amp - hh * 2, bw, hh * 2, bw / 2); ctx.fill(); }
      else if (wstyle === "mirror") { rr(ctx, x, wy - hh, bw, hh * 2, bw / 2); ctx.fill(); }
      else {
        const step = bw + bgap;
        const dots = Math.max(1, Math.round((hh * 2) / step));
        for (let d = 0; d < dots; d++) { ctx.beginPath(); ctx.arc(x + bw / 2, wy - ((dots - 1) * step) / 2 + d * step, bw / 2, 0, Math.PI * 2); ctx.fill(); }
      }
    }
  }

  // ---------- footer
  const fy = h - sp.pb * k - 4 * k; // baseline of the 13px / 18px footer row
  if (p.brand.showProgress) {
    ctx.fillStyle = withAlpha(text, 0.15);
    rr(ctx, PX, footerTop - 10 * k, ww, 2 * k, 1 * k); ctx.fill();
    ctx.fillStyle = accent;
    rr(ctx, PX, footerTop - 10 * k, ww * prog, 2 * k, 1 * k); ctx.fill();
  }
  ctx.font = `400 ${13 * k}px ${fonts.mono}`;
  ctx.fillStyle = sub;
  if (p.brand.showHandle && brand.handle) ctx.fillText(brand.handle, PX, fy);
  ctx.textAlign = "right";
  ctx.fillText(`${formatTime(t)} / ${formatTime(clipDur)}`, w - PX, fy);
  ctx.textAlign = "left";

  if (i.watermark) {
    ctx.font = `500 ${10 * k}px ${fonts.sans}`;
    ctx.fillStyle = withAlpha(text, 0.5);
    ctx.textAlign = "right";
    ctx.fillText("made with waveform", w - PX, fy - 20 * k);
    ctx.textAlign = "left";
  }
  void s;
}

function hexToRgb(hex: string) {
  const m = hex.replace("#", "");
  const v = m.length === 3 ? m.split("").map((c) => c + c).join("") : m.padEnd(6, "0");
  return [parseInt(v.slice(0, 2), 16), parseInt(v.slice(2, 4), 16), parseInt(v.slice(4, 6), 16)];
}
export function pickText(bg: string) {
  const [r, g, b] = hexToRgb(bg);
  return (r * 299 + g * 587 + b * 114) / 1000 > 150 ? "#141414" : "#ffffff";
}
export function withAlpha(color: string, a: number) {
  if (!color.startsWith("#")) return color;
  const [r, g, b] = hexToRgb(color);
  return `rgba(${r},${g},${b},${a})`;
}
