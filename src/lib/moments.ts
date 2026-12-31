import type { Moment } from "./types";

/**
 * Suggests clip-worthy moments from the audio alone (no speech-to-text):
 * windows with steady, lively speech and few long pauses score highest.
 * Labels describe what we measured, never what was said.
 */
export function rmsSeries(buffer: AudioBuffer, hz = 10): Float32Array {
  const sr = buffer.sampleRate;
  const per = Math.max(1, Math.floor(sr / hz));
  const n = Math.ceil(buffer.length / per);
  const data = buffer.getChannelData(0);
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    let sum = 0, c = 0;
    const s1 = Math.min(buffer.length, (i + 1) * per);
    for (let s = i * per; s < s1; s += 8) { sum += data[s] * data[s]; c++; }
    out[i] = Math.sqrt(sum / Math.max(1, c));
  }
  return out;
}

export function averageDbfs(buffer: AudioBuffer) {
  const r = rmsSeries(buffer, 10);
  let sum = 0;
  for (const v of r) sum += v * v;
  return 20 * Math.log10(Math.sqrt(sum / Math.max(1, r.length)) || 1e-6);
}

export function findMoments(buffer: AudioBuffer, opts: { count?: number; minLen?: number; maxLen?: number } = {}): Moment[] {
  const hz = 10;
  const count = opts.count ?? 4;
  const dur = buffer.duration;
  const r = rmsSeries(buffer, hz);
  const max = r.reduce((m, v) => Math.max(m, v), 1e-6);
  const norm = Array.from(r, (v) => v / max);
  const sorted = [...norm].sort((a, b) => a - b);
  const floor = sorted[Math.floor(sorted.length * 0.25)] ?? 0;
  const thr = floor + (sorted[Math.floor(sorted.length * 0.9)] - floor) * 0.18;
  const voiced = norm.map((v) => (v > thr ? 1 : 0));

  const lengths = [opts.maxLen ?? 42, 30, opts.minLen ?? 20].filter((l) => l <= dur);
  if (!lengths.length) return [{ start: 0, end: dur, score: 80, tag: "Whole clip", note: "Short enough to use as it is." }];

  const pre = (arr: number[]) => { const p = [0]; for (const v of arr) p.push(p[p.length - 1] + v); return p; };
  const pE = pre(norm), pV = pre(voiced);
  const cands: Moment[] = [];
  for (const L of lengths) {
    const w = Math.round(L * hz);
    for (let i = 0; i + w <= norm.length; i += Math.max(1, Math.round(hz / 2))) {
      const energy = (pE[i + w] - pE[i]) / w;
      const speech = (pV[i + w] - pV[i]) / w;
      // pause penalty: longest silent run inside the window
      let run = 0, longest = 0;
      for (let k = i; k < i + w; k++) { run = voiced[k] ? 0 : run + 1; if (run > longest) longest = run; }
      const pause = longest / hz;
      const raw = speech * 0.6 + energy * 0.5 - Math.max(0, pause - 1.2) * 0.08;
      cands.push({ start: i / hz, end: i / hz + L, score: raw, tag: "", note: "" });
    }
  }
  cands.sort((a, b) => b.score - a.score);
  const picked: Moment[] = [];
  for (const c of cands) {
    if (picked.some((p) => c.start < p.end + 2 && c.end > p.start - 2)) continue;
    picked.push(c);
    if (picked.length >= count) break;
  }
  const top = picked[0]?.score || 1;
  return picked.map((m, idx) => {
    const a = Math.round(m.start * hz), b = Math.round(m.end * hz);
    const e = (pE[b] - pE[a]) / Math.max(1, b - a);
    const sp = (pV[b] - pV[a]) / Math.max(1, b - a);
    const tag = e > 0.55 ? "High energy" : sp > 0.8 ? "Steady talk" : idx === 0 ? "Best overall" : "Lively";
    const note = `${Math.round(sp * 100)}% speech · ${e > 0.55 ? "loud, animated delivery" : sp > 0.8 ? "few pauses" : "natural rhythm"}`;
    return { start: +m.start.toFixed(1), end: +Math.min(dur, m.end).toFixed(1), score: Math.max(50, Math.min(99, Math.round((m.score / top) * 94))), tag, note };
  });
}

/** Moves a time to the quietest point within ±window seconds (used by "Snap to pauses"). */
export function snapToPause(series: Float32Array, hz: number, t: number, window = 0.6) {
  const i0 = Math.max(0, Math.round((t - window) * hz));
  const i1 = Math.min(series.length - 1, Math.round((t + window) * hz));
  let best = Math.round(t * hz), bv = Infinity;
  for (let i = i0; i <= i1; i++) { const v = series[i] + Math.abs(i - t * hz) * 0.0005; if (v < bv) { bv = v; best = i; } }
  return best / hz;
}
