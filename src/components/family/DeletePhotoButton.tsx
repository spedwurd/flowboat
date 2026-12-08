// Removes a photo, its words, recordings and practice history.
"use client";

import { useTransition } from "react";
import { deletePhoto } from "@/app/family/actions";
import { Icon } from "@/components/Icon";

export function DeletePhotoButton({ photoId }: { photoId: string }) {
  const [pending, startTransition] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() => {
        if (!confirm("Delete this photo, its words and voice hints? This can't be undone.")) return;
        startTransition(async () => {
          await deletePhoto(photoId);
        });
      }}
      className="flex min-h-11 items-center gap-2 self-start text-base text-caution hover:underline disabled:opacity-50"
    >
      <Icon name="trash" className="size-5" /> {pending ? "Deleting…" : "Delete this photo"}
    </button>
  );
}
