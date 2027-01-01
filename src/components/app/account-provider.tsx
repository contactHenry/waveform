"use client";
import * as React from "react";
import { useRouter } from "next/navigation";
import { startAccount } from "@/lib/account";

/** Starts listening to Supabase auth once, for every page. */
export function AccountProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  React.useEffect(() => { startAccount(() => router.replace("/reset-password/")); }, [router]);
  return <>{children}</>;
}
