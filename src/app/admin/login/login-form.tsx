"use client";

import { useActionState } from "react";
import { CupIcon } from "@/components/icons";
import { login, type LoginState } from "./actions";

export function LoginForm({ action = login }: { action?: (prev: LoginState, fd: FormData) => Promise<LoginState> }) {
  const [state, formAction, pending] = useActionState(action, { error: null });

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[400px] flex-col justify-center px-5 py-10">
      <span className="flex h-10 w-10 items-center justify-center rounded-full bg-ink text-cream"><CupIcon className="h-5 w-5" /></span>
      <h1 className="mt-4 font-serif text-3xl font-semibold">Masuk Staf</h1>
      <p className="mt-1 text-sm text-muted">Khusus barista dan pemilik kafe.</p>

      <form action={formAction} className="mt-8 space-y-4">
        <div>
          <label htmlFor="email" className="text-sm font-medium">Email</label>
          <input id="email" name="email" type="email" required maxLength={150} autoComplete="username" inputMode="email" autoCapitalize="none"
            className="mt-1.5 h-12 w-full rounded-xl border border-line bg-card px-4 text-base outline-none focus:border-accent" />
        </div>
        <div>
          <label htmlFor="password" className="text-sm font-medium">Password</label>
          <input id="password" name="password" type="password" required maxLength={200} autoComplete="current-password"
            className="mt-1.5 h-12 w-full rounded-xl border border-line bg-card px-4 text-base outline-none focus:border-accent" />
        </div>
        {state.error && <p role="alert" className="rounded-xl border border-accent bg-card px-4 py-3 text-sm text-accent">{state.error}</p>}
        <button type="submit" disabled={pending}
          className="h-12 w-full rounded-xl bg-accent text-[15px] font-semibold text-card enabled:active:scale-[0.99] disabled:bg-faint">
          {pending ? "Memeriksa…" : "Masuk"}
        </button>
      </form>
    </main>
  );
}
