import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** 75.4 → "01:15" ; with ms → "01:15.4" */
export function formatTime(sec: number, withTenths = false) {
  if (!Number.isFinite(sec) || sec < 0) sec = 0;
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  const base = `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  return withTenths ? `${base}.${Math.floor((sec * 10) % 10)}` : base;
}

export function uid(prefix = "") {
  return prefix + Math.random().toString(36).slice(2, 10);
}

export function timeAgo(ts: number) {
  const d = (Date.now() - ts) / 1000;
  if (d < 60) return "Just now";
  if (d < 3600) return `${Math.floor(d / 60)} min ago`;
  if (d < 86400) return `${Math.floor(d / 3600)} h ago`;
  if (d < 86400 * 7) return `${Math.floor(d / 86400)} d ago`;
  return new Date(ts).toLocaleDateString(undefined, { day: "numeric", month: "short" });
}

export function clamp(v: number, min: number, max: number) {
  return Math.min(max, Math.max(min, v));
}
