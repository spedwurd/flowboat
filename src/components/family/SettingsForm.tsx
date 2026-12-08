// Change the person's name and the Patient-mode PIN.
"use client";

import { useActionState, useState } from "react";
import { updateSettings, type ActionResult } from "@/app/family/actions";

export function SettingsForm({ name, hasPin }: { name: string; hasPin: boolean }) {
  const [state, action, pending] = useActionState<ActionResult, FormData>(updateSettings, {});
  const [pinChoice, setPinChoice] = useState<"keep" | "set" | "remove">("keep");

  return (
    <form action={action} className="flex flex-col gap-5 rounded-2xl bg-white p-6 shadow-sm ring-1 ring-line">
      <label className="flex flex-col gap-1 text-lg font-semibold">
        Name of the person practicing
        <input
          name="name"
          defaultValue={name}
          required
          maxLength={60}
          className="max-w-md rounded-xl border-2 border-line px-4 py-3 text-lg font-normal"
        />
      </label>

      <fieldset className="flex flex-col gap-2">
        <legend className="text-lg font-semibold">Patient-mode PIN</legend>
        <p className="text-base text-muted">
          {hasPin ? "A PIN is set." : "No PIN is set."} Leaving Patient mode always needs a 3-second press; a PIN adds
          one more step.
        </p>
        <input type="hidden" name="pinChoice" value={pinChoice} />
        <div className="flex flex-wrap gap-3">
          {(hasPin ? (["keep", "set", "remove"] as const) : (["keep", "set"] as const)).map((choice) => (
            <button
              key={choice}
              type="button"
              onClick={() => setPinChoice(choice)}
              aria-pressed={pinChoice === choice}
              className={`min-h-12 rounded-xl px-4 text-lg ring-1 ring-line ${pinChoice === choice ? "bg-primary font-bold text-white" : "bg-white"}`}
            >
              {choice === "keep" ? (hasPin ? "Keep PIN" : "No PIN") : choice === "set" ? (hasPin ? "Change PIN" : "Set a PIN") : "Remove PIN"}
            </button>
          ))}
        </div>
        {pinChoice === "set" && (
          <input
            name="pin"
            inputMode="numeric"
            pattern="\d{4}"
            maxLength={4}
            required
            autoComplete="off"
            placeholder="4 numbers"
            className="w-40 rounded-xl border-2 border-line px-4 py-3 text-lg tracking-[0.5em]"
          />
        )}
      </fieldset>

      {state.error && <p role="alert" className="rounded-xl bg-soft p-3 text-lg">{state.error}</p>}
      {state.message && <p role="status" className="rounded-xl bg-soft p-3 text-lg">{state.message}</p>}
      <button
        type="submit"
        disabled={pending}
        className="min-h-14 self-start rounded-2xl bg-primary px-8 text-xl font-bold text-white hover:bg-primary-dark disabled:opacity-60"
      >
        {pending ? "Saving…" : "Save settings"}
      </button>
    </form>
  );
}
