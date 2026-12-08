// Shapes of our database rows, as the app uses them. (They mirror supabase/migrations.)
import type { ItemKind } from "./cues";

export interface Patient {
  id: string;
  display_name: string;
  patient_mode_pin_hash: string | null;
}

export interface Photo {
  id: string;
  patient_id: string;
  storage_path: string;
  note: string | null;
  created_at: string;
}

export interface Item {
  id: string;
  photo_id: string;
  patient_id: string;
  kind: ItemKind;
  word: string;
  meaning_cue: string | null;
  source: "ai" | "family";
  confirmed: boolean;
  voice_cue_path: string | null;
  voice_cue_mime: string | null;
  created_at: string;
}

export type AttemptResult = "correct" | "close" | "not_yet";
