// Lets the family add photos. For each photo, the browser:
//   1. shrinks it (max 1600px) and re-saves it as JPEG. Re-drawing the image also strips hidden EXIF
//      metadata such as GPS location, so we never store where a photo was taken.
//   2. uploads it straight to the family's private storage folder,
//   3. saves the photo in the database, then asks the AI for word suggestions.
"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { createPhoto, suggestLabels } from "@/app/family/actions";
import { Icon } from "@/components/Icon";

const MAX_SIZE = 1600;

/** Resizes an image file in the browser and returns a JPEG without metadata. */
async function shrinkToJpeg(file: File): Promise<Blob> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    throw new Error(`“${file.name}” couldn't be opened. Please try a JPEG or PNG photo.`);
  }
  const scale = Math.min(1, MAX_SIZE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const context = canvas.getContext("2d")!;
  context.fillStyle = "#ffffff"; // transparent PNGs get a white background
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("Couldn't read that image"))), "image/jpeg", 0.85),
  );
}

export function PhotoUploader({ patientId }: { patientId: string }) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function handleFiles(files: FileList | null) {
    if (!files || files.length === 0) return;
    setBusy(true);
    const supabase = createClient();
    let lastPhotoId: string | undefined;
    const list = Array.from(files);

    try {
      for (const [index, file] of list.entries()) {
        const counter = list.length > 1 ? ` (${index + 1} of ${list.length})` : "";
        setStatus(`Preparing photo${counter}…`);
        const jpeg = await shrinkToJpeg(file);

        setStatus(`Uploading privately${counter}…`);
        const path = `${patientId}/${crypto.randomUUID()}.jpg`;
        const { error: uploadError } = await supabase.storage
          .from("photos")
          .upload(path, jpeg, { contentType: "image/jpeg" });
        if (uploadError) throw new Error("Upload failed. Please check your connection and try again.");

        const { photoId, error } = await createPhoto(path);
        if (error || !photoId) throw new Error(error ?? "Couldn't save the photo.");
        lastPhotoId = photoId;

        setStatus(`Looking for words in the photo${counter}…`);
        // The original file name lets our demo sample photos use pre-written suggestions if the AI is offline.
        await suggestLabels(photoId, file.name);
      }
      setStatus(null);
      // One photo: go straight to it so the family can check the words. Several: show them all.
      if (list.length === 1 && lastPhotoId) router.push(`/family/photos/${lastPhotoId}`);
      else router.refresh();
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Something went wrong.");
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  return (
    <div className="flex flex-col gap-3 rounded-2xl border-2 border-dashed border-primary/50 bg-white p-6">
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        multiple
        className="sr-only"
        id="photo-input"
        disabled={busy}
        onChange={(event) => handleFiles(event.target.files)}
      />
      <label
        htmlFor="photo-input"
        className={`flex min-h-16 cursor-pointer items-center justify-center gap-3 rounded-2xl bg-primary px-6 text-xl font-bold text-white hover:bg-primary-dark ${busy ? "pointer-events-none opacity-60" : ""}`}
      >
        <Icon name="plus" /> {busy ? "Working…" : "Add photos"}
      </label>
      <p className="text-base text-muted">
        Choose photos of family, friends, pets and favorite things. Our AI helper (Claude, by Anthropic) looks at each
        photo only to suggest words. Location data is removed before upload.
      </p>
      {status && (
        <p role="status" aria-live="polite" className="text-lg font-semibold">
          {status}
        </p>
      )}
    </div>
  );
}
