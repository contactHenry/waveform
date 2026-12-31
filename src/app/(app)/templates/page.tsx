"use client";
import * as React from "react";
import { useStore } from "@/lib/store";
import { PageHeader } from "@/components/app/sidebar";
import { AudiogramCanvas } from "@/components/app/audiogram";
import { Button } from "@/components/ui/button";
import { Badge, Segmented } from "@/components/ui/misc";
import { TEMPLATES } from "@/lib/templates";
import { baseProject, sampleProject } from "@/lib/project";
import type { Ratio, TemplateId } from "@/lib/types";
import { useRouter } from "next/navigation";
import { Check } from "@/components/icons";

export default function TemplatesPage() {
  const router = useRouter();
  const brand = useStore((s) => s.brand);
  const current = useStore((s) => s.onboarding.template);
  const setOnboarding = useStore((s) => s.setOnboarding);
  const addProject = useStore((s) => s.addProject);
  const [ratio, setRatio] = React.useState<Ratio>("9:16");
  const [busy, setBusy] = React.useState<TemplateId | null>(null);
  return (
    <>
      <PageHeader title="Templates" description="Starting points tuned for each platform. Your brand kit is applied on top."
        actions={<Segmented value={ratio} onChange={setRatio} mono options={[{ value: "9:16", label: "9:16" }, { value: "1:1", label: "1:1" }, { value: "16:9", label: "16:9" }]} />} />
      <div className={ratio === "16:9" ? "grid gap-5 sm:grid-cols-2" : "grid gap-5 sm:grid-cols-2 lg:grid-cols-4"}>
        {(Object.keys(TEMPLATES) as TemplateId[]).map((id) => {
          const t = TEMPLATES[id];
          const p = { ...baseProject({ template: id, ratio, brand }), waveform: { ...baseProject().waveform, color: t.accent, matchAccent: true } };
          return (
            <div key={id} className="grid gap-3">
              <div className="overflow-hidden rounded-xl border bg-muted p-3" style={{ height: ratio === "9:16" ? 420 : ratio === "1:1" ? 280 : 260 }}>
                <AudiogramCanvas project={p} brand={brand} t={14} />
              </div>
              <div className="flex items-start justify-between gap-2">
                <div className="grid gap-0.5">
                  <span className="flex items-center gap-2 text-sm font-semibold">{t.name}{current === id && <Badge variant="muted"><Check size={10} weight="bold" />Default</Badge>}</span>
                  <span className="text-[13px] text-muted-foreground">{t.description}</span>
                </div>
              </div>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" className="flex-1" disabled={current === id} onClick={() => setOnboarding({ template: id })}>Set as default</Button>
                <Button size="sm" className="flex-1" disabled={!!busy} onClick={async () => {
                  setBusy(id);
                  const sp = await sampleProject({ template: id, ratio, brand });
                  addProject(sp); router.push(`/editor?id=${sp.id}`);
                }}>{busy === id ? "Opening…" : "Try it"}</Button>
              </div>
            </div>
          );
        })}
      </div>
    </>
  );
}
