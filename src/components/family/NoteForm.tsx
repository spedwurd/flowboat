// An optional short note about the photo ("Ethan's hockey game last winter").
// Conversation mode (Phase 3) uses it to ask warm questions about the photo.
"use client";

import { useState, useTransition } from "react";
import { saveNote } from "@/app/family/actions";

export function NoteForm({ photoId, initialNote }: { photoId: string; initialNote: string }) {
  const [note, setNote] = useState(initialNote);
  const [message, setMessage] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  return (
    <form
      className="flex flex-col gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        startTransition(async () => {
          const result = await saveNote(photoId, note);
          setMessage(result.error ?? result.message ?? null);
        });
      }}
    >
      <label htmlFor="note" className="text-lg font-semibold">
        About this photo (optional)
      </label>
      <textarea
        id="note"
        value={note}
        maxLength={500}
        rows={3}
        onChange={(event) => setNote(event.target.value)}
        placeholder="e.g. Ethan's hockey game last winter. He scored the winning goal!"
        className="rounded-xl border-2 border-line bg-white px-4 py-3 text-lg"
      />
      <div className="flex items-center gap-4">
        <button
          type="submit"
          disabled={pending || note === initialNote}
          className="min-h-12 rounded-xl bg-soft px-5 text-lg font-semibold text-primary hover:bg-line disabled:opacity-50"
        >
          {pending ? "Saving…" : "Save note"}
        </button>
        {message && <span role="status" className="text-base text-muted">{message}</span>}
      </div>
    </form>
  );
}
