import type { CaptionSegment } from "./types";
import { uid } from "./utils";

export const SAMPLE_TRANSCRIPT =
  "The best ideas come from listening first. Most people wait to talk. Great hosts wait to understand. That pause is where the real conversation starts.";

/** Spread a transcript across the clip: a sentence (max ~9 words) per segment, weighted by word length. */
export function timeTranscript(text: string, duration: number, wordsPer = 9): CaptionSegment[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (!words.length || duration <= 0) return [];
  const chunks: string[][] = [];
  let cur: string[] = [];
  for (const w of words) {
    cur.push(w);
    if (cur.length >= wordsPer || /[.!?]$/.test(w)) { chunks.push(cur); cur = []; }
  }
  if (cur.length) chunks.push(cur);
  // fold a dangling one- or two-word tail (e.g. "first.") into the chunk before it
  for (let i = chunks.length - 1; i > 0; i--) {
    if (chunks[i].length <= 2 && !/[.!?]$/.test(chunks[i - 1][chunks[i - 1].length - 1])) { chunks[i - 1].push(...chunks[i]); chunks.splice(i, 1); }
  }
  const weight = (c: string[]) => c.join(" ").length + 6;
  const total = chunks.reduce((a, c) => a + weight(c), 0);
  let t = 0;
  return chunks.map((c) => {
    const d = (weight(c) / total) * duration;
    const seg = { id: uid("c_"), start: +t.toFixed(2), end: +(t + d).toFixed(2), text: c.join(" ") };
    t += d;
    return seg;
  });
}

export function activeSegment(segments: CaptionSegment[], t: number) {
  return segments.find((s) => t >= s.start && t < s.end) ?? null;
}

/** Index of the word being spoken inside a segment (words timed by length). */
export function activeWordIndex(seg: CaptionSegment, t: number) {
  const words = seg.text.split(/\s+/);
  const total = words.reduce((a, w) => a + w.length + 1, 0);
  const p = (t - seg.start) / Math.max(0.01, seg.end - seg.start);
  let acc = 0;
  for (let i = 0; i < words.length; i++) {
    acc += (words[i].length + 1) / total;
    if (p < acc) return i;
  }
  return words.length - 1;
}
