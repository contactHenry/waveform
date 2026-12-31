"use client";
import { get, set, del } from "idb-keyval";

/** Source audio lives in IndexedDB (never leaves the device in this preview). */
export const saveAudio = (id: string, blob: Blob) => set(`audio:${id}`, blob);
export const loadAudio = (id: string) => get<Blob>(`audio:${id}`);
export const deleteAudio = (id: string) => del(`audio:${id}`);

/** Rendered MP4s, kept on this device so the "ready" page can show and re-download them. */
export const saveExport = (id: string, blob: Blob) => set(`export:${id}`, blob);
export const loadExport = (id: string) => get<Blob>(`export:${id}`);
export const deleteExport = (id: string) => del(`export:${id}`);
