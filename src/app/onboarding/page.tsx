"use client";
import * as React from "react";
import { useRouter } from "next/navigation";
import { Logo } from "@/components/brand/logo";
import { PLATFORMS, PlatformTile, type PlatformId } from "@/components/brand/platform-icons";
import { Button } from "@/components/ui/button";
import { Field, Input, NativeSelect } from "@/components/ui/input";
import { Microphone, MusicNotes, BookOpen, Radio, Sparkle, Check, CaretLeft, ArrowRight, type Icon } from "@/components/icons";
import { useStore } from "@/lib/store";
import { FullPageSpinner, useGuard } from "@/components/app/guard";
import { ArtworkPicker, CaptionStylePicker, ColorSwatches } from "@/components/app/brand-controls";
import { AudiogramCanvas } from "@/components/app/audiogram";
import { baseProject } from "@/lib/project";
import type { BrandKit } from "@/lib/types";
import { cn } from "@/lib/utils";

const TYPES: { id: string; label: string; hint: string; icon: Icon }[] = [
  { id: "podcast", label: "Podcast", hint: "Interviews, shows", icon: Microphone },
  { id: "music", label: "Music", hint: "Songs, previews, drops", icon: MusicNotes },
  { id: "audiobook", label: "Audiobook / narration", hint: "Chapters & readings", icon: BookOpen },
  { id: "radio", label: "Radio & news", hint: "Segments, bulletins", icon: Radio },
  { id: "other", label: "Something else", hint: "Courses, sermons, memos", icon: Sparkle },
];

