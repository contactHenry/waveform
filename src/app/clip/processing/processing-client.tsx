"use client";
import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useStore } from "@/lib/store";
import { getBuffer } from "@/lib/buffer-cache";
import { withMoments } from "@/lib/project";
import { useGuard, FullPageSpinner } from "@/components/app/guard";
import { FlowHeader } from "@/components/app/flow-header";
import { MiniWave } from "@/components/app/project-card";
import { Button } from "@/components/ui/button";
import { Progress, Badge } from "@/components/ui/misc";
import { Check, Waveform, Clock, Scissors, Info, WarningCircle, Subtitles } from "@/components/icons";
import { formatTime, cn } from "@/lib/utils";

type StepState = "done" | "active" | "waiting" | "skipped";

export function ProcessingPage() {
  const ok = useGuard();
  const router = useRouter();
  const id = useSearchParams().get("id") ?? "";
  const project = useStore((s) => s.projects.find((p) => p.id === id));
  const updateProject = useStore((s) => s.updateProject);
  const brand = useStore((s) => s.brand);
  const [phase, setPhase] = React.useState<0 | 1 | 2 | 3>(0); // 0 load, 1 analyze, 2 moments, 3 done
  const [progress, setProgress] = React.useState(0);
  const [err, setErr] = React.useState<string | null>(null);
  const started = React.useRef(false);

  React.useEffect(() => {
    if (!project || started.current) return;
    started.current = true;
    const tick = () => new Promise((r) => setTimeout(r, 350)); // let each step paint
    (async () => {
      try {
        const buffer = await getBuffer(project.audioId);
        setPhase(1); setProgress(0.4); await tick();
        setPhase(2); setProgress(0.7); await tick();
        const next = withMoments(project, buffer);
        setProgress(1);
        updateProject(project.id, () => ({ moments: next.moments, trim: next.trim, captions: next.captions }));
        setPhase(3); await tick();
        router.replace(`/clip/moment?id=${project.id}`);
      } catch {
        setErr("We couldn’t load the audio for this clip. Check your connection, or start a new clip from the original file.");
      }
    })();
  }, [project, router, updateProject]);

  if (!ok) return <FullPageSpinner />;
  if (!project) return <div className="grid min-h-dvh place-items-center text-sm text-muted-foreground">We couldn’t find that clip in your account. <Link href="/home" className="underline">Back to home</Link></div>;

  const st = (n: number): StepState => (phase > n ? "done" : phase === n ? "active" : "waiting");
  const steps: { title: string; hint: string; state: StepState; icon: typeof Check; bar?: boolean }[] = [
    { title: "Saved to your account", hint: `${project.audioName} · private to you`, state: "done", icon: Check },
    { title: "Analyzing audio", hint: phase >= 1 ? `Average level ${project.loudness ?? "—"} dBFS · ${formatTime(project.duration)} long` : "Measuring loudness and pauses", state: phase >= 1 ? "done" : "active", icon: Waveform },
    { title: "Finding best moments", hint: phase >= 3 ? `${useStore.getState().projects.find((p) => p.id === id)?.moments?.length ?? 0} suggestions ready` : "Scoring lively, steady stretches", state: st(2), icon: Clock, bar: phase === 2 },
    { title: "Transcript", hint: "Automatic transcripts are coming — paste yours in Captions", state: "skipped", icon: Subtitles },
  ];

  return (
    <div className="min-h-dvh bg-background">
      <FlowHeader step={1} />
      <main className="grid place-items-center px-5 py-10 md:py-20">
        <div className="grid w-full max-w-[560px] gap-6 rounded-2xl border bg-card p-6 shadow-xs md:p-8">
          <div className="flex items-center gap-4">
            <span className="size-16 shrink-0 rounded-xl" style={{ background: `linear-gradient(135deg, ${brand.color || "#ff4f1a"}, #ffb59a)` }} />
            <div className="grid min-w-0 gap-1">
              <h1 className="text-2xl font-semibold tracking-[-0.01em]">Getting your episode ready</h1>
              <p className="truncate font-mono text-[13px] text-muted-foreground">{project.audioName} · {formatTime(project.duration)}</p>
            </div>
          </div>
          <MiniWave peaks={project.thumbPeaks} bars={96} played={progress} accent="var(--brand)" unplayed="var(--wave-unplayed)" className="h-14 justify-between gap-[2px]" />
          <ol className="grid gap-4">
            {steps.map((s) => (
              <li key={s.title} className="flex gap-3">
                <span className={cn("grid size-6 shrink-0 place-items-center rounded-full", s.state === "done" ? "bg-success-muted text-success" : s.state === "active" ? "bg-muted text-foreground" : "bg-muted text-subtle-foreground")}>
                  {s.state === "done" ? <Check size={12} weight="bold" /> : <s.icon size={12} className={s.state === "active" ? "animate-pulse" : ""} />}
                </span>
                <div className="grid flex-1 gap-1">
                  <span className={cn("flex items-center gap-2 text-sm", s.state === "waiting" || s.state === "skipped" ? "text-muted-foreground" : "font-medium")}>{s.title}{s.state === "skipped" && <Badge variant="muted" className="px-1.5 py-0 font-mono text-[10px] uppercase">Soon</Badge>}</span>
                  <span className="text-xs text-muted-foreground">{s.hint}</span>
                  {s.bar && <Progress value={progress} className="mt-1 max-w-sm" label="Finding moments" />}
                </div>
              </li>
            ))}
          </ol>
          {err ? (
            <p className="flex items-start gap-2 rounded-lg bg-destructive-muted p-3 text-sm text-destructive"><WarningCircle size={16} className="mt-0.5 shrink-0" />{err}</p>
          ) : (
            <p className="flex items-start gap-2.5 rounded-lg bg-muted p-3 text-xs text-muted-foreground"><Info size={16} className="shrink-0" />Everything runs in your browser — nothing is uploaded. Long episodes take a few seconds.</p>
          )}
          <Button variant="outline" asChild><Link href={`/editor?id=${project.id}`} onClick={() => updateProject(project.id, () => ({ status: "draft" }))}><Scissors />Skip to editor — trim manually</Link></Button>
        </div>
      </main>
    </div>
  );
}
