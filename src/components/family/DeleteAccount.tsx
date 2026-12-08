// "Delete all my data": permanently removes the account, photos, recordings and practice history.
// The family must type DELETE so this can't happen by accident.
"use client";

import { useActionState } from "react";
import { deleteAllData, type ActionResult } from "@/app/family/actions";
import { Icon } from "@/components/Icon";

export function DeleteAccount({ isDemo }: { isDemo: boolean }) {
  const [state, action, pending] = useActionState<ActionResult, FormData>(deleteAllData, {});

  return (
    <section className="flex flex-col gap-3 rounded-2xl bg-white p-6 shadow-sm ring-2 ring-caution/40">
      <h2 className="flex items-center gap-2 text-2xl font-bold text-caution">
        <Icon name="trash" /> Delete all my data
      </h2>
      <p className="text-lg">
        This permanently deletes your account, every photo, every voice recording and all practice history. It
        can&apos;t be undone.
      </p>
      {isDemo ? (
        <p className="text-lg text-muted">This is the shared demo account, so deleting is turned off here.</p>
      ) : (
        <form action={action} className="flex flex-col gap-3">
          <label className="flex flex-col gap-1 text-lg font-semibold">
            Type DELETE to confirm
            <input
              name="confirm"
              autoComplete="off"
              className="w-56 rounded-xl border-2 border-line px-4 py-3 text-lg font-normal"
            />
          </label>
          {state.error && <p role="alert" className="text-lg">{state.error}</p>}
          <button
            type="submit"
            disabled={pending}
            className="min-h-14 self-start rounded-2xl bg-caution px-8 text-xl font-bold text-white disabled:opacity-60"
          >
            {pending ? "Deleting…" : "Delete everything"}
          </button>
        </form>
      )}
    </section>
  );
}
