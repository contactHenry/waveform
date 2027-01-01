"use client";
import { get, set, del } from "idb-keyval";
import { useStore } from "./store";
import { downloadFile } from "./cloud";
import { uploadInBackground } from "./account";

/**
 * Source audio and rendered MP4s are cached in IndexedDB and stored in the account's private cloud storage,
 * so a clip opens on any device the creator signs in to.
 */
const me = () => useStore.getState().user?.id;

async function load(bucket: "audio" | "exports", key: string, id: string, ownerId?: string) {
  const local = await get<Blob>(key).catch(() => undefined);
  if (local) return local;
  const owner = ownerId ?? me();
  if (!owner) return undefined;
  const remote = await downloadFile(bucket, owner, id);
  if (remote && owner === me()) await set(key, remote).catch(() => {});
  return remote ?? undefined;
}

export async function saveAudio(id: string, blob: Blob) { await set(`audio:${id}`, blob); uploadInBackground("audio", id, blob); }
/** `ownerId` lets the public share page stream another creator's audio (allowed only for clips they shared). */
export const loadAudio = (id: string, ownerId?: string) => load("audio", `audio:${id}`, id, ownerId);
export const deleteAudio = (id: string) => del(`audio:${id}`);

export async function saveExport(id: string, blob: Blob) { await set(`export:${id}`, blob); uploadInBackground("exports", id, blob); }
export const loadExport = (id: string) => load("exports", `export:${id}`, id);
export const deleteExport = (id: string) => del(`export:${id}`);
