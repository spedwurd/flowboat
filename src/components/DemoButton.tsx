// "Try the demo" button: signs into the seeded demo family (see scripts/seed-demo.ts).
"use client";

import { useActionState } from "react";
import { startDemo } from "@/app/actions";
import { Icon } from "./Icon";

export function DemoButton() {
  const [state, action, pending] = useActionState(async () => (await startDemo()) ?? null, null);

  return (
    <form action={action} className="flex flex-col gap-2">
      <button
        type="submit"
        disabled={pending}
        className="flex min-h-16 w-full items-center justify-center gap-3 rounded-2xl bg-primary px-8 text-xl font-bold text-white hover:bg-primary-dark disabled:opacity-60"
      >
        <Icon name="play" /> {pending ? "Opening the demo…" : "Try the demo"}
      </button>
      {state?.error && (
        <p role="alert" className="text-base text-muted">
          {state.error}
        </p>
      )}
    </form>
  );
}