export default function Onboarding() {
  const ok = useGuard({ needOnboarding: false });
  const router = useRouter();
  const ob = useStore((s) => s.onboarding);
  const setOb = useStore((s) => s.setOnboarding);
  const brand = useStore((s) => s.brand);
  const setBrand = useStore((s) => s.setBrand);
  const [step, setStep] = React.useState<1 | 2>(1);
  if (!ok) return <FullPageSpinner />;
  const togglePlatform = (id: PlatformId) => setOb({ platforms: ob.platforms.includes(id) ? ob.platforms.filter((x) => x !== id) : [...ob.platforms, id] });
  const finish = () => { setOb({ done: true }); router.push("/home"); };
  const preview = baseProject({ template: ob.template, brand });
  preview.captions.style = brand.captionStyle;

  return (
    <div className="min-h-dvh bg-background">
      <header className="flex items-center justify-between px-8 py-6">
        <Logo />
        <div className="flex items-center gap-3">
          <div className="flex gap-1.5" aria-hidden>{[1, 2].map((i) => <span key={i} className={cn("h-1 w-10 rounded-full transition-colors", i <= step ? "bg-primary" : "bg-border")} />)}</div>
          <span className="text-xs font-medium text-muted-foreground">Step {step} of 2</span>
        </div>
      </header>
      <main className="mx-auto max-w-[1040px] px-6 pb-16">
        {step === 1 ? (
          <div className="mx-auto grid max-w-[760px] gap-8 rounded-2xl border bg-card p-8 shadow-xs sm:p-10">
            <div className="grid gap-1.5">
              <h1 className="text-[28px] font-semibold tracking-[-0.02em]">What are you making clips of?</h1>
              <p className="text-sm text-muted-foreground">We’ll pick a starting template and caption style for you. You can change everything later.</p>
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3" role="radiogroup" aria-label="Content type">
              {TYPES.map(({ id, label, hint, icon: I }) => {
                const on = ob.contentType === id;
                return (
                  <button key={id} role="radio" aria-checked={on} onClick={() => setOb({ contentType: id, template: id === "music" ? "neon" : id === "audiobook" ? "paper" : id === "radio" ? "studio" : "signal" })}
                    className={cn("relative grid gap-3 rounded-xl border p-4 text-left transition-colors", on ? "border-ring bg-accent ring-1 ring-ring" : "hover:bg-accent/50")}>
                    <I size={22} weight={on ? "duotone" : "regular"} />
                    <span className="grid gap-0.5"><span className="text-sm font-medium">{label}</span><span className="text-xs text-muted-foreground">{hint}</span></span>
                    {on && <span className="absolute right-3 top-3 grid size-5 place-items-center rounded-full bg-primary text-primary-foreground"><Check size={12} weight="bold" /></span>}
                  </button>
                );
              })}
            </div>
            <div className="grid gap-3">
              <p className="text-sm font-medium">Where do you post? <span className="font-normal text-muted-foreground">Pick all that apply</span></p>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                {PLATFORMS.map((p) => {
                  const on = ob.platforms.includes(p.id);
                  return (
                    <button key={p.id} aria-pressed={on} onClick={() => togglePlatform(p.id)}
                      className={cn("flex h-11 items-center gap-2.5 rounded-lg border pl-2 pr-3 text-sm font-medium transition-colors", on ? "border-ring bg-accent ring-[0.5px] ring-ring" : "bg-background shadow-xs hover:bg-accent/50")}>
                      <PlatformTile Icon={p.Icon} size={28} />
                      <span className="flex-1 text-left">{p.name}</span>
                      <span className={cn("grid size-[18px] place-items-center rounded-full transition-colors", on ? "bg-primary text-primary-foreground" : "border-[1.5px] border-input")}>{on && <Check size={11} weight="bold" />}</span>
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Show / artist name" htmlFor="sn"><Input id="sn" value={brand.showName} onChange={(e) => setBrand({ showName: e.target.value })} placeholder="The Long Signal" /></Field>
              <Field label="Social handle (optional)" htmlFor="hd"><Input id="hd" value={brand.handle} onChange={(e) => setBrand({ handle: e.target.value })} placeholder="@longsignal" /></Field>
            </div>
            <div className="flex items-center justify-between">
              <Button variant="ghost" onClick={finish}>Skip for now</Button>
              <Button onClick={() => setStep(2)} className="group">Continue<ArrowRight weight="bold" className="transition-transform group-hover:translate-x-0.5" /></Button>
            </div>
          </div>
        ) : (
          <div className="grid gap-10 rounded-2xl border bg-card p-8 shadow-xs sm:p-10 lg:grid-cols-[1fr_400px]">
            <div className="grid content-start gap-6">
              <div className="grid gap-1.5">
                <h1 className="text-[28px] font-semibold tracking-[-0.02em]">Make it look like you</h1>
                <p className="text-sm text-muted-foreground">Your brand kit is applied to every clip automatically. Fine-tune it anytime in Brand kit.</p>
              </div>
              <Field label="Show artwork"><ArtworkPicker value={brand.artwork} onChange={(artwork) => setBrand({ artwork })} /></Field>
              <Field label="Brand colour" helper="Used for waveforms and highlighted words."><ColorSwatches value={brand.color} onChange={(color) => setBrand({ color })} /></Field>
              <Field label="Caption style"><CaptionStylePicker value={brand.captionStyle} onChange={(captionStyle) => setBrand({ captionStyle })} /></Field>
              <Field label="Caption font" htmlFor="font">
                <NativeSelect id="font" value={brand.font} onChange={(e) => setBrand({ font: e.target.value as BrandKit["font"] })}>
                  <option>DM Sans</option><option value="Georgia">Georgia (serif)</option><option>DM Mono</option>
                </NativeSelect>
              </Field>
              <div className="flex items-center justify-between pt-2">
                <Button variant="ghost" onClick={() => setStep(1)}><CaretLeft />Back</Button>
                <div className="flex gap-2"><Button variant="outline" onClick={finish}>Skip for now</Button><Button onClick={finish}><Check weight="bold" />Finish setup</Button></div>
              </div>
            </div>
            <div className="grid content-center justify-items-center gap-3 rounded-3xl bg-muted p-6">
              <span className="inline-flex items-center gap-1.5 rounded-full border bg-background px-2.5 py-1 text-xs font-medium"><span className="size-1.5 rounded-full bg-success" />Live preview</span>
              <div className="h-[480px] w-full overflow-hidden rounded-xl"><AudiogramCanvas project={preview} brand={brand} t={14} /></div>
              <p className="text-xs text-muted-foreground">Updates as you choose. Change it anytime in Brand kit.</p>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
