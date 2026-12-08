// Add a person/pet (the family types the name: we never use face recognition) or a thing.
"use client";

import { useState, useTransition } from "react";
import { addItem } from "@/app/family/actions";
import type { ItemKind } from "@/lib/cues";
import { Icon } from "@/components/Icon";

export function AddItemForm({ photoId, patientName }: { photoId: string; patientName: string }) {
  const [kind, setKind] = useState<ItemKind | null>(null);
  const [word, setWord] = useState("");
  const [hint, setHint] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  if (!kind) {
    return (
      <div className="flex flex-col gap-3 sm:flex-row">
        <button
          type="button"
          onClick={() => setKind("person")}
          className="flex min-h-14 flex-1 items-center justify-center gap-2 rounded-xl border-2 border-primary bg-white px-4 text-lg font-semibold text-primary hover:bg-soft"
        >
          <Icon name="person" className="size-6" /> Add a person or pet
        </button>
        <button
          type="button"
          onClick={() => setKind("object")}
          className="flex min-h-14 flex-1 items-center justify-center gap-2 rounded-xl border-2 border-primary bg-white px-4 text-lg font-semibold text-primary hover:bg-soft"
        >
          <Icon name="plus" className="size-6" /> Add a thing
        </button>
      </div>
    );
  }

  const isPerson = kind === "person";
  return (
    <form
      className="flex flex-col gap-3 rounded-2xl bg-white p-4 ring-2 ring-primary"
      onSubmit={(event) => {
        event.preventDefault();
        startTransition(async () => {
          const result = await addItem(photoId, kind, word, hint);
          if (result.error) {
            setError(result.error);
            return;
          }
          setKind(null);
          setWord("");
          setHint("");
          setError(null);
        });
      }}
    >
      <label className="flex flex-col gap-1 text-lg font-semibold">
        {isPerson ? "Their name, as " + patientName + " would say it" : "The word"}
        <input
          value={word}
          onChange={(event) => setWord(event.target.value)}
          maxLength={40}
          required
          autoFocus
          placeholder={isPerson ? "e.g. Ethan" : "e.g. teapot"}
          className="rounded-xl border-2 border-line px-4 py-3 text-lg font-normal"
        />
      </label>
      <label className="flex flex-col gap-1 text-lg font-semibold">
        {isPerson ? `Who are they to ${patientName}?` : "A hint: what is it, or what is it for?"}
        <input
          value={hint}
          onChange={(event) => setHint(event.target.value)}
          maxLength={120}
          placeholder={isPerson ? "e.g. your grandson" : "e.g. You make tea in it."}
          className="rounded-xl border-2 border-line px-4 py-3 text-lg font-normal"
        />
      </label>
      {error && <p role="alert" className="text-base">{error}</p>}
      <div className="flex gap-3">
        <button
          type="submit"
          disabled={pending}
          className="min-h-12 rounded-xl bg-primary px-6 text-lg font-bold text-white hover:bg-primary-dark disabled:opacity-60"
        >
          {pending ? "Adding…" : "Add"}
        </button>
        <button type="button" onClick={() => setKind(null)} className="min-h-12 px-4 text-lg text-muted hover:underline">
          Cancel
        </button>
      </div>
    </form>
  );
}
