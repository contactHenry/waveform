"use client";
import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Logo } from "@/components/brand/logo";
import { GoogleIcon } from "@/components/brand/platform-icons";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";
import { ArrowRight, Check, Subtitles, Sparkle, Eye, EnvelopeSimple } from "@/components/icons";
import { supabase, authRedirect, SUPABASE_URL, SUPABASE_KEY } from "@/lib/supabase";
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

type Mode = "signup" | "login" | "forgot" | "reset";
const EMAIL_RE = /^\S+@\S+\.\S+$/;

/** Supabase errors, in words a creator can act on. */
function friendly(msg: string) {
  const m = msg.toLowerCase();
  if (m.includes("invalid login")) return "That email and password don’t match. Try again or reset your password.";
  if (m.includes("already registered") || m.includes("already been registered")) return "There’s already an account with this email. Log in instead.";
  if (m.includes("not confirmed")) return "Confirm your email first — check your inbox for the link we sent.";
  if (m.includes("rate limit") || m.includes("too many") || m.includes("security purposes")) return "Too many attempts. Wait a minute, then try again.";
  if (m.includes("password") && (m.includes("6") || m.includes("weak") || m.includes("short"))) return "Choose a stronger password: at least 8 characters.";
  if (m.includes("same password") || m.includes("different from the old")) return "Choose a password you haven’t used before.";
  if (m.includes("failed to fetch") || m.includes("network")) return "Can’t reach WaveForm right now. Check your connection and try again.";
  return msg;
}

const COPY: Record<Mode, { title: string; sub: string; cta: string }> = {
  signup: { title: "Create your account", sub: "Free forever for 5 exports a month. No credit card.", cta: "Create free account" },
  login: { title: "Welcome back", sub: "Log in to keep editing your clips.", cta: "Log in" },
  forgot: { title: "Reset your password", sub: "Enter your account email and we’ll send you a link to choose a new password.", cta: "Send reset link" },
  reset: { title: "Choose a new password", sub: "Use at least 8 characters. You’ll stay signed in on this device.", cta: "Save new password" },
};

