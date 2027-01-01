"use client";
import * as React from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useStore, FREE_EXPORTS } from "@/lib/store";
import { PageHeader } from "@/components/app/sidebar";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, Badge, Segmented } from "@/components/ui/misc";
import { Field, Input, NativeSelect, Textarea } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogClose, DialogTrigger } from "@/components/ui/dialog";
import { Check, Clock, LinkSimple, LockSimple, Trash, UploadSimple, Sparkle } from "@/components/icons";
import { PLATFORMS, PlatformTile, type PlatformId } from "@/components/brand/platform-icons";
import { imageFileToDataUrl } from "@/lib/image";
import { UserAvatar } from "@/components/app/user-avatar";
import { supabase, authRedirect } from "@/lib/supabase";
import { deleteMyAccount } from "@/lib/account";
import { cn } from "@/lib/utils";
import type { Ratio } from "@/lib/types";

const TABS = [
  { id: "profile", label: "Profile" },
  { id: "billing", label: "Plan & billing" },
  { id: "notifications", label: "Notifications" },
  { id: "accounts", label: "Connected accounts" },
] as const;

export function SettingsPage() {
  const { tab } = useParams<{ tab: string }>();
  const active = TABS.some((t) => t.id === tab) ? tab : "profile";
  return (
    <>
      <PageHeader title="Settings" />
      <nav className="-mt-2 flex gap-6 border-b" aria-label="Settings sections">
        {TABS.map((t) => (
          <Link key={t.id} href={`/settings/${t.id}`} aria-current={active === t.id ? "page" : undefined}
            className={cn("-mb-px border-b-2 pb-3 text-sm font-medium transition-colors", active === t.id ? "border-foreground text-foreground" : "border-transparent text-muted-foreground hover:text-foreground")}>
            {t.label}
          </Link>
        ))}
      </nav>
      {active === "profile" && <Profile />}
      {active === "billing" && <Billing />}
      {active === "notifications" && <Notifications />}
      {active === "accounts" && <Accounts />}
    </>
  );
}

function Row({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-6 border-t px-6 py-4">
      <div className="grid flex-1 gap-0.5"><span className="text-sm font-medium">{label}</span>{hint && <span className="text-[13px] text-muted-foreground">{hint}</span>}</div>
      {children}
    </div>
  );
}

