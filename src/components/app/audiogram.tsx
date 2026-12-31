"use client";
import * as React from "react";
import { drawFrame, resolveFonts } from "@/lib/render";
import { RATIO_SIZE } from "@/lib/templates";
import type { BrandKit, Project } from "@/lib/types";
import { cn } from "@/lib/utils";

export function useImage(src?: string) {
  const [img, setImg] = React.useState<HTMLImageElement | null>(null);
  React.useEffect(() => {
    if (!src) { setImg(null); return; }
    const i = new Image();
    i.onload = () => setImg(i);
    i.src = src;
  }, [src]);
  return img;
}

/** Draws an audiogram frame with the export renderer, at device resolution. */
export function AudiogramCanvas({
  project, brand, t = 0, peaks, level = 0.5, className, watermark,
}: { project: Project; brand: BrandKit; t?: number; peaks?: number[]; level?: number; className?: string; watermark?: boolean }) {
  const ref = React.useRef<HTMLCanvasElement>(null);
  const wrap = React.useRef<HTMLDivElement>(null);
  const art = useImage(brand.artwork);
  const bg = useImage(project.background.type === "image" ? project.background.image : undefined);
  const [fontsReady, setFontsReady] = React.useState(false);
  const [box, setBox] = React.useState({ w: 0, h: 0 });

  React.useEffect(() => { document.fonts.ready.then(() => setFontsReady(true)); }, []);
  React.useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setBox({ w: e.contentRect.width, h: e.contentRect.height }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  React.useEffect(() => {
    const c = ref.current;
    if (!c || !box.w) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const size = RATIO_SIZE[project.ratio];
    const scale = Math.min(box.w / size.w, box.h ? box.h / size.h : Infinity);
    const cw = Math.round(size.w * scale), ch = Math.round(size.h * scale);
    c.width = cw * dpr; c.height = ch * dpr;
    c.style.width = cw + "px"; c.style.height = ch + "px";
    const ctx = c.getContext("2d")!;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawFrame(ctx, { w: cw, h: ch, project, brand, t, peaks: peaks ?? project.thumbPeaks, level, artwork: art, bgImage: bg, fonts: resolveFonts(), watermark });
  }, [project, brand, t, peaks, level, art, bg, box, fontsReady, watermark]);

  return (
    <div ref={wrap} className={cn("flex size-full items-center justify-center", className)}>
      <canvas ref={ref} className="rounded-[inherit]" />
    </div>
  );
}
