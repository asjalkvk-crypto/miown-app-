// Supabase client for use in the browser (Client Components).
// Uses only the public anon key — safe to ship to the browser.
// Row Level Security (see supabase/schema.sql) is what actually
// keeps one user's data away from another; this key alone grants
// nothing beyond what those policies allow.
"use client";
import { createBrowserClient } from "@supabase/ssr";

export function createClient() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  );
}