function Profile() {
  const router = useRouter();
  const user = useStore((s) => s.user)!;
  const brand = useStore((s) => s.brand);
  const settings = useStore((s) => s.settings);
  const updateUser = useStore((s) => s.updateUser);
  const setBrand = useStore((s) => s.setBrand);
  const setSettings = useStore((s) => s.setSettings);
  const [note, setNote] = React.useState<string | null>(null);
  const [deleting, setDeleting] = React.useState(false);
  const [deleteErr, setDeleteErr] = React.useState<string | null>(null);
  const [form, setForm] = React.useState({ name: user.name, email: user.email, bio: user.bio, showName: brand.showName, handle: brand.handle });
  const [saved, setSaved] = React.useState(false);
  const fileRef = React.useRef<HTMLInputElement>(null);
  const dirty = form.name !== user.name || form.email !== user.email || form.bio !== user.bio || form.showName !== brand.showName || form.handle !== brand.handle;
  const emailOk = /^\S+@\S+\.\S+$/.test(form.email);
  const save = async () => {
    setNote(null);
    updateUser({ name: form.name.trim() || user.name, bio: form.bio });
    setBrand({ showName: form.showName, handle: form.handle });
    if (form.email.trim().toLowerCase() !== user.email.toLowerCase()) {
      // Supabase emails a confirmation link to the new address; the email changes once it's opened.
      const { error } = await supabase.auth.updateUser({ email: form.email.trim() }, { emailRedirectTo: authRedirect("/settings/profile/") });
      setNote(error ? `Couldn’t change your email: ${error.message}` : `Check ${form.email.trim()} for a link to confirm your new email. Until then you’ll keep logging in with ${user.email}.`);
      setForm((f) => ({ ...f, email: user.email }));
    }
    setSaved(true); setTimeout(() => setSaved(false), 2200);
  };
  const sendReset = async () => {
    const { error } = await supabase.auth.resetPasswordForEmail(user.email, { redirectTo: authRedirect("/reset-password/") });
    setNote(error ? `Couldn’t send the email: ${error.message}` : `We sent a link to ${user.email} to choose a new password.`);
  };
  return (
    <div className="grid gap-6">
      <Card>
        <CardHeader title="Public profile" description="Shown on shared review links and in the audiogram footer." />
        <div className="flex items-center gap-5 px-6 pb-5">
          <UserAvatar src={user.avatar} name={user.name} size={72} />
          <div className="grid gap-1.5">
            <span className="text-sm font-medium">Profile photo</span>
            <span className="text-[13px] text-muted-foreground">JPG or PNG, at least 400 × 400 px.</span>
            <div className="flex gap-2">
              <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={async (e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) updateUser({ avatar: await imageFileToDataUrl(f, 320) }); }} />
              <Button variant="outline" size="sm" onClick={() => fileRef.current?.click()}><UploadSimple />Upload new</Button>
              <Button variant="ghost" size="sm" onClick={() => updateUser({ avatar: "" })} disabled={!user.avatar}>Remove</Button>
            </div>
          </div>
        </div>
        <div className="grid gap-4 border-t px-6 py-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Full name" htmlFor="name"><Input id="name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
            <Field label="Show name" htmlFor="sn"><Input id="sn" value={form.showName} onChange={(e) => setForm({ ...form, showName: e.target.value })} placeholder="The Long Signal" /></Field>
            <Field label="Handle" htmlFor="h" helper="Used in captions and the audiogram footer."><Input id="h" value={form.handle} onChange={(e) => setForm({ ...form, handle: e.target.value })} placeholder="@longsignal" /></Field>
            <Field label="Email" htmlFor="em" error={emailOk ? undefined : "Enter a valid email, like you@show.fm"} helper="Used to log in. Changing it sends a confirmation link to the new address."><Input id="em" type="email" aria-invalid={!emailOk} value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></Field>
          </div>
          <Field label="Bio" htmlFor="bio"><Textarea id="bio" value={form.bio} onChange={(e) => setForm({ ...form, bio: e.target.value })} placeholder="What’s your show about?" /></Field>
        </div>
      </Card>
      <Card>
        <CardHeader title="Defaults for new clips" description="Applied when you start a project. You can change them per clip." />
        <Row label="Aspect ratio" hint="The format most of your clips are posted in.">
          <Segmented<Ratio> mono value={settings.defaultRatio} onChange={(defaultRatio) => setSettings({ defaultRatio })} options={[{ value: "9:16", label: "9:16" }, { value: "1:1", label: "1:1" }, { value: "16:9", label: "16:9" }]} />
        </Row>
        <Row label="Caption language" hint="Used for caption line breaks and punctuation.">
          <NativeSelect className="w-60" value={settings.language} onChange={(e) => setSettings({ language: e.target.value })}><option value="en-US">English (US)</option><option value="en-GB">English (UK)</option><option value="fr">French</option><option value="es">Spanish</option><option value="pt-BR">Portuguese (Brazil)</option></NativeSelect>
        </Row>
        <Row label="Time zone" hint="For scheduled posts and the weekly digest.">
          <NativeSelect className="w-60" value={settings.timezone} onChange={(e) => setSettings({ timezone: e.target.value })}><option value="Africa/Lagos">(GMT+1) Lagos</option><option value="Europe/London">(GMT+0) London</option><option value="America/New_York">(GMT−5) New York</option><option value="America/Los_Angeles">(GMT−8) Los Angeles</option></NativeSelect>
        </Row>
      </Card>
      <Card>
        <CardHeader title="Password" description="We’ll email you a secure link to choose a new password." />
        <div className="flex items-center gap-3 px-6 pb-5"><Button variant="outline" size="sm" onClick={sendReset}><LockSimple />Send password reset link</Button></div>
      </Card>
      {note && <p className="rounded-lg border bg-muted px-4 py-3 text-sm" role="status">{note}</p>}
      <div className="flex items-center gap-6 rounded-xl border bg-card px-6 py-5">
        <div className="grid flex-1 gap-0.5"><span className="text-sm font-medium">Delete account</span><span className="text-[13px] text-muted-foreground">Permanently deletes your account, clips, uploaded audio, exports and brand kit. This can’t be undone.</span></div>
        <Dialog>
          <DialogTrigger asChild><Button variant="destructive" size="sm"><Trash />Delete account</Button></DialogTrigger>
          <DialogContent title="Delete your account?" description="Your account, every clip, all uploaded audio and exports, and your brand kit will be deleted for good. Share links stop working.">
            <div className="flex justify-end gap-2">
              {deleteErr && <p className="mr-auto self-center text-sm text-destructive" role="alert">{deleteErr}</p>}
              <DialogClose asChild><Button variant="outline">Keep my account</Button></DialogClose>
              <Button variant="destructive" disabled={deleting} onClick={async () => {
                setDeleting(true); setDeleteErr(null);
                try { await deleteMyAccount(); router.push("/"); }
                catch (e) { setDeleteErr(e instanceof Error ? e.message : "Couldn’t delete your account. Try again."); setDeleting(false); }
              }}>{deleting ? "Deleting…" : "Delete everything"}</Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>
      <div className="sticky bottom-4 flex items-center justify-end gap-3">
        {saved && <span className="flex items-center gap-1.5 text-sm text-success"><Check size={14} weight="bold" />Saved</span>}
        <Button variant="ghost" disabled={!dirty} onClick={() => setForm({ name: user.name, email: user.email, bio: user.bio, showName: brand.showName, handle: brand.handle })}>Cancel</Button>
        <Button disabled={!dirty || !emailOk} onClick={save}>Save changes</Button>
      </div>
    </div>
  );
}


