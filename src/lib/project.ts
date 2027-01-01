"use client";
import type { BrandKit, Project, Ratio, TemplateId } from "./types";
import { audioCtx, computePeaks, synthSample } from "./audio";
import { averageDbfs, findMoments } from "./moments";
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
    audio: { fadeIn: true, fadeOut: true },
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

/** Reads a file with real progress, then decodes it. Throws UploadError with a fix-it message. */
export async function readAudio(blob: Blob, onProgress?: (p: number, phase: "reading" | "decoding") => void): Promise<AudioBuffer> {
  if (blob.size > MAX_BYTES) throw new UploadError("That file is over 500 MB. Try a shorter export or compress it to MP3.");
  const bytes = await new Promise<ArrayBuffer>((resolve, reject) => {
    const fr = new FileReader();
    fr.onprogress = (e) => e.lengthComputable && onProgress?.(e.loaded / e.total, "reading");
    fr.onload = () => resolve(fr.result as ArrayBuffer);
    fr.onerror = () => reject(new UploadError("We couldn’t open that file. Try again, or export it as MP3."));
    fr.readAsArrayBuffer(blob);
  });
  onProgress?.(1, "decoding");
  let buffer: AudioBuffer;
  try { buffer = await audioCtx().decodeAudioData(bytes.slice(0)); }
  catch { throw new UploadError("We couldn’t read that audio. MP3, WAV, M4A, AAC, FLAC and OGG all work."); }
  if (buffer.duration > MAX_SECONDS) throw new UploadError("Audio longer than 2 hours isn’t supported yet.");
  if (buffer.duration < 2) throw new UploadError("That audio is under 2 seconds — too short for a clip.");
  return buffer;
}

export async function projectFromBlob(blob: Blob, name: string, opts: Parameters<typeof baseProject>[0] = {}, decoded?: AudioBuffer): Promise<Project> {
  const buffer = decoded ?? (await readAudio(blob));
  const p = baseProject({ ...opts, title: name.replace(/\.[a-z0-9]+$/i, "").replace(/[-_]+/g, " ") });
  p.audioId = uid("a_");
  p.audioName = name;
  p.episode = p.title; // real uploads use their own name, not the sample episode line
  p.duration = buffer.duration;
  p.thumbPeaks = computePeaks(buffer, 96);
  const end = Math.min(buffer.duration, 30);
  p.trim = { start: 0, end };
  // Uploads start without words: there is no speech-to-text, so captions come from what the user pastes.
  p.captions = { ...p.captions, transcript: "", segments: [] };
  p.loudness = +averageDbfs(buffer).toFixed(1);
  await saveAudio(p.audioId, blob);
  return p;
}

/** Applies the top suggested moment as the clip range. */
export function withMoments(p: Project, buffer: AudioBuffer): Project {
  const moments = findMoments(buffer);
  const best = moments[0];
  const trim = best ? { start: best.start, end: best.end } : p.trim;
  return { ...p, moments, trim, captions: { ...p.captions, segments: timeTranscript(p.captions.transcript, trim.end - trim.start) } };
}

/** A synthesised 96-second "episode" with a 42-second clip picked, so the editor shows a real selection. */
export async function sampleProject(opts: Parameters<typeof baseProject>[0] = {}) {
  const blob = await synthSample(96);
  const buffer = await readAudio(blob);
  let p = await projectFromBlob(blob, "EP 42 — Listening first.wav", opts, buffer);
  p.title = "EP 42 — Listening first";
  p.captions = { ...p.captions, transcript: SAMPLE_TRANSCRIPT };
  p = withMoments(p, buffer);
  const s = Math.min(18, buffer.duration - 42);
  p.trim = { start: s, end: s + 42 };
  p.captions.segments = timeTranscript(p.captions.transcript, 42);
  return p;
}
