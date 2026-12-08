// Server actions for the family area. Each one runs on the server, as the signed-in user, so
// row-level security double-checks that the family only touches its own patient's data.
"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireFamily, requirePatient, isDemoUser } from "@/lib/data";
import { hashPin, isValidPin } from "@/lib/pin";
import { isAnthropicConfigured, suggestLabelsWithClaude, type ImageType, type SuggestedLabel } from "@/lib/anthropic";
import { cannedLabelsFor } from "@/lib/demo-labels";
import { createAdminClient } from "@/lib/supabase/admin";
import { PATIENT_MODE_COOKIE } from "@/lib/patient-mode";
import type { ItemKind } from "@/lib/cues";

export interface ActionResult {
  error?: string;
  message?: string;
}

/** Trims text and limits its length (the database enforces the same limits). */
function clean(value: FormDataEntryValue | string | null | undefined, maxLength: number): string {
  return String(value ?? "").trim().slice(0, maxLength);
}

/**
 * Checks that a storage path sent by the browser is a plain file inside this patient's own folder,
 * e.g. "<patient id>/<file name>". (Storage security rules check this too; this is a second lock.)
 */
function isOwnFilePath(path: string, patientId: string): boolean {
  return path.startsWith(`${patientId}/`) && /^[A-Za-z0-9._-]+$/.test(path.slice(patientId.length + 1)) && !path.includes("..");
}

/** Refreshes every family page so they show the latest data. */
function refreshFamilyPages() {
  revalidatePath("/family", "layout");
}

// ---------------------------------------------------------------------------
// Patient set-up and settings
// ---------------------------------------------------------------------------

export async function createPatient(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const { supabase, user, patient } = await requireFamily();
  if (patient) redirect("/family"); // one family = one patient

  const name = clean(formData.get("name"), 60);
  const pin = clean(formData.get("pin"), 4);
  if (!name) return { error: "Please enter their name." };
  if (pin && !isValidPin(pin)) return { error: "The PIN should be exactly 4 numbers (or leave it empty)." };

  const { error } = await supabase.from("patients").insert({
    family_user_id: user.id,
    display_name: name,
    patient_mode_pin_hash: pin ? hashPin(pin) : null,
  });
  if (error) return { error: "Something went wrong. Please try again." };

  refreshFamilyPages();
  redirect("/family");
}

export async function updateSettings(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const { supabase, patient } = await requirePatient();

  const name = clean(formData.get("name"), 60);
  const pinChoice = String(formData.get("pinChoice") ?? "keep"); // keep | set | remove
  const pin = clean(formData.get("pin"), 4);
  if (!name) return { error: "Please enter their name." };

  const update: { display_name: string; patient_mode_pin_hash?: string | null } = { display_name: name };
  if (pinChoice === "set") {
    if (!isValidPin(pin)) return { error: "The PIN should be exactly 4 numbers." };
    update.patient_mode_pin_hash = hashPin(pin);
  } else if (pinChoice === "remove") {
    update.patient_mode_pin_hash = null;
  }

  const { error } = await supabase.from("patients").update(update).eq("id", patient.id);
  if (error) return { error: "Couldn't save. Please try again." };
  refreshFamilyPages();
  return { message: "Saved." };
}

// ---------------------------------------------------------------------------
// Photos
// ---------------------------------------------------------------------------

/**
 * Saves a photo row after the browser has uploaded the file to storage.
 * (Files go straight from the browser to private storage, because big uploads shouldn't pass through our server.)
 */
export async function createPhoto(storagePath: string): Promise<{ photoId?: string; error?: string }> {
  const { supabase, patient } = await requirePatient();
  // The file must be inside this patient's own folder.
  if (!isOwnFilePath(storagePath, patient.id)) return { error: "Invalid upload." };

  const { data, error } = await supabase
    .from("photos")
    .insert({ patient_id: patient.id, storage_path: storagePath })
    .select("id")
    .single<{ id: string }>();
  if (error || !data) return { error: "Couldn't save the photo. Please try again." };

  refreshFamilyPages();
  return { photoId: data.id };
}

export async function saveNote(photoId: string, note: string): Promise<ActionResult> {
  const { supabase } = await requirePatient();
  const { error } = await supabase
    .from("photos")
    .update({ note: clean(note, 500) || null })
    .eq("id", photoId);
  if (error) return { error: "Couldn't save the note." };
  refreshFamilyPages();
  return { message: "Note saved." };
}

