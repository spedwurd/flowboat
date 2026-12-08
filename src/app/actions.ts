// Server actions used across the app: demo sign-in, sign-out, and entering/leaving Patient mode.
// "use server" means these functions run on the server even when a button in the browser calls them.
"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { PATIENT_MODE_COOKIE } from "@/lib/patient-mode";
import { verifyPin } from "@/lib/pin";
import type { Patient } from "@/lib/types";

/** "Try the demo": signs into the shared demo family. The password stays on the server. */
export async function startDemo(): Promise<{ error: string } | void> {
  const email = process.env.DEMO_EMAIL;
  const password = process.env.DEMO_PASSWORD;
  if (!email || !password) return { error: "The demo isn't set up yet. Run `npm run demo:reset` first." };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return { error: "Couldn't open the demo. Try running `npm run demo:reset`." };
  redirect("/family");
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  (await cookies()).delete(PATIENT_MODE_COOKIE);
  redirect("/");
}

/** Turns on Patient mode on this device and opens practice. */
export async function enterPatientMode() {
  (await cookies()).set(PATIENT_MODE_COOKIE, "on", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 365, // stays on for a year, until the family turns it off
  });
  redirect("/practice");
}

/** Leaves Patient mode. If the family set a PIN, it must match. */
export async function exitPatientMode(pin: string | null): Promise<{ error: string } | void> {
  const supabase = await createClient();
  const { data: patient } = await supabase
    .from("patients")
    .select("patient_mode_pin_hash")
    .maybeSingle<Pick<Patient, "patient_mode_pin_hash">>();

  if (patient?.patient_mode_pin_hash) {
    if (!pin || !verifyPin(pin, patient.patient_mode_pin_hash)) {
      return { error: "That PIN didn't match. Please try again." };
    }
  }

  (await cookies()).delete(PATIENT_MODE_COOKIE);
  redirect("/family");
}
