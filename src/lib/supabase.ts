"use client";
import { createClient } from "@supabase/supabase-js";

// The publishable key is meant to ship in the browser: every table and bucket is protected by row-level security.
export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || "https://wssskwndlmkvxfujccto.supabase.co";
export const SUPABASE_KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || "sb_publishable_AtvGiOLrfONGCJBOxKqg-g_IB3e763o";

export const supabase = createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: "pkce" },
});

/** Where auth emails and Google send people back to. */
export const authRedirect = (path: string) => (typeof window === "undefined" ? path : `${window.location.origin}${path}`);