export async function deletePhoto(photoId: string): Promise<ActionResult> {
  const { supabase } = await requirePatient();

  const { data: photo } = await supabase
    .from("photos")
    .select("storage_path, items(voice_cue_path)")
    .eq("id", photoId)
    .maybeSingle<{ storage_path: string; items: { voice_cue_path: string | null }[] }>();
  if (!photo) return { error: "Photo not found." };

  // Delete the files first, then the row (its items and attempts are deleted automatically: ON DELETE CASCADE).
  const voicePaths = photo.items.map((i) => i.voice_cue_path).filter((p): p is string => Boolean(p));
  await supabase.storage.from("photos").remove([photo.storage_path]);
  if (voicePaths.length) await supabase.storage.from("voice-cues").remove(voicePaths);
  await supabase.from("photos").delete().eq("id", photoId);

  refreshFamilyPages();
  redirect("/family");
}

// ---------------------------------------------------------------------------
// AI label suggestions
// ---------------------------------------------------------------------------

/**
 * Asks Claude to suggest object words for a photo and saves them as UNCONFIRMED items.
 * The family must confirm (or edit) each one before it shows up in practice.
 * If the AI can't be reached, our sample demo photos fall back to pre-written suggestions.
 */
export async function suggestLabels(photoId: string, originalFileName?: string | null): Promise<ActionResult> {
  const { supabase, patient } = await requirePatient();

  const { data: photo } = await supabase
    .from("photos")
    .select("id, storage_path")
    .eq("id", photoId)
    .maybeSingle<{ id: string; storage_path: string }>();
  if (!photo) return { error: "Photo not found." };

  let labels: SuggestedLabel[] | null = null;

  if (isAnthropicConfigured()) {
    try {
      const { data: file, error } = await supabase.storage.from("photos").download(photo.storage_path);
      if (error || !file) throw error ?? new Error("download failed");
      const base64 = Buffer.from(await file.arrayBuffer()).toString("base64");
      const mediaType: ImageType = photo.storage_path.endsWith(".png") ? "image/png" : "image/jpeg";
      labels = await suggestLabelsWithClaude(base64, mediaType);
    } catch (error) {
      console.error("AI labeling failed:", error);
    }
  }

  // Fallback for live demos: pre-written suggestions for our sample photos.
  if (labels === null) labels = cannedLabelsFor(originalFileName);
  if (labels === null) {
    return { error: "Word suggestions aren't available right now. You can add words yourself below." };
  }

  // Don't add a word the photo already has.
  const { data: existing } = await supabase.from("items").select("word").eq("photo_id", photoId);
  const alreadyHave = new Set((existing ?? []).map((row: { word: string }) => row.word.toLowerCase()));
  const rows = labels
    .filter((label) => !alreadyHave.has(label.word.toLowerCase()))
    .map((label) => ({
      photo_id: photoId,
      patient_id: patient.id,
      kind: "object" as const,
      word: label.word,
      meaning_cue: label.meaningCue,
      source: "ai" as const,
      confirmed: false,
    }));

  if (rows.length) {
    const { error } = await supabase.from("items").insert(rows);
    if (error) return { error: "Couldn't save the suggestions. Please try again." };
  }

  refreshFamilyPages();
  return {
    message: rows.length
      ? `Suggested ${rows.length} word${rows.length === 1 ? "" : "s"}. Please check each one.`
      : "No new words found. You can add your own below.",
  };
}

// ---------------------------------------------------------------------------
// Items (the words to practice)
// ---------------------------------------------------------------------------

export async function addItem(
  photoId: string,
  kind: ItemKind,
  word: string,
  meaningCue: string,
): Promise<ActionResult> {
  const { supabase, patient } = await requirePatient();
  const cleanWord = clean(word, 40);
  if (!cleanWord) return { error: kind === "person" ? "Please type their name." : "Please type the word." };

  const { error } = await supabase.from("items").insert({
    photo_id: photoId,
    patient_id: patient.id,
    kind: kind === "person" ? "person" : "object",
    word: cleanWord,
    meaning_cue: clean(meaningCue, 120) || null,
    source: "family",
    confirmed: true, // the family typed it, so it's already confirmed
  });
  if (error) return { error: "Couldn't add it. Please try again." };
  refreshFamilyPages();
  return {};
}

/** Saving an edit also confirms the item: the family has checked it. */
export async function updateItem(itemId: string, word: string, meaningCue: string): Promise<ActionResult> {
  const { supabase } = await requirePatient();
  const cleanWord = clean(word, 40);
  if (!cleanWord) return { error: "The word can't be empty." };

  const { error } = await supabase
    .from("items")
    .update({ word: cleanWord, meaning_cue: clean(meaningCue, 120) || null, confirmed: true })
    .eq("id", itemId);
  if (error) return { error: "Couldn't save. Please try again." };
  refreshFamilyPages();
  return {};
}

