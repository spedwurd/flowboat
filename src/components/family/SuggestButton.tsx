// Asks the AI (again) for word suggestions for this photo.
"use client";

import { useState, useTransition } from "react";
import { suggestLabels } from "@/app/family/actions";
import { Icon } from "@/components/Icon";

export function SuggestButton({ photoId }: { photoId: string }) {
  const [message, setMessage] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  return (
    <div className="flex flex-col gap-2 rounded-2xl bg-soft p-4">
      <button
        type="button"
        disabled={pending}
        onClick={() =>
          startTransition(async () => {
            const result = await suggestLabels(photoId);
            setMessage(result.error ?? result.message ?? null);
          })
        }
        className="flex min-h-12 items-center justify-center gap-2 rounded-xl bg-white px-5 text-lg font-semibold text-primary ring-1 ring-line hover:bg-cream disabled:opacity-60"
      >
        <Icon name="sparkle" className="size-6" /> {pending ? "Looking at the photo…" : "Suggest more words with AI"}
      </button>
      <p className="text-sm text-muted">The photo is sent to Claude (Anthropic) only to suggest words. People are never identified.</p>
      {message && <p role="status" className="text-base">{message}</p>}
    </div>
  );
}
