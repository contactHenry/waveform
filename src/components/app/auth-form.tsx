"use client";
import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Logo } from "@/components/brand/logo";
import { GoogleIcon } from "@/components/brand/platform-icons";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";
import { ArrowRight, Check, Subtitles, Sparkle, Eye } from "@/components/icons";
import { useStore } from "@/lib/store";
import { AudiogramCanvas } from "./audiogram";
import { baseProject } from "@/lib/project";

function LoopingPreview() {
  const [t, setT] = React.useState(6);
  React.useEffect(() => {
    let raf = 0; const start = performance.now();
    const loop = (now: number) => { setT(6 + (((now - start) / 1000) % 30)); raf = requestAnimationFrame(loop); };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);
  const p = React.useMemo(() => {
    const x = baseProject({ template: "signal" });
    x.waveform.color = "#ff4f1a";
    return x;
  }, []);
  return <AudiogramCanvas project={p} brand={{ showName: "The Long Signal", handle: "@longsignal", color: "#ff4f1a", font: "DM Sans", captionStyle: "karaoke" }} t={t} level={0.5 + 0.5 * Math.abs(Math.sin(t * 3))} />;
}

export function AuthForm({ mode }: { mode: "signup" | "login" }) {
  const router = useRouter();
  const signUp = useStore((s) => s.signUp);
  const onboarded = useStore((s) => s.onboarding.done);
  const [email, setEmail] = React.useState("");
  const [pw, setPw] = React.useState("");
  const [show, setShow] = React.useState(false);
  const [touched, setTouched] = React.useState(false);
  const emailErr = touched && !/^\S+@\S+\.\S+$/.test(email) ? "Enter a valid email, like you@show.fm" : undefined;
  const pwErr = touched && mode === "signup" && pw.length < 8 ? "Use at least 8 characters." : undefined;
  const go = () => router.push(onboarded ? "/home" : "/onboarding");
  const submit = (e: React.FormEvent) => {
    e.preventDefault(); setTouched(true);
    if (!/^\S+@\S+\.\S+$/.test(email) || (mode === "signup" && pw.length < 8) || !pw) return;
    signUp(email); go();
  };
  return (
    <div className="grid min-h-dvh lg:grid-cols-[minmax(0,640px)_1fr]">
      <div className="flex flex-col px-8 py-8 sm:px-12">
        <Link href="/" className="w-fit"><Logo /></Link>
        <div className="mx-auto flex w-full max-w-[400px] flex-1 flex-col justify-center gap-4 py-12">
          {mode === "signup" && (
            <span className="inline-flex w-fit items-center gap-2 rounded-full border bg-background py-1 pl-1 pr-3 text-xs text-muted-foreground">
              <span className="rounded-full bg-brand-muted px-2 py-0.5 font-medium text-brand">New</span>Captions sync word by word
            </span>
          )}
          <div className="grid gap-1.5">
            <h1 className="text-[28px] font-semibold tracking-[-0.02em]">{mode === "signup" ? "Create your account" : "Welcome back"}</h1>
            <p className="text-sm text-muted-foreground">{mode === "signup" ? "Free forever for 5 exports a month. No credit card." : "Log in to keep editing your clips."}</p>
          </div>
          <Button variant="outline" size="lg" className="mt-2 w-full" onClick={() => { signUp("ada@thelongsignal.fm", "Ada Okafor"); go(); }}>
            <GoogleIcon size={18} />Continue with Google
          </Button>
          <div className="flex items-center gap-3 text-xs text-muted-foreground"><span className="h-px flex-1 bg-border" />or<span className="h-px flex-1 bg-border" /></div>
          <form className="grid gap-4" onSubmit={submit} noValidate>
            <Field label="Email" htmlFor="email" error={emailErr}>
              <Input id="email" type="email" autoComplete="email" placeholder="you@show.fm" value={email} aria-invalid={!!emailErr} onChange={(e) => setEmail(e.target.value)} onBlur={() => email && setTouched(true)} />
            </Field>
            <Field label="Password" htmlFor="pw" error={pwErr} helper={mode === "signup" ? "At least 8 characters." : undefined}>
              <div className="relative">
                <Input id="pw" type={show ? "text" : "password"} autoComplete={mode === "signup" ? "new-password" : "current-password"} value={pw} aria-invalid={!!pwErr} onChange={(e) => setPw(e.target.value)} className="pr-10" />
                <button type="button" onClick={() => setShow(!show)} aria-label={show ? "Hide password" : "Show password"} className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-muted-foreground hover:text-foreground"><Eye size={16} /></button>
              </div>
            </Field>
            <Button type="submit" size="lg" className="group mt-1 w-full">
              {mode === "signup" ? "Create free account" : "Log in"}
              <ArrowRight weight="bold" className="transition-transform group-hover:translate-x-0.5" />
            </Button>
          </form>
          <p className="text-xs text-muted-foreground">
            {mode === "signup" ? <>By continuing you agree to the Terms and Privacy Policy. In this preview your account and audio stay on this device.</> : <>Preview accounts live on this device only.</>}
          </p>
        </div>
        <p className="text-sm text-muted-foreground">
          {mode === "signup" ? <>Already have an account? <Link href="/login" className="font-medium text-foreground underline-offset-4 hover:underline">Log in</Link></>
            : <>New to WaveForm? <Link href="/signup" className="font-medium text-foreground underline-offset-4 hover:underline">Create an account</Link></>}
        </p>
      </div>
      <div className="hidden p-6 lg:block">
        <div className="relative flex h-full flex-col items-center justify-center gap-8 overflow-hidden rounded-3xl bg-muted px-10">
          <div className="relative h-[560px] w-[315px]">
            <div className="size-full overflow-hidden rounded-2xl shadow-lg"><LoopingPreview /></div>
            <Float className="-right-44 top-16" icon={<span className="grid size-7 place-items-center rounded-full bg-success-muted"><Check size={14} weight="bold" className="text-success" /></span>} title="3 clips ready to post" sub="9:16 · 1:1 · 16:9 · MP4" delay="0s" />
            <Float className="-left-40 top-40" icon={<span className="grid size-6 place-items-center rounded-full bg-muted"><Sparkle size={12} weight="fill" /></span>} title="Quotable moment · 12:04" pill delay="1.2s" />
            <Float className="-left-48 bottom-24" icon={<span className="grid size-6 place-items-center rounded-full bg-brand-muted"><Subtitles size={12} weight="fill" className="text-brand" /></span>} title="Captions synced word by word" pill delay="2.4s" />
          </div>
          <div className="grid max-w-md gap-2 text-center">
            <h2 className="text-2xl font-semibold tracking-tight">From upload to post in under two minutes.</h2>
            <p className="text-sm text-muted-foreground">Trim, caption and export 9:16, 1:1 and 16:9 — all from your browser.</p>
          </div>
        </div>
      </div>
    </div>
  );
}

function Float({ className, icon, title, sub, pill, delay }: { className: string; icon: React.ReactNode; title: string; sub?: string; pill?: boolean; delay: string }) {
  return (
    <div className={`absolute flex animate-float items-center gap-2.5 border bg-popover shadow-lg ${pill ? "rounded-full py-2 pl-2 pr-3.5" : "rounded-xl py-2.5 pl-2.5 pr-4"} ${className}`} style={{ animationDelay: delay }}>
      {icon}
      <div className="grid"><span className={pill ? "text-[13px] font-medium" : "text-sm font-medium"}>{title}</span>{sub && <span className="font-mono text-[11px] text-muted-foreground">{sub}</span>}</div>
    </div>
  );
}