const PLANS = [
  { id: "free", name: "Free", price: "$0", per: "forever", blurb: "Try WaveForm on a few episodes.", features: ["5 exports a month", "1080p MP4", "4 templates", "Small watermark (also during trials)"] },
  { id: "creator", name: "Creator", price: "$12", per: "per month", blurb: "For weekly shows that post everywhere.", features: ["Unlimited exports", "4K, no watermark", "Brand kit & custom fonts", "AI-picked moments"], popular: true },
  { id: "studio", name: "Studio", price: "$39", per: "per month", blurb: "For networks and small teams.", features: ["Everything in Creator", "5 seats & shared brand kits", "Review links with comments", "Priority rendering"] },
];

function Billing() {
  const used = useStore((s) => s.exportsUsed);
  const plan = useStore((s) => s.plan);
  const [open, setOpen] = React.useState<string | null>(null);
  return (
    <div className="grid gap-6">
      <div className="grid gap-4 md:grid-cols-3">
        {PLANS.map((p) => (
          <Card key={p.id} className={cn("relative grid content-start gap-5 p-6", p.popular && "border-foreground shadow-md")}>
            {p.popular && <Badge className="absolute right-4 top-4" variant="brand"><Sparkle size={10} weight="fill" />Most popular</Badge>}
            <div className="grid gap-1"><span className="text-sm font-semibold">{p.name}</span><span className="text-[13px] text-muted-foreground">{p.blurb}</span></div>
            <div className="flex items-baseline gap-1.5"><span className="text-4xl font-semibold tracking-tight">{p.price}</span><span className="text-sm text-muted-foreground">{p.per}</span></div>
            <ul className="grid gap-2.5 text-sm">{p.features.map((f) => <li key={f} className="flex items-center gap-2"><Check size={14} weight="bold" className="text-success" />{f}</li>)}</ul>
            {p.id === plan.id ? <Button variant="outline" disabled>{plan.status === "trialing" ? `On trial${plan.trialEndsAt ? ` · ends ${new Date(plan.trialEndsAt).toLocaleDateString()}` : ""}` : "Current plan"}</Button> : p.id === "free" ? <Button variant="outline" disabled>Free</Button> : <Button variant={p.popular ? "default" : "outline"} onClick={() => setOpen(p.name)}>Upgrade to {p.name}</Button>}
          </Card>
        ))}
      </div>
      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader title="Usage this month" description="Resets on the 1st." />
          <div className="grid gap-3 px-6 pb-6">
            <div className="flex justify-between text-sm"><span>Exports</span><span className="font-mono">{Math.min(used, FREE_EXPORTS)} / {FREE_EXPORTS}</span></div>
            <div className="h-2 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-brand" style={{ width: `${Math.min(100, (used / FREE_EXPORTS) * 100)}%` }} /></div>
            <p className="text-[13px] text-muted-foreground">{used >= FREE_EXPORTS ? "You’ve used every free export this month." : `${FREE_EXPORTS - used} left before the month resets.`}</p>
          </div>
        </Card>
        <Card>
          <CardHeader title="Invoices" description="Receipts appear here after your first payment." />
          <div className="mx-6 mb-6 grid place-items-center rounded-lg border border-dashed py-8 text-[13px] text-muted-foreground">No invoices yet</div>
        </Card>
      </div>
      <Dialog open={!!open} onOpenChange={(o) => !o && setOpen(null)}>
        <DialogContent title={`Upgrade to ${open}`} description="Checkout isn’t connected in this preview yet. When billing goes live, you’ll be able to upgrade here in one step.">
          <div className="flex justify-end"><DialogClose asChild><Button>Got it</Button></DialogClose></div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

const NOTIF: { group: string; desc?: string; items: { id: string; label: string; hint: string }[] }[] = [
  { group: "Your clips", desc: "Know the moment something is ready — or needs you.", items: [
    { id: "exportFinished", label: "Export finished", hint: "When an MP4 is rendered and ready to download." },
    { id: "renderFailed", label: "Render failed", hint: "We’ll tell you what went wrong and how to retry." },
    { id: "postPublished", label: "Scheduled post published", hint: "After a clip goes live on a connected account." },
  ] },
  { group: "Account & plan", items: [
    { id: "usageLimit", label: "Usage nearing limit", hint: "At 80% of your monthly exports." },
    { id: "receipts", label: "Receipts and invoices", hint: "A copy of every payment." },
  ] },
  { group: "From WaveForm", items: [
    { id: "digest", label: "Weekly digest", hint: "Your best-performing clips and quotable moments from new episodes." },
    { id: "product", label: "Product updates", hint: "New templates and features, about once a month." },
  ] },
];

function Notifications() {
  const settings = useStore((s) => s.settings);
  const setSettings = useStore((s) => s.setSettings);
  const set = (id: string, k: "email" | "inapp", v: boolean) => setSettings({ notifications: { ...settings.notifications, [id]: { ...settings.notifications[id], [k]: v } } });
  return (
    <div className="grid gap-6">
      {NOTIF.map((g) => (
        <Card key={g.group} className="overflow-hidden">
          <CardHeader title={g.group} description={g.desc} />
          <div className="flex items-center gap-6 bg-muted px-6 py-2.5 text-xs font-medium text-muted-foreground"><span className="flex-1">Event</span><span className="w-16 text-center">Email</span><span className="w-16 text-center">In-app</span></div>
          {g.items.map((it) => (
            <div key={it.id} className="flex items-center gap-6 border-t px-6 py-4">
              <div className="grid flex-1 gap-0.5"><span className="text-sm font-medium">{it.label}</span><span className="text-[13px] text-muted-foreground">{it.hint}</span></div>
              <span className="flex w-16 justify-center"><Switch aria-label={`${it.label} by email`} checked={settings.notifications[it.id]?.email} onCheckedChange={(v) => set(it.id, "email", v)} /></span>
              <span className="flex w-16 justify-center"><Switch aria-label={`${it.label} in-app`} checked={settings.notifications[it.id]?.inapp} onCheckedChange={(v) => set(it.id, "inapp", v)} /></span>
            </div>
          ))}
        </Card>
      ))}
      <div className="flex items-center gap-4 rounded-xl bg-brand-muted px-5 py-4">
        <span className="grid size-9 place-items-center rounded-full bg-background"><Clock size={18} weight="duotone" className="text-brand" /></span>
        <div className="grid flex-1 gap-0.5"><span className="text-sm font-medium">Quiet hours</span><span className="text-[13px] text-muted-foreground">Pause in-app alerts from 10:00 PM to 7:00 AM. Email still arrives.</span></div>
        <Switch aria-label="Quiet hours" checked={settings.quietHours} onCheckedChange={(quietHours) => setSettings({ quietHours })} />
      </div>
    </div>
  );
}

function Accounts() {
  const settings = useStore((s) => s.settings);
  const brand = useStore((s) => s.brand);
  const setSettings = useStore((s) => s.setSettings);
  const [connecting, setConnecting] = React.useState<PlatformId | null>(null);
  const [rss, setRss] = React.useState(settings.rss);
  const rssOk = !rss || /^https?:\/\/\S+\.\S+/.test(rss);
  const connect = (id: PlatformId) => setSettings({ connected: { ...settings.connected, [id]: { handle: brand.handle || "@yourshow", autoPost: false, since: Date.now() } } });
  const disconnect = (id: PlatformId) => { const c = { ...settings.connected }; delete c[id]; setSettings({ connected: c }); };
  return (
    <div className="grid gap-6">
      <Card className="overflow-hidden">
        <CardHeader title="Publishing" description="Post finished clips straight from WaveForm. We only ask permission to upload — never to read your messages." />
        {PLATFORMS.map((p) => {
          const c = settings.connected[p.id];
          return (
            <div key={p.id} className="flex items-center gap-4 border-t px-6 py-3.5">
              <PlatformTile Icon={p.Icon} size={40} />
              <div className="grid min-w-0 flex-1 gap-0.5">
                <span className="flex items-center gap-2 text-sm font-medium">{p.name}{c && <Badge variant="success" dot>Connected</Badge>}</span>
                <span className="truncate text-[13px] text-muted-foreground">{c ? `${c.handle} · connected ${new Date(c.since).toLocaleDateString(undefined, { day: "numeric", month: "short" })}` : `Posts ${p.ratio} clips to your ${p.name} account.`}</span>
              </div>
              {c ? (
                <>
                  <label className="flex items-center gap-2 text-[13px] text-muted-foreground">Auto-post<Switch checked={c.autoPost} onCheckedChange={(autoPost) => setSettings({ connected: { ...settings.connected, [p.id]: { ...c, autoPost } } })} /></label>
                  <Button variant="ghost" size="sm" onClick={() => disconnect(p.id)}>Disconnect</Button>
                </>
              ) : (
                <Button variant="outline" size="sm" onClick={() => setConnecting(p.id)}><LinkSimple />Connect</Button>
              )}
            </div>
          );
        })}
      </Card>
      <Card>
        <CardHeader title="Import from" description="Pull new episodes in automatically so clips are ready when you are." />
        <div className="flex items-end gap-3 px-6 pb-6">
          <Field label="Podcast RSS feed" htmlFor="rss" className="flex-1" error={rssOk ? undefined : "That doesn’t look like a feed URL."} helper={settings.rss ? "Saved. New episodes will show up in Uploads once importing goes live." : "Paste the public feed from your host (Spotify for Creators, Buzzsprout, Transistor…)."}>
            <Input id="rss" value={rss} aria-invalid={!rssOk} onChange={(e) => setRss(e.target.value)} placeholder="https://feeds.yourshow.fm/rss" />
          </Field>
          <Button variant="outline" disabled={!rssOk || rss === settings.rss} onClick={() => setSettings({ rss })} className="mb-[22px]">Save feed</Button>
        </div>
      </Card>
      <p className="flex items-center gap-2.5 rounded-lg bg-muted px-4 py-3 text-[13px] text-muted-foreground"><LockSimple size={16} />Tokens are encrypted. You can revoke access any time from WaveForm or the platform’s own settings.</p>
      <Dialog open={!!connecting} onOpenChange={(o) => !o && setConnecting(null)}>
        {connecting && (() => { const p = PLATFORMS.find((x) => x.id === connecting)!; return (
          <DialogContent title={`Connect ${p.name}`} description={`In the live product this opens ${p.name}’s sign-in so you can approve uploads. This preview simulates the connection on this device.`}>
            <div className="flex items-center gap-3 rounded-lg border p-3"><PlatformTile Icon={p.Icon} size={40} /><div className="grid text-sm"><span className="font-medium">WaveForm will be able to</span><span className="text-muted-foreground">Upload videos you choose to publish</span></div></div>
            <div className="flex justify-end gap-2"><DialogClose asChild><Button variant="outline">Cancel</Button></DialogClose><Button onClick={() => { connect(p.id); setConnecting(null); }}>Simulate connection</Button></div>
          </DialogContent>
        ); })()}
      </Dialog>
    </div>
  );
}
