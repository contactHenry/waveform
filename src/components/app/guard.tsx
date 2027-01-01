"use client";
import * as React from "react";
import { useRouter } from "next/navigation";
import { useStore } from "@/lib/store";

/** Client-only guard: waits for the Supabase session, then sends signed-out visitors to sign up. */
export function useGuard(opts: { needOnboarding?: boolean } = { needOnboarding: true }) {
  const router = useRouter();
  const hydrated = useStore((s) => s.hydrated);
  const user = useStore((s) => s.user);
  const done = useStore((s) => s.onboarding.done);
  React.useEffect(() => {
    if (!hydrated) return;
    if (!user) router.replace("/signup");
    else if (opts.needOnboarding && !done) router.replace("/onboarding");
  }, [hydrated, user, done, router, opts.needOnboarding]);
  return hydrated && !!user && (!opts.needOnboarding || done);
}

export function FullPageSpinner() {
  return (
    <div className="grid min-h-dvh place-items-center">
      <div className="flex items-end gap-1" aria-label="Loading">
        {[0, 1, 2, 3, 4].map((i) => (
          <span key={i} className="w-1 rounded-full bg-brand" style={{ height: 8 + (i % 3) * 8, animation: `pulse 0.9s ${i * 0.1}s ease-in-out infinite alternate` }} />
        ))}
      </div>
      <style>{`@keyframes pulse{from{transform:scaleY(.4)}to{transform:scaleY(1)}}`}</style>
    </div>
  );
}
