"use client";
import { AppSidebar } from "@/components/app/sidebar";
import { FullPageSpinner, useGuard } from "@/components/app/guard";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const ok = useGuard();
  if (!ok) return <FullPageSpinner />;
  return (
    <div className="flex min-h-dvh">
      <AppSidebar />
      <main className="min-w-0 flex-1 px-6 pb-16 pt-8 md:px-10">
        <div className="mx-auto grid max-w-[1104px] gap-8">{children}</div>
      </main>
    </div>
  );
}
