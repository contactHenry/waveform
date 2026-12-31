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

const fontFor = (f: Fonts, b: BrandKit) => (b.font === "DM Mono" ? f.mono : b.font === "Georgia" ? f.serif : f.sans);

export function drawFrame(ctx: CanvasRenderingContext2D, i: FrameInput) {
  const { w, h, project: p, brand, t, fonts } = i;
  const tpl = TEMPLATES[p.template];
  const s = Math.min(w, h) / 1080;
  const wide = w > h;
  const P = 72 * s;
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
    if (bg.blur) ctx.filter = `blur(${bg.blur * s}px)`;
    drawCover(ctx, i.bgImage, -20 * s, -20 * s, w + 40 * s, h + 40 * s);
    ctx.filter = "none";
    ctx.fillStyle = "rgba(0,0,0,0.45)"; ctx.fillRect(0, 0, w, h);
  }
  ctx.restore();
  const onImage = bg.type === "image" && !!i.bgImage;
  const text = onImage ? "#ffffff" : bg.type === "solid" || bg.type === "gradient" ? pickText(bg.color) : tpl.text;
  const sub = onImage ? "rgba(255,255,255,.72)" : bg.type === "solid" || bg.type === "gradient" ? withAlpha(pickText(bg.color), 0.62) : tpl.subtext;
  const unplayed = onImage ? "rgba(255,255,255,.28)" : bg.type === "solid" || bg.type === "gradient" ? withAlpha(pickText(bg.color), 0.22) : tpl.unplayed;

  // ---------- header: artwork + show name
  const art = 96 * s;
  if (p.brand.showArtwork) {
    ctx.save();
    rr(ctx, P, P, art, art, 20 * s);
    ctx.clip();
    if (i.artwork) drawCover(ctx, i.artwork, P, P, art, art);
    else {
      const g = ctx.createLinearGradient(P, P, P + art, P + art);
      g.addColorStop(0, brand.color || "#ff4f1a"); g.addColorStop(1, "#ffd2bf");
      ctx.fillStyle = g; ctx.fillRect(P, P, art, art);
    }
    ctx.restore();
  }
  const hx = p.brand.showArtwork ? P + art + 24 * s : P;
  ctx.fillStyle = text;
  ctx.textBaseline = "alphabetic";
  ctx.font = `600 ${34 * s}px ${fonts.sans}`;
  ctx.fillText(brand.showName || p.title, hx, P + art / 2 - 4 * s, w - hx - P);
  ctx.fillStyle = sub;
  ctx.font = `400 ${24 * s}px ${fonts.sans}`;
  ctx.fillText(p.episode, hx, P + art / 2 + 30 * s, w - hx - P);

  // ---------- layout bands
  const contentTop = P + art + 48 * s;
  const contentBottom = h - P - 72 * s;
  const span = contentBottom - contentTop;
  const band = (pos: "top" | "middle" | "bottom", which: "cap" | "wave") => {
    const f = pos === "top" ? 0.2 : pos === "middle" ? (which === "cap" ? 0.42 : 0.62) : 0.82;
    return contentTop + span * f;
  };

  // ---------- captions
  if (p.captions.enabled && p.captions.segments.length) {
    const seg = activeSegment(p.captions.segments, t) ?? (t < p.captions.segments[0].start ? null : p.captions.segments[p.captions.segments.length - 1]);
    if (seg) {
      const style = p.captions.style;
      const size = (wide ? 58 : 68) * s * (p.captions.size / 100) * (style === "minimal" ? 0.82 : 1);
      const weight = style === "minimal" ? 500 : 700;
      ctx.font = `${weight} ${size}px ${fontFor(fonts, brand)}`;
      const maxW = (wide ? 0.72 : 1) * (w - P * 2);
      const words = seg.text.split(/\s+/);
      const wi = activeWordIndex(seg, t);
      const space = ctx.measureText(" ").width;
      const lines: { words: { w: string; i: number; x: number; width: number }[]; width: number }[] = [];
      let line: (typeof lines)[number] = { words: [], width: 0 };
      words.forEach((wd, idx) => {
        const ww = ctx.measureText(wd).width;
        const add = (line.words.length ? space : 0) + ww;
        if (line.width + add > maxW && line.words.length) { lines.push(line); line = { words: [], width: 0 }; }
        line.words.push({ w: wd, i: idx, x: line.width + (line.words.length ? space : 0), width: ww });
        line.width += line.words.length > 1 ? add : ww;
      });
      lines.push(line);
      const lh = size * 1.16;
      const cy = band(p.captions.position, "cap");
      let y = cy - (lines.length * lh) / 2 + size * 0.8;
      for (const ln of lines) {
        for (const wd of ln.words) {
          const x = P + wd.x;
          const isNow = wd.i === wi;
          if (style === "block" && isNow) {
            ctx.fillStyle = text;
            rr(ctx, x - 8 * s, y - size * 0.86, wd.width + 16 * s, size * 1.1, 8 * s);
            ctx.fill();
            ctx.fillStyle = onImage ? "#111" : tpl.bg;
          } else if (style === "karaoke") {
            ctx.fillStyle = isNow ? accent : wd.i < wi ? text : withAlpha(text, 0.55);
          } else ctx.fillStyle = text;
          ctx.fillText(wd.w, x, y);
        }
        y += lh;
      }
    }
  }

  // ---------- waveform
  const wy = band(p.waveform.position, "wave");
  const wx = P;
  const ww = w - P * 2;
  const amp = 70 * s;
  const sens = p.waveform.sensitivity / 100;
  const pulse = 0.78 + 0.4 * i.level * sens;
  const bw = Math.max(2, p.waveform.barWidth) * s * 2;
  const gap = Math.max(1, p.waveform.gap) * s * 2;
  const n = Math.max(8, Math.floor(ww / (bw + gap)));
  const bars = resample(i.peaks, n);
  const playIdx = prog * n;
  const style = p.waveform.style;
  const heightAt = (k: number) => {
    const near = Math.max(0, 1 - Math.abs(k - playIdx) / 6);
    return Math.max(0.06, bars[k] * (pulse + near * 0.25 * i.level));
  };
  if (style === "line") {
    const path = (yoff: number) => {
      ctx.beginPath();
      for (let k = 0; k < n; k++) {
        const x = wx + k * (bw + gap) + bw / 2;
        const y = wy + yoff * heightAt(k) * amp * Math.sin(k * 0.9 + t * 4);
        if (k) ctx.lineTo(x, y); else ctx.moveTo(x, y);
      }
    };
    ctx.lineWidth = 4 * s; ctx.lineJoin = "round"; ctx.lineCap = "round";
    const split = wx + prog * ww;
    ctx.save(); ctx.beginPath(); ctx.rect(wx - 10, wy - amp * 2, split - wx + 10, amp * 4); ctx.clip();
    ctx.strokeStyle = accent; path(1); ctx.stroke(); ctx.restore();
    ctx.save(); ctx.beginPath(); ctx.rect(split, wy - amp * 2, w, amp * 4); ctx.clip();
    ctx.strokeStyle = unplayed; path(1); ctx.stroke(); ctx.restore();
  } else {
    for (let k = 0; k < n; k++) {
      const x = wx + k * (bw + gap);
      const hh = heightAt(k) * amp;
      ctx.fillStyle = k < playIdx ? accent : unplayed;
      if (style === "bars") { rr(ctx, x, wy + amp * 0.6 - hh * 1.6, bw, hh * 1.6, bw / 2); ctx.fill(); }
      else if (style === "mirror") { rr(ctx, x, wy - hh, bw, hh * 2, bw / 2); ctx.fill(); }
      else {
        const dots = Math.max(1, Math.round((hh * 2) / (bw + gap)));
        for (let d = 0; d < dots; d++) { ctx.beginPath(); ctx.arc(x + bw / 2, wy - (dots - 1) * (bw + gap) / 2 + d * (bw + gap), bw / 2, 0, Math.PI * 2); ctx.fill(); }
      }
    }
  }

  // ---------- footer
  const fy = h - P;
  if (p.brand.showProgress) {
    ctx.fillStyle = withAlpha(text, 0.15);
    rr(ctx, P, fy - 56 * s, w - P * 2, 4 * s, 2 * s); ctx.fill();
    ctx.fillStyle = accent;
    rr(ctx, P, fy - 56 * s, (w - P * 2) * prog, 4 * s, 2 * s); ctx.fill();
  }
  ctx.font = `400 ${24 * s}px ${fonts.mono}`;
  ctx.fillStyle = sub;
  if (p.brand.showHandle && brand.handle) ctx.fillText(brand.handle, P, fy);
  const tt = `${formatTime(t)} / ${formatTime(clipDur)}`;
  ctx.textAlign = "right";
  ctx.fillText(tt, w - P, fy);
  ctx.textAlign = "left";

  if (i.watermark) {
    ctx.font = `600 ${22 * s}px ${fonts.sans}`;
    ctx.fillStyle = withAlpha(text, 0.55);
    ctx.textAlign = "center";
    ctx.fillText("made with waveform", w / 2, fy);
    ctx.textAlign = "left";
  }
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
