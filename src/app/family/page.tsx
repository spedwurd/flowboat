// Family home: set up the patient (first visit), add photos, see which words need checking,
// and hand the tablet over with "Start Patient mode".
import Link from "next/link";
import { requireFamily, signedUrls } from "@/lib/data";
import { enterPatientMode } from "@/app/actions";
import { SetupForm } from "@/components/family/SetupForm";
import { PhotoUploader } from "@/components/family/PhotoUploader";
import { Icon } from "@/components/Icon";

interface PhotoWithItems {
  id: string;
  storage_path: string;
  note: string | null;
  items: { id: string; confirmed: boolean; voice_cue_path: string | null }[];
}

export default async function FamilyHome() {
  const { supabase, patient } = await requireFamily();
  if (!patient) return <SetupForm />;

  const { data } = await supabase
    .from("photos")
    .select("id, storage_path, note, items(id, confirmed, voice_cue_path)")
    .order("created_at", { ascending: false });
  const photos = (data ?? []) as PhotoWithItems[];
  const urls = await signedUrls(supabase, "photos", photos.map((p) => p.storage_path));

  const allItems = photos.flatMap((p) => p.items);
  const readyCount = allItems.filter((i) => i.confirmed).length;
  const toCheckCount = allItems.length - readyCount;

  return (
    <>
      <section className="flex flex-col gap-4 rounded-2xl bg-white p-6 shadow-sm ring-1 ring-line sm:flex-row sm:items-center">
        <div className="flex-1">
          <h1 className="text-3xl font-bold">{patient.display_name}&apos;s practice</h1>
          <p className="text-lg text-muted">
            {readyCount} word{readyCount === 1 ? "" : "s"} ready to practice
            {toCheckCount > 0 && ` · ${toCheckCount} waiting for you to check`}
          </p>
          <p className="mt-2 text-base text-muted">
            Hand the tablet to {patient.display_name}. To come back here, press and hold the small “Family” button for
            3 seconds{patient.patient_mode_pin_hash ? " and enter your PIN" : ""}.
          </p>
        </div>
        <form action={enterPatientMode}>
          <button
            type="submit"
            disabled={readyCount === 0}
            className="flex min-h-16 items-center gap-3 rounded-2xl bg-calm px-8 text-xl font-bold text-white hover:bg-calm-dark disabled:opacity-50"
          >
            <Icon name="play" /> Start Patient mode
          </button>
        </form>
      </section>

      <PhotoUploader patientId={patient.id} />

      <section className="flex flex-col gap-4">
        <h2 className="text-2xl font-bold">Photos</h2>
        {photos.length === 0 ? (
          <p className="text-lg text-muted">No photos yet. Add a few above to get started.</p>
        ) : (
          <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3">
            {photos.map((photo) => {
              const toCheck = photo.items.filter((i) => !i.confirmed).length;
              const voices = photo.items.filter((i) => i.voice_cue_path).length;
              return (
                <li key={photo.id}>
                  <Link
                    href={`/family/photos/${photo.id}`}
                    className="flex h-full flex-col overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-line hover:ring-2 hover:ring-primary"
                  >
                    {/* Plain <img>: signed URLs are private and expire, so we skip Next's image cache on purpose. */}
                    <img src={urls[photo.storage_path]} alt="" className="aspect-[4/3] w-full bg-soft object-cover" />
                    <div className="flex flex-col gap-1 p-3 text-base">
                      <span className="font-semibold">
                        {photo.items.length} word{photo.items.length === 1 ? "" : "s"}
                      </span>
                      {toCheck > 0 && <span className="text-caution">{toCheck} to check</span>}
                      {voices > 0 && (
                        <span className="flex items-center gap-1 text-muted">
                          <Icon name="mic" className="size-4" /> {voices} voice hint{voices === 1 ? "" : "s"}
                        </span>
                      )}
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </>
  );
}
