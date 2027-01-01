"use client";
import { useStore } from "@/lib/store";
import { PageHeader } from "@/components/app/sidebar";
import { Card, CardHeader } from "@/components/ui/misc";
import { Field, Input, NativeSelect } from "@/components/ui/input";
import { ArtworkPicker, CaptionStylePicker, ColorSwatches } from "@/components/app/brand-controls";
import { AudiogramCanvas } from "@/components/app/audiogram";
import { baseProject } from "@/lib/project";
import type { BrandKit } from "@/lib/types";

export default function BrandPage() {
  const brand = useStore((s) => s.brand);
  const setBrand = useStore((s) => s.setBrand);
  const tpl = useStore((s) => s.onboarding.template);
  const preview = baseProject({ template: tpl, brand });
  preview.captions.style = brand.captionStyle;
  return (
    <>
      <PageHeader title="Brand kit" description="Applied to every new clip. Changes save to your account automatically." />
      <div className="grid items-start gap-6 lg:grid-cols-[1fr_360px]">
        <div className="grid gap-6">
          <Card>
            <CardHeader title="Identity" description="How your show appears in the audiogram header and footer." />
            <div className="grid gap-5 px-6 pb-6">
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Show name" htmlFor="show"><Input id="show" value={brand.showName} onChange={(e) => setBrand({ showName: e.target.value })} placeholder="The Long Signal" /></Field>
                <Field label="Handle" htmlFor="handle" helper="Shown in the footer of every clip."><Input id="handle" value={brand.handle} onChange={(e) => setBrand({ handle: e.target.value })} placeholder="@longsignal" /></Field>
              </div>
              <Field label="Show artwork"><ArtworkPicker value={brand.artwork} onChange={(artwork) => setBrand({ artwork })} /></Field>
            </div>
          </Card>
          <Card>
            <CardHeader title="Look" description="Your colour drives waveforms and highlighted words." />
            <div className="grid gap-6 px-6 pb-6">
              <Field label="Brand colour"><ColorSwatches value={brand.color} onChange={(color) => setBrand({ color })} /></Field>
              <Field label="Caption style"><CaptionStylePicker value={brand.captionStyle} onChange={(captionStyle) => setBrand({ captionStyle })} /></Field>
              <Field label="Caption font" htmlFor="font">
                <NativeSelect id="font" value={brand.font} onChange={(e) => setBrand({ font: e.target.value as BrandKit["font"] })}>
                  <option>DM Sans</option><option value="Georgia">Georgia (serif)</option><option>DM Mono</option>
                </NativeSelect>
              </Field>
            </div>
          </Card>
        </div>
        <div className="sticky top-8 grid gap-3 rounded-3xl bg-muted p-5">
          <span className="mx-auto inline-flex items-center gap-1.5 rounded-full border bg-background px-2.5 py-1 text-xs font-medium"><span className="size-1.5 rounded-full bg-success" />Live preview</span>
          <div className="mx-auto h-[520px] w-full overflow-hidden rounded-xl"><AudiogramCanvas project={preview} brand={brand} t={14} /></div>
        </div>
      </div>
    </>
  );
}
