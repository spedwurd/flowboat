// The sign-in / create-account form. useActionState shows the server action's error or message.
"use client";

import { useActionState, useState } from "react";
import { signIn, signUp, type AuthState } from "./actions";

export function LoginForm() {
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [signInState, signInAction, signingIn] = useActionState<AuthState, FormData>(signIn, {});
  const [signUpState, signUpAction, signingUp] = useActionState<AuthState, FormData>(signUp, {});
  const state = mode === "signin" ? signInState : signUpState;
  const pending = signingIn || signingUp;

  return (
    <form action={mode === "signin" ? signInAction : signUpAction} className="flex flex-col gap-4">
      <label className="flex flex-col gap-1 text-lg font-semibold">
        Email
        <input
          name="email"
          type="email"
          autoComplete="email"
          required
          className="rounded-xl border-2 border-line bg-white px-4 py-3 text-lg font-normal"
        />
      </label>
      <label className="flex flex-col gap-1 text-lg font-semibold">
        Password
        <input
          name="password"
          type="password"
          autoComplete={mode === "signin" ? "current-password" : "new-password"}
          minLength={mode === "signup" ? 8 : undefined}
          required
          className="rounded-xl border-2 border-line bg-white px-4 py-3 text-lg font-normal"
        />
      </label>

      {state.error && <p role="alert" className="rounded-xl bg-soft p-3 text-lg">{state.error}</p>}
      {state.message && <p role="status" className="rounded-xl bg-soft p-3 text-lg">{state.message}</p>}

      <button
        type="submit"
        disabled={pending}
        className="min-h-14 rounded-2xl bg-primary px-6 text-xl font-bold text-white hover:bg-primary-dark disabled:opacity-60"
      >
        {pending ? "One moment…" : mode === "signin" ? "Sign in" : "Create account"}
      </button>

      <button
        type="button"
        onClick={() => setMode(mode === "signin" ? "signup" : "signin")}
        className="min-h-12 text-lg text-primary underline underline-offset-4"
      >
        {mode === "signin" ? "New here? Create a family account" : "Already have an account? Sign in"}
      </button>
    </form>
  );
}
