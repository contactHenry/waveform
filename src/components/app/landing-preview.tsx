"use client";
import * as React from "react";
import { AudiogramCanvas } from "./audiogram";
import { baseProject } from "@/lib/project";
import type { BrandKit, TemplateId, Ratio } from "@/lib/types";
import { TEMPLATES } from "@/lib/templates";

const BRAND: BrandKit = { showName: "The Long Signal", handle: "@longsignal", color: "#ff4f1a", font: "DM Sans", captionStyle: "karaoke" };

export function LivePreview({ template = "signal", ratio = "9:16", offset = 0, style }: { template?: TemplateId; ratio?: Ratio; offset?: number; style?: "bars" | "mirror" | "line" | "dots" }) {
  const [t, setT] = React.useState(8 + offset);
  React.useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let raf = 0; const s = performance.now();
    const loop = (n: number) => { setT(4 + offset + (((n - s) / 1000) % 34)); raf = requestAnimationFrame(loop); };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [offset]);
  const p = React.useMemo(() => {
    const x = baseProject({ template, ratio });
    x.waveform.color = TEMPLATES[template].accent;
    if (style) x.waveform.style = style;
    return x;
  }, [template, ratio, style]);
  return <AudiogramCanvas project={p} brand={{ ...BRAND, color: TEMPLATES[template].accent }} t={t} level={0.45 + 0.4 * Math.abs(Math.sin(t * 2.7))} />;
}
