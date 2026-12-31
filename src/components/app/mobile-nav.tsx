"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { House, SquaresFour, Palette, User, type Icon } from "@/components/icons";
import { cn } from "@/lib/utils";

const TABS: { href: string; label: string; icon: Icon; match: string[] }[] = [
  { href: "/home", label: "Home", icon: House, match: ["/home", "/projects", "/uploads"] },
  { href: "/templates", label: "Templates", icon: SquaresFour, match: ["/templates"] },
  { href: "/brand", label: "Brand", icon: Palette, match: ["/brand"] },
  { href: "/settings/profile", label: "Account", icon: User, match: ["/settings"] },
];

/** Mobile bottom tab bar (Figma M02): replaces the sidebar under 768 px. */
export function MobileNav() {
  const path = usePathname();
  return (
    <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-4 border-t bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden">
      {TABS.map(({ href, label, icon: I, match }) => {
        const on = match.some((m) => path === m || path.startsWith(m + "/"));
        return (
          <Link key={href} href={href} aria-current={on ? "page" : undefined} className={cn("grid h-14 place-items-center content-center gap-1 text-[11px] font-medium", on ? "text-foreground" : "text-subtle-foreground")}>
            <I size={20} />{label}
          </Link>
        );
      })}
    </nav>
  );
}
