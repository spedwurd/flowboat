// Saves one practice attempt: which word, how much help it took (cue level), and the result.
// This history is what the therapist dashboard (Phase 4) will show.
"use server";

import { requirePatient } from "@/lib/data";
import type { AttemptResult } from "@/lib/types";

const RESULTS: AttemptResult[] = ["correct", "close", "not_yet"];

export async function recordAttempt(input: {
  itemId: string;
  sessionId: string;
  cueLevel: number;
  result: AttemptResult;
}): Promise<void> {
  const { supabase, patient } = await requirePatient();
  if (!Number.isInteger(input.cueLevel) || input.cueLevel < 1 || input.cueLevel > 5) return;
  if (!RESULTS.includes(input.result)) return;

  const { error } = await supabase.from("attempts").insert({
    item_id: input.itemId,
    patient_id: patient.id,
    session_id: input.sessionId,
    cue_level: input.cueLevel,
    result: input.result,
    method: "manual", // Phase 2 adds "speech"
  });
  // Never interrupt practice with an error; just log it for us.
  if (error) console.error("Couldn't save attempt:", error.message);
}
