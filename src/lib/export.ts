"use client";
import {
  Output, Mp4OutputFormat, BufferTarget, CanvasSource, AudioBufferSource,
  QUALITY_HIGH, getFirstEncodableVideoCodec, canEncodeAudio,
} from "mediabunny";
import type { BrandKit, Project } from "./types";
import { RATIO_SIZE } from "./templates";
import { drawFrame, resolveFonts } from "./render";
import { computePeaks, computeEnvelope, audioCtx } from "./audio";

export interface ExportOptions {
  project: Project;
  brand: BrandKit;
  buffer: AudioBuffer;
  artwork?: CanvasImageSource | null;
  bgImage?: CanvasImageSource | null;
  quality: "720p" | "1080p";
  watermark: boolean;
  fps?: number;
  onProgress?: (p: number) => void;
  signal?: AbortSignal;
}

export interface ExportResult { blob: Blob; mime: string; ext: "mp4"; width: number; height: number }

export function exportSupported() {
  return typeof window !== "undefined" && "VideoEncoder" in window && "AudioEncoder" in window;
}

/** Cuts the clip out as a stereo buffer: mono is copied to both sides, and more than two channels fold down to L/R. */
function sliceBuffer(buf: AudioBuffer, from: number, to: number) {
  const sr = buf.sampleRate;
  const s0 = Math.floor(from * sr);
  const s1 = Math.min(buf.length, Math.floor(to * sr));
  const n = Math.max(1, s1 - s0);
  const out = audioCtx().createBuffer(2, n, sr);
  const ch = (c: number) => buf.getChannelData(c).subarray(s0, s1);
  if (buf.numberOfChannels === 1) { out.copyToChannel(ch(0), 0); out.copyToChannel(ch(0), 1); }
  else if (buf.numberOfChannels === 2) { out.copyToChannel(ch(0), 0); out.copyToChannel(ch(1), 1); }
  else {
    // Channels alternate left/right in the common layouts; centre-ish extras are shared equally.
    const L = out.getChannelData(0), R = out.getChannelData(1);
    const nc = buf.numberOfChannels, k = 2 / nc;
    for (let c = 0; c < nc; c++) {
      const d = ch(c), dest = c % 2 === 0 ? L : R;
      for (let i = 0; i < d.length; i++) dest[i] += d[i] * k;
    }
  }
  return out;
}

export const FADE_IN = 0.5;
export const FADE_OUT = 1;

function applyFades(buf: AudioBuffer, fin: number, fout: number) {
  const sr = buf.sampleRate, n = buf.length;
  const a = Math.min(n, Math.floor(fin * sr)), b = Math.min(n, Math.floor(fout * sr));
  for (let c = 0; c < buf.numberOfChannels; c++) {
    const d = buf.getChannelData(c);
    for (let i = 0; i < a; i++) d[i] *= i / a;
    for (let i = 0; i < b; i++) d[n - 1 - i] *= i / b;
  }
}

let aacReady: Promise<boolean> | null = null;
/** Social platforms expect AAC audio. Where the browser has no AAC encoder (Firefox, Chromium on Linux),
 *  load a small WASM one on first export. */
function ensureAac(o: { numberOfChannels: number; sampleRate: number }) {
  aacReady ??= (async () => {
    if (await canEncodeAudio("aac", o)) return true;
    const { registerAacEncoder } = await import("@mediabunny/aac-encoder");
    registerAacEncoder();
    return canEncodeAudio("aac", o);
  })().catch(() => false);
  return aacReady;
}

/** Renders every frame with the same renderer as the preview, then encodes H.264 + AAC into an MP4. */
export async function exportMp4(o: ExportOptions): Promise<ExportResult> {
  if (!exportSupported()) throw new Error("This browser can’t encode video. Use a recent Chrome, Edge or Safari.");
  const fps = o.fps ?? 30;
  const base = RATIO_SIZE[o.project.ratio];
  const k = o.quality === "720p" ? 2 / 3 : 1;
  const width = Math.round((base.w * k) / 2) * 2;
  const height = Math.round((base.h * k) / 2) * 2;

  const { start, end } = o.project.trim;
  const dur = Math.max(0.5, end - start);
  const clip = sliceBuffer(o.buffer, start, end);
  applyFades(clip, o.project.audio?.fadeIn ?? true ? FADE_IN : 0, o.project.audio?.fadeOut ?? true ? FADE_OUT : 0);
  const peaks = computePeaks(o.buffer, 240, start, end);
  const env = computeEnvelope(clip, fps);

  const videoCodec = await getFirstEncodableVideoCodec(["avc", "hevc", "vp9", "av1"], { width, height });
  const audioCodec = (await ensureAac({ numberOfChannels: clip.numberOfChannels, sampleRate: clip.sampleRate })) ? "aac" : null;
  if (!audioCodec) throw new Error("This browser couldn’t encode AAC audio. Try a recent Chrome, Edge or Safari.");
  if (!videoCodec) throw new Error("No supported video encoder was found in this browser.");

  const canvas = new OffscreenCanvas(width, height);
  const ctx = canvas.getContext("2d") as unknown as CanvasRenderingContext2D;
  const fonts = resolveFonts();
  await document.fonts.ready;

  const target = new BufferTarget();
  const output = new Output({ format: new Mp4OutputFormat({ fastStart: "in-memory" }), target });
  const video = new CanvasSource(canvas, { codec: videoCodec, quality: QUALITY_HIGH, keyFrameInterval: 2 });
  output.addVideoTrack(video, { frameRate: fps });
  let audio: AudioBufferSource | null = null;
  if (audioCodec) { audio = new AudioBufferSource({ codec: audioCodec, quality: QUALITY_HIGH }); output.addAudioTrack(audio); }
  await output.start();

  const frames = Math.ceil(dur * fps);
  for (let f = 0; f < frames; f++) {
    if (o.signal?.aborted) { await output.cancel(); throw new DOMException("Export cancelled", "AbortError"); }
    const t = f / fps;
    drawFrame(ctx, {
      w: width, h: height, project: o.project, brand: o.brand, t, peaks,
      level: env[Math.min(env.length - 1, f)] ?? 0, artwork: o.artwork, bgImage: o.bgImage, fonts, watermark: o.watermark,
    });
    await video.add(t, 1 / fps);
    if (f % 5 === 0) o.onProgress?.((f / frames) * 0.92);
  }
  if (audio) await audio.add(clip);
  o.onProgress?.(0.96);
  await output.finalize();
  o.onProgress?.(1);
  const blob = new Blob([target.buffer!], { type: "video/mp4" });
  return { blob, mime: "video/mp4", ext: "mp4", width, height };
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}
