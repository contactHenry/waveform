import type { TemplateId } from "./types";

export interface TemplateDef {
  id: TemplateId;
  name: string;
  description: string;
  bg: string;
  surface: string;
  text: string;
  subtext: string;
  accent: string; // played wave
  highlight: string; // spoken word in karaoke captions
  unplayed: string;
}

export const TEMPLATES: Record<TemplateId, TemplateDef> = {
  signal: { id: "signal", name: "Signal", description: "Ink black, bold quote, orange pulse.", bg: "#111113", surface: "#1c1c1f", text: "#ffffff", subtext: "#a3a3a3", accent: "#ff4f1a", highlight: "#ff4f1a", unplayed: "#3a3a3d" },
  studio: { id: "studio", name: "Studio", description: "Warm paper tones for interviews.", bg: "#f1ece4", surface: "#e6dfd4", text: "#171717", subtext: "#6b645a", accent: "#171717", highlight: "#ff4f1a", unplayed: "#cfc6b8" },
  paper: { id: "paper", name: "Paper", description: "Soft sage, calm and literary.", bg: "#dfe8df", surface: "#d0dcd0", text: "#14281d", subtext: "#4d6656", accent: "#1f4a33", highlight: "#1f4a33", unplayed: "#b3c6b6" },
  neon: { id: "neon", name: "Neon", description: "Midnight violet with acid lime.", bg: "#17112e", surface: "#221a40", text: "#ffffff", subtext: "#a49cc7", accent: "#c6f432", highlight: "#c6f432", unplayed: "#3b3260" },
};

export const RATIO_SIZE = {
  "9:16": { w: 1080, h: 1920 },
  "1:1": { w: 1080, h: 1080 },
  "16:9": { w: 1920, h: 1080 },
} as const;

export const SWATCHES = ["#ff4f1a", "#ffffff", "#c6f432", "#8b5cf6", "#2f6b4f", "#2563eb", "#f43f5e", "#171717"];
