// One word to practice: edit it, confirm an AI suggestion, delete it, and record a voice hint.
"use client";

import { useState, useTransition } from "react";
import { confirmItem, deleteItem, updateItem } from "@/app/family/actions";
import type { Item } from "@/lib/types";
import { Icon } from "@/components/Icon";
import { VoiceRecorder } from "./VoiceRecorder";

interface Props {
  item: Item;
  patientId: string;
  patientName: string;
  voiceUrl?: string;
}

export function ItemCard({ item, patientId, patientName, voiceUrl }: Props) {
  const [word, setWord] = useState(item.word);
  const [hint, setHint] = useState(item.meaning_cue ?? "");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const isPerson = item.kind === "person";
  const changed = word !== item.word || hint !== (item.meaning_cue ?? "");

  function run(action: () => Promise<{ error?: string }>) {
    startTransition(async () => {
      const result = await action();
      setError(result.error ?? null);
    });
  }

  return (
    <article
      className={`flex flex-col gap-3 rounded-2xl bg-white p-4 shadow-sm ring-1 ${item.confirmed ? "ring-line" : "ring-2 ring-caution/60"}`}
    >
      <div className="flex items-center gap-2 text-base text-muted">
        <Icon name={isPerson ? "person" : "star"} className="size-5" />
        {isPerson ? "Person or pet" : "Thing"}
        {!item.confirmed && (
          <span className="ml-auto flex items-center gap-1 font-semibold text-caution">
            <Icon name="sparkle" className="size-5" /> AI suggestion: please check
          </span>
        )}
        {item.confirmed && (
          <span className="ml-auto flex items-center gap-1 text-calm">
            <Icon name="check" className="size-5" /> Ready to practice
          </span>
        )}
      </div>

      <label className="flex flex-col gap-1 text-base font-semibold">
        {isPerson ? "Name" : "Word"}
        <input
          value={word}
          maxLength={40}
          onChange={(event) => setWord(event.target.value)}
          className="rounded-xl border-2 border-line px-3 py-2 text-xl font-bold"
        />
      </label>
      <label className="flex flex-col gap-1 text-base font-semibold">
        {isPerson ? `Who are they to ${patientName}?` : "Hint (what it is or what it's for)"}
        <input
          value={hint}
          maxLength={120}
          onChange={(event) => setHint(event.target.value)}
          placeholder={isPerson ? "e.g. your grandson" : "e.g. Something you drink from."}
          className="rounded-xl border-2 border-line px-3 py-2 text-lg font-normal"
        />
      </label>

      <div className="flex flex-wrap gap-3">
        {changed ? (
          <button
            type="button"
            disabled={pending}
            onClick={() => run(() => updateItem(item.id, word, hint))}
            className="flex min-h-12 items-center gap-2 rounded-xl bg-primary px-5 text-lg font-bold text-white hover:bg-primary-dark disabled:opacity-60"
          >
            <Icon name="check" className="size-5" /> Save
          </button>
        ) : (
          !item.confirmed && (
            <button
              type="button"
              disabled={pending}
              onClick={() => run(() => confirmItem(item.id))}
              className="flex min-h-12 items-center gap-2 rounded-xl bg-calm px-5 text-lg font-bold text-white hover:bg-calm-dark disabled:opacity-60"
            >
              <Icon name="check" className="size-5" /> Yes, this is right
            </button>
          )
        )}
        <button
          type="button"
          disabled={pending}
          onClick={() => {
            if (confirm(`Remove “${item.word}”?`)) run(() => deleteItem(item.id));
          }}
          className="flex min-h-12 items-center gap-2 rounded-xl px-3 text-base text-caution hover:underline disabled:opacity-60"
        >
          <Icon name="trash" className="size-5" /> Remove
        </button>
      </div>
      {error && <p role="alert" className="text-base">{error}</p>}

      {item.confirmed && (
        <VoiceRecorder
          itemId={item.id}
          patientId={patientId}
          word={item.word}
          isPerson={isPerson}
          existingUrl={voiceUrl}
        />
      )}
    </article>
  );
}
