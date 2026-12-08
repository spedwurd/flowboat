// Creates (or resets) the demo family used for the pitch video and live judging.
//
//   npm run demo:reset
//
// It deletes the old demo account (and every photo/recording/attempt in it), then creates a fresh
// one: patient "Robert" with illustrated photos of his grandson Ethan, daughter Maya, dog Biscuit,
// his mug, his guitar and his garden. No real people's photos are used.
//
// Optional: drop voice recordings into demo-assets/voice/ named after the word, e.g.
// "ethan.m4a" or "maya.webm", and they'll be added as family voice hints.
//
// This script uses the SECRET service-role key, so it only ever runs on your own computer.
import { createClient } from "@supabase/supabase-js";
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import path from "node:path";

type Kind = "object" | "person";
interface DemoItem {
  kind: Kind;
  word: string;
  meaning: string;
  source?: "ai" | "family";
  confirmed?: boolean;
}
interface DemoPhoto {
  file: string;
  note: string;
  items: DemoItem[];
}

const PATIENT_NAME = "Robert";

const DEMO_PHOTOS: DemoPhoto[] = [
  {
    file: "ethan-hockey.png",
    note: "Ethan's hockey game last winter. He scored the winning goal!",
    items: [
      { kind: "person", word: "Ethan", meaning: "your grandson" },
      { kind: "object", word: "hockey stick", meaning: "You use this to hit the puck.", source: "ai" },
    ],
  },
  {
    file: "maya-birthday.png",
    note: "Maya made this cake for your 70th birthday.",
    items: [
      { kind: "person", word: "Maya", meaning: "your daughter" },
      { kind: "object", word: "cake", meaning: "Something sweet you eat at a birthday.", source: "ai" },
    ],
  },
  {
    file: "biscuit-dog.png",
    note: "Biscuit loves walks in the park after dinner.",
    items: [
      { kind: "person", word: "Biscuit", meaning: "your dog" },
      { kind: "object", word: "dog", meaning: "An animal that barks and wags its tail.", source: "ai" },
    ],
  },
  {
    file: "coffee-mug.png",
    note: "Your favorite mug. You have coffee in it every morning.",
    items: [{ kind: "object", word: "mug", meaning: "Something you drink coffee from.", source: "ai" }],
  },
  {
    file: "guitar.png",
    note: "Your old guitar. You played in a band in the 1970s.",
    items: [{ kind: "object", word: "guitar", meaning: "An instrument with strings that you play.", source: "ai" }],
  },
  {
    file: "garden.png",
    note: "The garden behind the house. You planted these flowers with Maya.",
    items: [
      { kind: "object", word: "flower", meaning: "It grows in the garden and smells nice.", source: "ai" },
      { kind: "object", word: "watering can", meaning: "You use this to give plants water.", source: "ai" },
      // Left unconfirmed on purpose, to show the "AI suggestion: please check" step in the demo.
      { kind: "object", word: "fence", meaning: "It goes around a yard.", source: "ai", confirmed: false },
    ],
  },
];

const ASSETS = path.resolve("demo-assets");
const VOICE_TYPES: Record<string, string> = { ".m4a": "audio/mp4", ".mp4": "audio/mp4", ".webm": "audio/webm", ".mp3": "audio/mpeg", ".wav": "audio/wav", ".ogg": "audio/ogg" };

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    console.error(`Missing ${name} in .env.local (see .env.example).`);
    process.exit(1);
  }
  return value;
}

/** Finds a recording in demo-assets/voice/ for a word, e.g. "watering can" -> watering-can.m4a */
function findVoiceFile(word: string): { file: string; type: string } | null {
  const slug = word.toLowerCase().replace(/\s+/g, "-");
  for (const [extension, type] of Object.entries(VOICE_TYPES)) {
    const file = path.join(ASSETS, "voice", slug + extension);
    if (existsSync(file)) return { file, type };
  }
  return null;
}

