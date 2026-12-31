"use client";
import * as React from "react";
import { Button } from "@/components/ui/button";
import { UploadSimple, Sparkle, WarningCircle } from "@/components/icons";
import { cn } from "@/lib/utils";
import { useNewClip } from "./new-clip";

export function Dropzone({ compact }: { compact?: boolean }) {
  const { pick, input, fromFile, fromSample, busy, error } = useNewClip();
  const [over, setOver] = React.useState(false);
  return (
    <div
      onDragOver={(e) => { e.preventDefault(); setOver(true); }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => { e.preventDefault(); setOver(false); const f = e.dataTransfer.files?.[0]; if (f) fromFile(f); }}
      className={cn(
        "relative flex flex-wrap items-center gap-5 rounded-2xl border-[1.5px] border-dashed bg-background px-6 py-6 transition-colors",
        over ? "border-brand bg-brand-muted" : "border-input",
        compact && "py-5"
      )}
    >
      {input}
      <span className={cn("grid size-12 place-items-center rounded-full bg-muted transition-colors", over && "bg-background")}>
        <UploadSimple size={22} className={over ? "text-brand" : ""} />
      </span>
      <div className="grid min-w-56 flex-1 gap-1">
        <p className="text-base font-semibold">{busy === "upload" ? "Reading your audio…" : over ? "Drop to start a clip" : "Drop audio to start a new clip"}</p>
        <p className="text-[13px] text-muted-foreground">MP3 · WAV · M4A · AAC · FLAC — up to 2 hours or 500 MB. Files stay on this device.</p>
        {error && <p className="flex items-center gap-1.5 text-[13px] text-destructive"><WarningCircle size={14} />{error}</p>}
      </div>
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" onClick={fromSample} disabled={!!busy}><Sparkle weight="duotone" />{busy === "sample" ? "Creating…" : "Try a sample episode"}</Button>
        <Button onClick={pick} disabled={!!busy}><UploadSimple />Browse files</Button>
      </div>
    </div>
  );
}
