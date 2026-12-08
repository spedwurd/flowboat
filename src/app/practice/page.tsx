// Practice (the patient's screen). Loads a short session of confirmed words, with their photos and
// family voice hints, and hands them to the NamingDrill.
import { cookies } from "next/headers";
import { requirePatient, signedUrls } from "@/lib/data";
import { PATIENT_MODE_COOKIE } from "@/lib/patient-mode";
import type { ItemKind } from "@/lib/cues";
import { PatientShell } from "@/components/patient/PatientShell";
import { NamingDrill, type DrillItem } from "@/components/patient/NamingDrill";
import { Icon } from "@/components/Icon";

/** How many pictures in one sitting. Short sessions avoid fatigue. */
const SESSION_SIZE = 8;

interface ItemRow {
  id: string;
  kind: ItemKind;
  word: string;
  meaning_cue: string | null;
  voice_cue_path: string | null;
  photos: { storage_path: string } | null;
}

export default async function PracticePage() {
  const { supabase, patient } = await requirePatient();
  const patientMode = (await cookies()).get(PATIENT_MODE_COOKIE)?.value === "on";

  const { data: itemData } = await supabase
    .from("items")
    .select("id, kind, word, meaning_cue, voice_cue_path, photos(storage_path)")
    .eq("confirmed", true);
  const items = (itemData ?? []) as unknown as ItemRow[];

  // Phase 1 ordering: words never practiced come first, then the ones practiced longest ago.
  // (Phase 2 replaces this with spaced repetition.)
  const { data: attemptData } = await supabase
    .from("attempts")
    .select("item_id, created_at")
    .order("created_at", { ascending: false })
    .limit(1000);
  const lastPracticed = new Map<string, string>();
  for (const attempt of (attemptData ?? []) as { item_id: string; created_at: string }[]) {
    if (!lastPracticed.has(attempt.item_id)) lastPracticed.set(attempt.item_id, attempt.created_at);
  }
  const session = items
    .filter((item) => item.photos)
    .sort((a, b) => (lastPracticed.get(a.id) ?? "").localeCompare(lastPracticed.get(b.id) ?? ""))
    .slice(0, SESSION_SIZE);

  const photoUrls = await signedUrls(supabase, "photos", session.map((i) => i.photos!.storage_path));
  const voiceUrls = await signedUrls(
    supabase,
    "voice-cues",
    session.map((i) => i.voice_cue_path).filter((p): p is string => Boolean(p)),
  );

  const drillItems: DrillItem[] = session.map((item) => ({
    id: item.id,
    kind: item.kind,
    word: item.word,
    meaningCue: item.meaning_cue,
    photoUrl: photoUrls[item.photos!.storage_path],
    voiceUrl: item.voice_cue_path ? (voiceUrls[item.voice_cue_path] ?? null) : null,
  }));

  return (
    <PatientShell patientName={patient.display_name} patientMode={patientMode} hasPin={Boolean(patient.patient_mode_pin_hash)}>
      {drillItems.length > 0 ? (
        <NamingDrill items={drillItems} />
      ) : (
        <div className="flex flex-1 flex-col items-center justify-center gap-6 text-center">
          <Icon name="photo" className="size-20 text-primary" />
          <p className="text-3xl font-bold">No pictures yet.</p>
          <p className="text-2xl text-muted">Your family can add photos for you to practice.</p>
        </div>
      )}
    </PatientShell>
  );
}