async function main() {
  const url = requireEnv("NEXT_PUBLIC_SUPABASE_URL");
  const serviceKey = requireEnv("SUPABASE_SERVICE_ROLE_KEY");
  const email = requireEnv("DEMO_EMAIL");
  const password = requireEnv("DEMO_PASSWORD");
  if (password.length < 8) {
    console.error("DEMO_PASSWORD should be at least 8 characters.");
    process.exit(1);
  }

  const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });

  // 1. Remove the old demo account, its files, and (automatically, via ON DELETE CASCADE) its rows.
  const { data: userList, error: listError } = await admin.auth.admin.listUsers({ perPage: 1000 });
  if (listError) throw listError;
  const oldUser = userList.users.find((u) => u.email?.toLowerCase() === email.toLowerCase());
  if (oldUser) {
    const { data: oldPatient } = await admin.from("patients").select("id").eq("family_user_id", oldUser.id).maybeSingle();
    if (oldPatient) {
      for (const bucket of ["photos", "voice-cues"]) {
        const { data: files } = await admin.storage.from(bucket).list(oldPatient.id, { limit: 1000 });
        if (files?.length) await admin.storage.from(bucket).remove(files.map((f) => `${oldPatient.id}/${f.name}`));
      }
    }
    const { error } = await admin.auth.admin.deleteUser(oldUser.id);
    if (error) throw error;
    console.log("Removed the old demo account.");
  }

  // 2. Create a fresh demo login (already email-confirmed).
  const { data: created, error: createError } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  if (createError || !created.user) throw createError;
  const userId = created.user.id;

  // 3. The patient.
  const { data: patient, error: patientError } = await admin
    .from("patients")
    .insert({ family_user_id: userId, display_name: PATIENT_NAME })
    .select("id")
    .single();
  if (patientError) throw patientError;

  // 4. Photos, words and (optional) voice hints.
  let itemCount = 0;
  let voiceCount = 0;
  for (const demo of DEMO_PHOTOS) {
    const storagePath = `${patient.id}/${demo.file}`;
    const image = await readFile(path.join(ASSETS, demo.file));
    const { error: uploadError } = await admin.storage.from("photos").upload(storagePath, image, { contentType: "image/png" });
    if (uploadError) throw uploadError;

    const { data: photo, error: photoError } = await admin
      .from("photos")
      .insert({ patient_id: patient.id, storage_path: storagePath, note: demo.note })
      .select("id")
      .single();
    if (photoError) throw photoError;

    for (const item of demo.items) {
      const { data: row, error: itemError } = await admin
        .from("items")
        .insert({
          photo_id: photo.id,
          patient_id: patient.id,
          kind: item.kind,
          word: item.word,
          meaning_cue: item.meaning,
          source: item.source ?? "family",
          confirmed: item.confirmed ?? true,
        })
        .select("id")
        .single();
      if (itemError) throw itemError;
      itemCount++;

      const voice = findVoiceFile(item.word);
      if (voice) {
        const voicePath = `${patient.id}/${row.id}${path.extname(voice.file)}`;
        const { error: voiceError } = await admin.storage
          .from("voice-cues")
          .upload(voicePath, await readFile(voice.file), { contentType: voice.type });
        if (voiceError) throw voiceError;
        await admin.from("items").update({ voice_cue_path: voicePath, voice_cue_mime: voice.type }).eq("id", row.id);
        voiceCount++;
      }
    }
  }

  console.log(`Demo ready: ${PATIENT_NAME}, ${DEMO_PHOTOS.length} photos, ${itemCount} words, ${voiceCount} voice hints.`);
  console.log(`Sign in with the "Try the demo" button (or ${email}).`);
}

main().catch((error) => {
  console.error("Demo reset failed:", error?.message ?? error);
  console.error("Did you run the SQL in supabase/migrations/ first? See README.md.");
  process.exit(1);
});