export async function confirmItem(itemId: string): Promise<ActionResult> {
  const { supabase } = await requirePatient();
  const { error } = await supabase.from("items").update({ confirmed: true }).eq("id", itemId);
  if (error) return { error: "Couldn't save. Please try again." };
  refreshFamilyPages();
  return {};
}

export async function deleteItem(itemId: string): Promise<ActionResult> {
  const { supabase } = await requirePatient();
  const { data: item } = await supabase
    .from("items")
    .select("voice_cue_path")
    .eq("id", itemId)
    .maybeSingle<{ voice_cue_path: string | null }>();
  if (item?.voice_cue_path) await supabase.storage.from("voice-cues").remove([item.voice_cue_path]);
  await supabase.from("items").delete().eq("id", itemId);
  refreshFamilyPages();
  return {};
}

// ---------------------------------------------------------------------------
// Family voice cues
// ---------------------------------------------------------------------------

/** Saves a voice recording (already uploaded by the browser) on an item, replacing any old one. */
export async function saveVoiceCue(itemId: string, storagePath: string, mimeType: string): Promise<ActionResult> {
  const { supabase, patient } = await requirePatient();
  if (!isOwnFilePath(storagePath, patient.id)) return { error: "Invalid upload." };

  const { data: item } = await supabase
    .from("items")
    .select("voice_cue_path")
    .eq("id", itemId)
    .maybeSingle<{ voice_cue_path: string | null }>();
  if (!item) return { error: "Item not found." };

  const { error } = await supabase
    .from("items")
    .update({ voice_cue_path: storagePath, voice_cue_mime: clean(mimeType, 60) })
    .eq("id", itemId);
  if (error) return { error: "Couldn't save the recording." };

  if (item.voice_cue_path && item.voice_cue_path !== storagePath) {
    await supabase.storage.from("voice-cues").remove([item.voice_cue_path]);
  }
  refreshFamilyPages();
  return { message: "Recording saved." };
}

export async function removeVoiceCue(itemId: string): Promise<ActionResult> {
  const { supabase } = await requirePatient();
  const { data: item } = await supabase
    .from("items")
    .select("voice_cue_path")
    .eq("id", itemId)
    .maybeSingle<{ voice_cue_path: string | null }>();
  if (item?.voice_cue_path) await supabase.storage.from("voice-cues").remove([item.voice_cue_path]);
  await supabase.from("items").update({ voice_cue_path: null, voice_cue_mime: null }).eq("id", itemId);
  refreshFamilyPages();
  return {};
}

// ---------------------------------------------------------------------------
// Delete all my data
// ---------------------------------------------------------------------------

/** Lists every file in one patient's folder of a bucket (in pages of 1000). */
async function listAllFiles(admin: ReturnType<typeof createAdminClient>, bucket: string, folder: string) {
  const paths: string[] = [];
  for (let offset = 0; ; offset += 1000) {
    const { data } = await admin.storage.from(bucket).list(folder, { limit: 1000, offset });
    if (!data || data.length === 0) break;
    paths.push(...data.map((file) => `${folder}/${file.name}`));
    if (data.length < 1000) break;
  }
  return paths;
}

/**
 * Permanently deletes the family account: all photos and recordings in storage, then the user.
 * Deleting the user removes the patient, photos, items and attempts automatically (ON DELETE CASCADE).
 */
export async function deleteAllData(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const { supabase, user, patient } = await requireFamily();
  if (isDemoUser(user.email)) return { error: "The shared demo account can't be deleted." };
  if (String(formData.get("confirm") ?? "").trim().toUpperCase() !== "DELETE") {
    return { error: 'Please type DELETE to confirm.' };
  }

  const admin = createAdminClient(); // needed to delete the login itself
  if (patient) {
    for (const bucket of ["photos", "voice-cues"]) {
      const paths = await listAllFiles(admin, bucket, patient.id);
      if (paths.length) await admin.storage.from(bucket).remove(paths);
    }
  }
  const { error } = await admin.auth.admin.deleteUser(user.id);
  if (error) return { error: "Your files were removed, but we couldn't finish deleting your account. Please try again." };

  await supabase.auth.signOut();
  (await cookies()).delete(PATIENT_MODE_COOKIE);
  redirect("/?deleted=1");
}