export function AuthForm({ mode }: { mode: Mode }) {
  const router = useRouter();
  const user = useStore((s) => s.user);
  const hydrated = useStore((s) => s.hydrated);
  const onboarded = useStore((s) => s.onboarding.done);
  const [email, setEmail] = React.useState("");
  const [pw, setPw] = React.useState("");
  const [show, setShow] = React.useState(false);
  const [touched, setTouched] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [sent, setSent] = React.useState<null | "confirm" | "reset">(null);
  const [google, setGoogle] = React.useState(false);
  const needsEmail = mode !== "reset", needsPw = mode !== "forgot", strictPw = mode === "signup" || mode === "reset";
  const emailErr = touched && needsEmail && !EMAIL_RE.test(email) ? "Enter a valid email, like you@show.fm" : undefined;
  const pwErr = touched && needsPw && (strictPw ? pw.length < 8 : !pw) ? (strictPw ? "Use at least 8 characters." : "Enter your password.") : undefined;

  // Signed in (now or already): continue into the app. The reset page stays until the new password is saved.
  React.useEffect(() => {
    if (mode !== "reset" && hydrated && user?.id) router.replace(onboarded ? "/home" : "/onboarding");
  }, [mode, hydrated, user?.id, onboarded, router]);

  // Show "Continue with Google" only once Google sign-in is switched on for this project.
  React.useEffect(() => {
    if (mode !== "signup" && mode !== "login") return;
    fetch(`${SUPABASE_URL}/auth/v1/settings`, { headers: { apikey: SUPABASE_KEY } }).then((r) => r.json()).then((s) => setGoogle(!!s?.external?.google)).catch(() => {});
  }, [mode]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setTouched(true); setError(null);
    if ((needsEmail && !EMAIL_RE.test(email)) || (needsPw && (strictPw ? pw.length < 8 : !pw))) return;
    setBusy(true);
    try {
      if (mode === "signup") {
        const name = email.split("@")[0].replace(/[._-]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
        const { data, error } = await supabase.auth.signUp({ email, password: pw, options: { emailRedirectTo: authRedirect("/home/"), data: { full_name: name } } });
        if (error) throw error;
        if (data.user && (data.user.identities?.length ?? 0) === 0) throw new Error("User already registered");
        if (!data.session) setSent("confirm");
      } else if (mode === "login") {
        const { error } = await supabase.auth.signInWithPassword({ email, password: pw });
        if (error) throw error;
      } else if (mode === "forgot") {
        const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: authRedirect("/reset-password/") });
        if (error) throw error;
        setSent("reset");
      } else {
        const { data } = await supabase.auth.getSession();
        if (!data.session) throw new Error("This reset link has expired. Request a new one from the log-in page.");
        const { error } = await supabase.auth.updateUser({ password: pw });
        if (error) throw error;
        router.replace("/home");
      }
    } catch (err) {
      setError(friendly(err instanceof Error ? err.message : String(err)));
    } finally { setBusy(false); }
  };

  const resend = async () => {
    setBusy(true); setError(null);
    const { error } = sent === "confirm"
      ? await supabase.auth.resend({ type: "signup", email, options: { emailRedirectTo: authRedirect("/home/") } })
      : await supabase.auth.resetPasswordForEmail(email, { redirectTo: authRedirect("/reset-password/") });
    setBusy(false);
    setError(error ? friendly(error.message) : null);
  };

  const withGoogle = async () => {
    setError(null);
    const { error } = await supabase.auth.signInWithOAuth({ provider: "google", options: { redirectTo: authRedirect("/home/") } });
    if (error) setError(friendly(error.message));
  };

  const c = COPY[mode];
  return (
    <div className="grid min-h-dvh lg:grid-cols-[minmax(0,640px)_1fr]">
      <div className="flex flex-col px-8 py-8 sm:px-12">
        <Link href="/" className="w-fit"><Logo /></Link>
        <div className="mx-auto flex w-full max-w-[400px] flex-1 flex-col justify-center gap-4 py-12">
          {sent ? (
            <div className="grid gap-4" role="status">
              <span className="grid size-11 place-items-center rounded-full bg-brand-muted"><EnvelopeSimple size={20} className="text-brand" /></span>
              <div className="grid gap-1.5">
                <h1 className="text-[28px] font-semibold tracking-[-0.02em]">Check your email</h1>
                <p className="text-sm text-muted-foreground">
                  {sent === "confirm" ? <>We sent a confirmation link to <span className="font-medium text-foreground">{email}</span>. Open it to finish creating your account.</>
                    : <>If there’s an account for <span className="font-medium text-foreground">{email}</span>, a link to choose a new password is on its way.</>}
                </p>
              </div>
              {error && <p className="text-sm text-destructive" role="alert">{error}</p>}
              <div className="flex flex-wrap gap-2">
                <Button variant="outline" onClick={resend} disabled={busy}>{busy ? "Sending…" : "Send it again"}</Button>
                <Button variant="ghost" onClick={() => { setSent(null); setPw(""); }}>Use a different email</Button>
              </div>
              <p className="text-xs text-muted-foreground">Can’t find it? Check your spam folder. Links expire after an hour.</p>
            </div>
          ) : (<>
          {mode === "signup" && (
            <span className="inline-flex w-fit items-center gap-2 rounded-full border bg-background py-1 pl-1 pr-3 text-xs text-muted-foreground">
              <span className="rounded-full bg-brand-muted px-2 py-0.5 font-medium text-brand">New</span>Captions sync word by word
            </span>
          )}
          <div className="grid gap-1.5">
            <h1 className="text-[28px] font-semibold tracking-[-0.02em]">{c.title}</h1>
            <p className="text-sm text-muted-foreground">{c.sub}</p>
          </div>
          {google && (mode === "signup" || mode === "login") && (<>
            <Button variant="outline" size="lg" className="mt-2 w-full" onClick={withGoogle}>
              <GoogleIcon size={18} />Continue with Google
            </Button>
            <div className="flex items-center gap-3 text-xs text-muted-foreground"><span className="h-px flex-1 bg-border" />or<span className="h-px flex-1 bg-border" /></div>
          </>)}
          <form className="grid gap-4" onSubmit={submit} noValidate>
            {needsEmail && (
              <Field label="Email" htmlFor="email" error={emailErr}>
                <Input id="email" type="email" autoComplete="email" placeholder="you@show.fm" value={email} aria-invalid={!!emailErr} onChange={(e) => setEmail(e.target.value)} onBlur={() => email && setTouched(true)} />
              </Field>
            )}
            {needsPw && (
              <Field label={mode === "reset" ? "New password" : "Password"} htmlFor="pw" error={pwErr} helper={strictPw ? "At least 8 characters." : undefined}>
                <div className="relative">
                  <Input id="pw" type={show ? "text" : "password"} autoComplete={mode === "login" ? "current-password" : "new-password"} value={pw} aria-invalid={!!pwErr} onChange={(e) => setPw(e.target.value)} className="pr-10" />
                  <button type="button" onClick={() => setShow(!show)} aria-label={show ? "Hide password" : "Show password"} className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-muted-foreground hover:text-foreground"><Eye size={16} /></button>
                </div>
              </Field>
            )}
            {mode === "login" && <Link href="/forgot-password" className="-mt-2 w-fit text-xs text-muted-foreground underline-offset-4 hover:text-foreground hover:underline">Forgot password?</Link>}
            {error && <p className="text-sm text-destructive" role="alert">{error}</p>}
            <Button type="submit" size="lg" className="group mt-1 w-full" disabled={busy}>
              {busy ? "Please wait…" : c.cta}
              {!busy && <ArrowRight weight="bold" className="transition-transform group-hover:translate-x-0.5" />}
            </Button>
          </form>
          {mode === "signup" && <p className="text-xs text-muted-foreground">By continuing you agree to the Terms and Privacy Policy. Your clips and audio are saved privately to your account.</p>}
          </>)}
        </div>
        <p className="text-sm text-muted-foreground">
          {mode === "signup" ? <>Already have an account? <Link href="/login" className="font-medium text-foreground underline-offset-4 hover:underline">Log in</Link></>
            : mode === "login" ? <>New to WaveForm? <Link href="/signup" className="font-medium text-foreground underline-offset-4 hover:underline">Create an account</Link></>
            : <>Remembered it? <Link href="/login" className="font-medium text-foreground underline-offset-4 hover:underline">Back to log in</Link></>}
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
