"use client";
import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import { Logo } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import { Dropdown, DropdownContent, DropdownItem, DropdownSeparator, DropdownTrigger } from "@/components/ui/dropdown";
import { House, FolderSimple, SquaresFour, Palette, MusicNotes, Plus, Sparkle, CaretDown, Gear, SignOut, CreditCard, type Icon } from "@/components/icons";
import { FREE_EXPORTS, useStore } from "@/lib/store";
import { cn } from "@/lib/utils";
import { useNewClip } from "./new-clip";

const NAV: { href: string; label: string; icon: Icon }[] = [
  { href: "/home", label: "Home", icon: House },
  { href: "/projects", label: "Projects", icon: FolderSimple },
  { href: "/templates", label: "Templates", icon: SquaresFour },
  { href: "/brand", label: "Brand kit", icon: Palette },
  { href: "/uploads", label: "Uploads", icon: MusicNotes },
];

export function AppSidebar() {
  const path = usePathname();
  const router = useRouter();
  const user = useStore((s) => s.user);
  const used = useStore((s) => s.exportsUsed);
  const signOut = useStore((s) => s.signOut);
  const { open } = useNewClip();
  const pct = Math.min(100, (used / FREE_EXPORTS) * 100);

  return (
    <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col gap-5 border-r border-sidebar-border bg-sidebar px-3.5 pb-3.5 pt-4 md:flex">
      <Link href="/home" className="px-2 py-1"><Logo size={28} /></Link>
      <Button size="lg" className="w-full" onClick={() => open()}><Plus />New clip</Button>
      <nav className="grid" aria-label="Workspace">
        <p className="px-2.5 pb-2 text-xs font-medium text-muted-foreground">Workspace</p>
        {NAV.map(({ href, label, icon: I }) => {
          const active = path === href || path.startsWith(href + "/");
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex h-[38px] items-center gap-3 rounded-md px-2.5 text-sm transition-colors",
                active ? "bg-sidebar-accent font-medium text-foreground shadow-xs" : "text-foreground hover:bg-sidebar-accent/70"
              )}
            >
              <I size={20} className="text-foreground" />
              {label}
            </Link>
          );
        })}
      </nav>
      <div className="flex-1" />
      <div className="grid gap-3 rounded-xl border border-brand-muted bg-brand-muted p-3.5">
        <div className="flex items-center gap-2.5">
          <span className="grid size-8 place-items-center rounded-full bg-background"><Sparkle size={18} weight="duotone" className="text-brand" /></span>
          <div className="grid">
            <span className="text-sm font-medium">Free plan</span>
            <span className="text-xs text-muted-foreground">{Math.min(used, FREE_EXPORTS)} of {FREE_EXPORTS} exports used</span>
          </div>
        </div>
        <div className="h-1.5 overflow-hidden rounded-full bg-background"><div className="h-full rounded-full bg-brand transition-[width]" style={{ width: `${pct}%` }} /></div>
        <p className="text-xs leading-relaxed">Go Creator for 1080p, no watermark and AI-picked moments.</p>
        <Button asChild className="w-full"><Link href="/settings/billing">Upgrade to Creator</Link></Button>
      </div>
      <Dropdown>
        <DropdownTrigger className="flex items-center gap-3 rounded-md p-2 text-left transition-colors hover:bg-sidebar-accent">
          <Image src={user?.avatar || "/avatar-ada.jpg"} alt="" width={36} height={36} className="size-9 rounded-full object-cover" />
          <span className="grid min-w-0 flex-1">
            <span className="truncate text-sm font-medium">{user?.name}</span>
            <span className="truncate text-xs text-muted-foreground">{user?.email}</span>
          </span>
          <CaretDown size={14} className="text-muted-foreground" />
        </DropdownTrigger>
        <DropdownContent align="start" side="top" className="w-56">
          <DropdownItem onSelect={() => router.push("/settings/profile")}><Gear />Settings</DropdownItem>
          <DropdownItem onSelect={() => router.push("/settings/billing")}><CreditCard />Plan & billing</DropdownItem>
          <DropdownSeparator />
          <DropdownItem onSelect={() => { signOut(); router.push("/"); }}><SignOut />Sign out</DropdownItem>
        </DropdownContent>
      </Dropdown>
    </aside>
  );
}

/** Figma "Page Header": H1 30/36 −2%, Body M description, actions top-right. */
export function PageHeader({ title, description, actions, mobileAvatar }: { title: string; description?: string; actions?: React.ReactNode; mobileAvatar?: string }) {
  return (
    <header className="flex flex-wrap items-start justify-between gap-4">
      <div className="grid min-w-0 flex-1 gap-1">
        <h1 className="text-[26px] font-semibold leading-8 tracking-[-0.02em] md:text-[30px] md:leading-9">{title}</h1>
        {description && <p className="text-sm text-muted-foreground">{description}</p>}
      </div>
      {actions && <div className="hidden items-center gap-2 md:flex">{actions}</div>}
      {mobileAvatar !== undefined && (
        <Link href="/settings/profile" className="md:hidden" aria-label="Account"><Image src={mobileAvatar || "/avatar-ada.jpg"} alt="" width={32} height={32} className="size-8 rounded-full object-cover" /></Link>
      )}
    </header>
  );
}
