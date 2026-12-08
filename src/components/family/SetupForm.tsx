// First-time set-up: who is the family helping? (One family account = one person practicing.)
"use client";

import { useActionState } from "react";
import { createPatient, type ActionResult } from "@/app/family/actions";

export function SetupForm() {
  const [state, action, pending] = useActionState<ActionResult, FormData>(createPatient, {});

  return (
    <form action={action} className="flex max-w-lg flex-col gap-5 rounded-2xl bg-white p-6 shadow-sm ring-1 ring-line">
      <h1 className="text-3xl font-bold">Welcome! Who will be practicing?</h1>
      <label className="flex flex-col gap-1 text-lg font-semibold">
        Their first name (or what the family calls them)
        <input
          name="name"
          required
          maxLength={60}
          placeholder="e.g. Grandpa Robert"
          className="rounded-xl border-2 border-line px-4 py-3 text-lg font-normal"
        />
      </label>
      <label className="flex flex-col gap-1 text-lg font-semibold">
        Patient-mode PIN (optional)
        <span className="text-base font-normal text-muted">
          4 numbers needed to leave the practice screen. Leave empty for no PIN.
        </span>
        <input
          name="pin"
          inputMode="numeric"
          pattern="\d{4}"
          maxLength={4}
          autoComplete="off"
          className="w-40 rounded-xl border-2 border-line px-4 py-3 text-lg font-normal tracking-[0.5em]"
        />
      </label>
      {state.error && <p role="alert" className="rounded-xl bg-soft p-3 text-lg">{state.error}</p>}
      <button
        type="submit"
        disabled={pending}
        className="min-h-14 rounded-2xl bg-primary px-6 text-xl font-bold text-white hover:bg-primary-dark disabled:opacity-60"
      >
        {pending ? "Saving…" : "Continue"}
      </button>
    </form>
  );
}
