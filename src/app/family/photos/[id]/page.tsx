// One photo, in detail: check the AI's suggested words, add people's names, write a note,
// and record family voice hints.
import Link from "next/link";
import { notFound } from "next/navigation";
import { requirePatient, signedUrls } from "@/lib/data";
import type { Item, Photo } from "@/lib/types";
import { Icon } from "@/components/Icon";
import { ItemCard } from "@/components/family/ItemCard";
import { AddItemForm } from "@/components/family/AddItemForm";
import { NoteForm } from "@/components/family/NoteForm";
import { SuggestButton } from "@/components/family/SuggestButton";
import { DeletePhotoButton } from "@/components/family/DeletePhotoButton";

export default async function PhotoPage({ params }: PageProps<"/family/photos/[id]">) {
  const { id } = await params;
  const { supabase, patient } = await requirePatient();

  const { data: photo } = await supabase
    .from("photos")
    .select("id, patient_id, storage_path, note, created_at")
    .eq("id", id)
    .maybeSingle<Photo>();
  if (!photo) notFound();

  const { data } = await supabase
    .from("items")
    .select("*")
    .eq("photo_id", id)
    .order("created_at", { ascending: true });
  const items = (data ?? []) as Item[];

  const photoUrls = await signedUrls(supabase, "photos", [photo.storage_path]);
  const voiceUrls = await signedUrls(
    supabase,
    "voice-cues",
    items.map((i) => i.voice_cue_path).filter((p): p is string => Boolean(p)),
  );

  // Unconfirmed AI suggestions first, so the family sees what needs checking.
  const sorted = [...items].sort((a, b) => Number(a.confirmed) - Number(b.confirmed));

  return (
    <>
      <Link href="/family" className="flex min-h-11 items-center gap-2 text-lg text-primary hover:underline">
        <Icon name="back" className="size-5" /> All photos
      </Link>

      <div className="grid gap-6 md:grid-cols-[1fr_1fr]">
        <div className="flex flex-col gap-4">
          <img
            src={photoUrls[photo.storage_path]}
            alt="Family photo"
            className="w-full rounded-2xl bg-soft object-contain shadow-sm ring-1 ring-line"
          />
          <NoteForm photoId={photo.id} initialNote={photo.note ?? ""} />
          <DeletePhotoButton photoId={photo.id} />
        </div>

        <div className="flex flex-col gap-4">
          <h1 className="text-2xl font-bold">Words to practice</h1>
          <p className="text-base text-muted">
            Only words you&apos;ve checked appear in {patient.display_name}&apos;s practice. Record a voice hint so{" "}
            {patient.display_name} can hear you say it.
          </p>

          {sorted.length === 0 && <p className="text-lg text-muted">No words yet.</p>}
          {sorted.map((item) => (
            <ItemCard
              key={item.id}
              item={item}
              patientId={patient.id}
              patientName={patient.display_name}
              voiceUrl={item.voice_cue_path ? voiceUrls[item.voice_cue_path] : undefined}
            />
          ))}

          <AddItemForm photoId={photo.id} patientName={patient.display_name} />
          <SuggestButton photoId={photo.id} />
        </div>
      </div>
    </>
  );
}
