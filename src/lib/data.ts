// Server-side helpers for loading the signed-in family's data.
// All queries use the user's own session, so row-level security applies to every one of them.
import "server-only";

import { redirect } from "next/navigation";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createClient } from "./supabase/server";
import type { Patient } from "./types";

/** Signed URLs expire after 1 hour, so a leaked link stops working quickly. */
export const SIGNED_URL_SECONDS = 60 * 60;

/** Returns the signed-in user and their patient (or null if not set up yet). Redirects to /login if signed out. */
export async function requireFamily() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: patient } = await supabase
    .from("patients")
    .select("id, display_name, patient_mode_pin_hash")
    .maybeSingle<Patient>();

  return { supabase, user, patient };
}

/** Like requireFamily, but sends the family to set-up if there's no patient yet. */
export async function requirePatient() {
  const context = await requireFamily();
  if (!context.patient) redirect("/family");
  return { ...context, patient: context.patient };
}

/** Creates short-lived signed URLs for private files. Returns a map of path -> URL. */
export async function signedUrls(
  supabase: SupabaseClient,
  bucket: "photos" | "voice-cues",
  paths: string[],
): Promise<Record<string, string>> {
  if (paths.length === 0) return {};
  const { data } = await supabase.storage.from(bucket).createSignedUrls(paths, SIGNED_URL_SECONDS);
  const map: Record<string, string> = {};
  for (const entry of data ?? []) {
    if (entry.path && entry.signedUrl) map[entry.path] = entry.signedUrl;
  }
  return map;
}

/** True for the shared demo account (some destructive actions are disabled for it). */
export function isDemoUser(email: string | undefined): boolean {
  return Boolean(email && process.env.DEMO_EMAIL && email.toLowerCase() === process.env.DEMO_EMAIL.toLowerCase());
}
