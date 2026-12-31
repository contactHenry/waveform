"use client";
import type { BrandKit, Project, Ratio, TemplateId } from "./types";
import { computePeaks, decodeBlob, synthSample } from "./audio";
import { saveAudio } from "./audio-db";
import { SAMPLE_TRANSCRIPT, timeTranscript } from "./captions";
import { uid } from "./utils";
import { TEMPLATES } from "./templates";

export const MAX_BYTES = 500 * 1024 * 1024;
export const MAX_SECONDS = 2 * 60 * 60;
export const MAX_CLIP = 90;
export const ACCEPT = "audio/mpeg,audio/mp3,audio/wav,audio/x-wav,audio/mp4,audio/x-m4a,audio/aac,audio/flac,audio/ogg,.mp3,.wav,.m4a,.flac,.aac,.ogg";

export function baseProject(opts: { template?: TemplateId; ratio?: Ratio; brand?: BrandKit; title?: string } = {}): Project {
  const tpl = opts.template ?? "signal";
  return {
    id: uid("p_"),
    title: opts.title ?? "Untitled clip",
    episode: "Episode 42 · On listening first",
    createdAt: Date.now(),
    updatedAt: Date.now(),
    audioId: "",
    audioName: "",
    duration: 42,
    thumbPeaks: Array.from({ length: 96 }, (_, i) => 0.25 + 0.7 * Math.abs(Math.sin(i * 0.7) * Math.cos(i * 0.23))),
    trim: { start: 0, end: 42 },
    template: tpl,
    ratio: opts.ratio ?? "9:16",
    waveform: { style: "mirror", color: opts.brand?.color ?? TEMPLATES[tpl].accent, position: "middle", barWidth: 4, gap: 2, sensitivity: 70, matchAccent: false },
    captions: { enabled: true, style: opts.brand?.captionStyle ?? "karaoke", size: 100, position: "middle", transcript: SAMPLE_TRANSCRIPT, segments: timeTranscript(SAMPLE_TRANSCRIPT, 42) },
    background: { type: "template", color: "#111111", color2: "#ff4f1a", blur: 12 },
    brand: { showArtwork: true, showHandle: true, showProgress: false },
    status: "draft",
    exports: [],
  };
}

export class UploadError extends Error {}

export async function projectFromBlob(blob: Blob, name: string, opts: Parameters<typeof baseProject>[0] = {}): Promise<Project> {
  if (blob.size > MAX_BYTES) throw new UploadError("That file is over 500 MB. Try a shorter export or compress it to MP3.");
  let buffer: AudioBuffer;
  try { buffer = await decodeBlob(blob); }
  catch { throw new UploadError("We couldn’t read that audio. MP3, WAV, M4A, AAC, FLAC and OGG all work."); }
  if (buffer.duration > MAX_SECONDS) throw new UploadError("Audio longer than 2 hours isn’t supported yet.");
  const p = baseProject({ ...opts, title: name.replace(/\.[a-z0-9]+$/i, "").replace(/[-_]+/g, " ") });
  p.audioId = uid("a_");
  p.audioName = name;
  p.duration = buffer.duration;
  p.thumbPeaks = computePeaks(buffer, 96);
  const end = Math.min(buffer.duration, 30);
  p.trim = { start: 0, end };
  p.captions.segments = timeTranscript(p.captions.transcript, end);
  await saveAudio(p.audioId, blob);
  return p;
}

export async function sampleProject(opts: Parameters<typeof baseProject>[0] = {}) {
  const blob = await synthSample(42);
  const p = await projectFromBlob(blob, "EP 42 — Listening first.wav", opts);
  p.title = "EP 42 — Listening first";
  p.trim = { start: 0, end: 42 };
  p.captions.segments = timeTranscript(p.captions.transcript, 42);
  return p;
}
