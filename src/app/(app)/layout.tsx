"use client";
import { AppSidebar } from "@/components/app/sidebar";
import { FullPageSpinner, useGuard } from "@/components/app/guard";
import { NewClipProvider } from "@/components/app/new-clip";
import { MobileNav } from "@/components/app/mobile-nav";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const ok = useGuard();
  if (!ok) return <FullPageSpinner />;
  return (
    <NewClipProvider>
      <div className="flex min-h-dvh">
        <AppSidebar />
        <main className="min-w-0 flex-1 px-5 pb-24 pt-6 md:px-10 md:pb-16 md:pt-8">
          <div className="mx-auto grid max-w-[1104px] gap-8">{children}</div>
        </main>
        <MobileNav />
      </div>
    </NewClipProvider>
  );
}
