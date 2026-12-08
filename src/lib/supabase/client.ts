// Supabase client for the BROWSER (client components).
// It uses the public "publishable" key; row-level security in Postgres decides what it may read.
// We use it for uploading photo/audio files straight to storage (big files shouldn't go through our server).
"use client";

import { createBrowserClient } from "@supabase/ssr";

export function createClient() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
  );
}
