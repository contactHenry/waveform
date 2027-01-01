"use client";
import { loadAudio } from "./audio-db";
import { decodeBlob } from "./audio";

/** Decoded audio by audioId, so moving between flow steps doesn't decode a long episode twice. */
const cache = new Map<string, AudioBuffer>();
export const rememberBuffer = (id: string, b: AudioBuffer) => { cache.clear(); cache.set(id, b); };
export async function getBuffer(audioId: string, ownerId?: string): Promise<AudioBuffer> {
  const hit = cache.get(audioId);
  if (hit) return hit;
  const blob = await loadAudio(audioId, ownerId);
  if (!blob) throw new Error("missing");
  const b = await decodeBlob(blob);
  rememberBuffer(audioId, b);
  return b;
}
