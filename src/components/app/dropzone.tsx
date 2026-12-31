"use client";
import * as React from "react";
import { Button } from "@/components/ui/button";
import { UploadSimple, LinkSimple, WarningCircle } from "@/components/icons";
import { cn } from "@/lib/utils";
import { useNewClip } from "./new-clip";

/** Figma "Upload Dropzone": row variant on Home, hero variant on first run. */
export function Dropzone({ hero }: { hero?: boolean; compact?: boolean }) {
  const { open, pick, error } = useNewClip();
  const [over, setOver] = React.useState(false);
  const handlers = {
    onDragOver: (e: React.DragEvent) => { e.preventDefault(); setOver(true); },
    onDragLeave: () => setOver(false),
    onDrop: (e: React.DragEvent) => { e.preventDefault(); setOver(false); const f = e.dataTransfer.files?.[0]; if (f) open({ file: f }); },
  };
  const actions = (
    <div className="flex flex-wrap justify-center gap-2">
      <Button onClick={pick}><UploadSimple />Browse files</Button>
      <Button variant="outline" onClick={() => open({ tab: "link" })}><LinkSimple />Paste RSS or link</Button>
    </div>
  );
  const icon = (
    <span className={cn("grid shrink-0 place-items-center rounded-full bg-muted transition-colors", hero ? "size-16" : "size-14", over && "bg-background")}>
      <UploadSimple size={22} className={over ? "text-brand" : ""} />
    </span>
  );
  const err = error && <p className="flex items-center gap-1.5 text-[13px] text-destructive"><WarningCircle size={14} />{error}</p>;
  if (hero) {
    return (
      <div {...handlers} className={cn("grid justify-items-center gap-2 rounded-2xl border-[1.5px] border-dashed px-6 py-12 text-center transition-colors", over ? "border-brand bg-brand-muted" : "border-input")}>
        {icon}
        <p className="mt-3 text-[22px] font-semibold tracking-[-0.01em]">{over ? "Drop to start a clip" : "Drop an episode, song or voice memo"}</p>
        <p className="text-[13px] text-muted-foreground">MP3 · WAV · M4A · AAC · FLAC — up to 2 hours or 500 MB</p>
        <div className="mt-4">{actions}</div>
        {err}
      </div>
    );
  }
  return (
    <div {...handlers} className={cn("flex flex-wrap items-center gap-5 rounded-2xl border-[1.5px] border-dashed px-6 py-6 transition-colors", over ? "border-brand bg-brand-muted" : "border-input")}>
      {icon}
      <div className="grid min-w-56 flex-1 gap-1">
        <p className="text-lg font-semibold tracking-[-0.01em]">{over ? "Drop to start a clip" : "Drop audio to start a new clip"}</p>
        <p className="text-[13px] text-muted-foreground">MP3 · WAV · M4A · AAC · FLAC — up to 2 hours or 500 MB</p>
        {err}
      </div>
      {actions}
    </div>
  );
}
