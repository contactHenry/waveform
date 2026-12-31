import type { Project } from "./types";

const ts = (s: number) => {
  const ms = Math.max(0, Math.round(s * 1000));
  const h = Math.floor(ms / 3600000), m = Math.floor((ms % 3600000) / 60000), sec = Math.floor((ms % 60000) / 1000), r = ms % 1000;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")},${String(r).padStart(3, "0")}`;
};

/** SubRip captions for the clip, timed relative to the exported video. */
export function toSrt(p: Project) {
  return p.captions.segments.filter((s) => s.text.trim()).map((s, i) => `${i + 1}\n${ts(s.start)} --> ${ts(s.end)}\n${s.text.trim()}\n`).join("\n");
}

/** A ready-to-paste social caption built from the clip's own text. */
export function postCaption(p: Project, show: string, variant = 0) {
  const lines = p.captions.segments.map((s) => s.text.trim()).filter(Boolean);
  const quote = lines.slice(0, 2).join(" ") || p.title;
  const ep = p.episode || p.title;
  const tags = ["#podcast", "#audiogram", show ? `#${show.replace(/[^a-z0-9]/gi, "").toLowerCase()}` : "#newepisode"].join(" ");
  const forms = [
    `“${quote}”\n\nFrom ${ep}${show ? ` on ${show}` : ""}.\n\nFull episode → link in bio\n${tags}`,
    `${quote}\n\n🎧 ${ep} — out now.\nListen to the full conversation, link in bio.\n${tags}`,
    `New clip from ${ep}:\n“${quote}”\n\nWhat do you think? Full episode in bio.\n${tags}`,
  ];
  return forms[variant % forms.length];
}
