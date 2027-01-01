"use client";
import Link from "next/link";
import { Logo } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import { LivePreview } from "@/components/app/landing-preview";
import { PLATFORMS, PlatformTile } from "@/components/brand/platform-icons";
import { ArrowRight, Scissors, Subtitles, Palette, DownloadSimple, LockSimple, Lightning } from "@/components/icons";

const FEATURES = [
  { icon: Scissors, title: "Trim to the moment", body: "Drag handles on a real waveform, snap to the playhead, and loop the clip until it lands." },
  { icon: Subtitles, title: "Captions that pop", body: "Karaoke highlights word by word. Paste your transcript and fine-tune each line." },
  { icon: Palette, title: "Your brand, every time", body: "Artwork, colour, handle and caption font apply to every clip automatically." },
  { icon: DownloadSimple, title: "Real MP4 export", body: "H.264 video with AAC audio in 9:16, 1:1 or 16:9 — ready for every platform." },
];

export default function Landing() {
  return (
    <div className="min-h-dvh">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-6 py-5">
        <Logo />
        <nav className="flex items-center gap-2">
          <Button asChild variant="ghost"><Link href="/login">Log in</Link></Button>
          <Button asChild><Link href="/signup">Start free</Link></Button>
        </nav>
      </header>

      <section className="mx-auto grid max-w-6xl items-center gap-12 px-6 pb-20 pt-10 lg:grid-cols-[1fr_440px]">
        <div className="grid gap-6">
          <span className="inline-flex w-fit items-center gap-2 rounded-full border py-1 pl-1 pr-3 text-xs text-muted-foreground">
            <span className="rounded-full bg-brand-muted px-2 py-0.5 font-medium text-brand">For podcasters & musicians</span>Free for 5 clips a month
          </span>
          <h1 className="text-5xl font-semibold leading-[1.05] tracking-[-0.035em] sm:text-6xl">
            Turn your best minute of audio into a clip people <span className="text-brand">stop scrolling</span> for.
          </h1>
          <p className="max-w-xl text-lg text-muted-foreground">Upload an episode, trim the moment, style the waveform and captions, and export an MP4 for TikTok, Reels, Shorts and more — all in your browser.</p>
          <div className="flex flex-wrap gap-3">
            <Button asChild size="xl" className="group"><Link href="/signup">Make your first clip<ArrowRight weight="bold" className="transition-transform group-hover:translate-x-0.5" /></Link></Button>
            <Button asChild size="xl" variant="outline"><Link href="/login">I have an account</Link></Button>
          </div>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-3 pt-2 text-sm text-muted-foreground">
            <span className="flex items-center gap-2"><LockSimple size={16} />Private by default — you choose what to share</span>
            <span className="flex items-center gap-2"><Lightning size={16} />Upload to post in about two minutes</span>
          </div>
        </div>
        <div className="relative mx-auto h-[640px] w-[360px]">
          <div className="absolute -inset-6 rounded-[32px] bg-muted" aria-hidden />
          <div className="relative size-full overflow-hidden rounded-2xl shadow-lg"><LivePreview /></div>
        </div>
      </section>

      <section className="border-y bg-muted/50">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-center gap-x-8 gap-y-4 px-6 py-6 text-sm text-muted-foreground">
          <span>Export-ready for</span>
          {PLATFORMS.map((p) => <span key={p.id} className="flex items-center gap-2 font-medium text-foreground"><PlatformTile Icon={p.Icon} size={28} />{p.name}</span>)}
        </div>
      </section>

      <section className="mx-auto grid max-w-6xl gap-10 px-6 py-20">
        <div className="grid max-w-2xl gap-3">
          <h2 className="text-3xl font-semibold tracking-tight">Everything a clip needs. Nothing it doesn’t.</h2>
          <p className="text-muted-foreground">One focused editor: trim, waveform, captions, background, format and brand — with a live preview rendered by the same engine as your export.</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {FEATURES.map(({ icon: I, title, body }) => (
            <div key={title} className="grid content-start gap-3 rounded-xl border p-5">
              <span className="grid size-10 place-items-center rounded-lg bg-muted"><I size={22} weight="duotone" /></span>
              <h3 className="font-semibold">{title}</h3>
              <p className="text-sm text-muted-foreground">{body}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-6 pb-20">
        <div className="grid gap-6 rounded-3xl bg-neutral-950 p-8 text-white sm:p-12 lg:grid-cols-[1fr_auto]">
          <div className="grid content-center gap-4">
            <h2 className="text-3xl font-semibold tracking-tight">Four looks, endless clips.</h2>
            <p className="max-w-md text-white/65">Signal, Studio, Paper and Neon are tuned for contrast on small screens. Your brand colour and artwork sit on top.</p>
            <Button asChild variant="brand" size="lg" className="w-fit"><Link href="/signup">Try every template free</Link></Button>
          </div>
          <div className="flex gap-4">
            {(["studio", "paper", "neon"] as const).map((t, i) => (
              <div key={t} className="h-[300px] w-[168px] overflow-hidden rounded-xl"><LivePreview template={t} offset={i * 7} style={i === 1 ? "bars" : i === 2 ? "dots" : "mirror"} /></div>
            ))}
          </div>
        </div>
      </section>

      <footer className="border-t">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-6 py-8 text-sm text-muted-foreground">
          <Logo size={24} />
          <span>Made for creators who’d rather be recording.</span>
        </div>
      </footer>
    </div>
  );
}
