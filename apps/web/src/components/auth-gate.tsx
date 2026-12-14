"use client";

import type { Session } from "@supabase/supabase-js";
import { useEffect, useState, type ReactNode } from "react";
import { supabase } from "@/lib/supabase";

/** Renders children with the signed-in session, or a sign-in form. */
export function AuthGate({ children }: { children: (session: Session) => ReactNode }) {
  const [session, setSession] = useState<Session | null | undefined>(undefined);

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);

  if (!supabase) {
    return (
      <p className="text-red-600">
        Supabase isn&apos;t configured. Copy <code>apps/web/.env.example</code> to <code>.env.local</code> and fill it in.
      </p>
    );
  }
  if (session === undefined) return <p className="text-zinc-500">Loading…</p>;
  if (!session) return <SignIn />;
  return (
    <>
      <div className="mb-6 flex items-center justify-between text-sm text-zinc-500">
        <span>Signed in as {session.user.email}</span>
        <button className="underline" onClick={() => supabase!.auth.signOut()}>
          Sign out
        </button>
      </div>
      {children(session)}
    </>
  );
}

function SignIn() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(mode: "in" | "up") {
    setBusy(true);
    setMessage(null);
    const { error } =
      mode === "in"
        ? await supabase!.auth.signInWithPassword({ email, password })
        : await supabase!.auth.signUp({ email, password });
    setBusy(false);
    if (error) setMessage(error.message);
    else if (mode === "up") setMessage("Check your email to confirm your account, then sign in.");
  }

  return (
    <form
      className="flex max-w-sm flex-col gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        submit("in");
      }}
    >
      <h2 className="text-lg font-semibold">Sign in</h2>
      <input className="rounded border px-3 py-2" type="email" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} required />
      <input className="rounded border px-3 py-2" type="password" placeholder="Password" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={8} />
      <div className="flex gap-2">
        <button className="rounded bg-black px-4 py-2 text-white disabled:opacity-50 dark:bg-white dark:text-black" disabled={busy}>
          Sign in
        </button>
        <button type="button" className="rounded border px-4 py-2 disabled:opacity-50" disabled={busy} onClick={() => submit("up")}>
          Create account
        </button>
      </div>
      {message && <p className="text-sm text-zinc-600">{message}</p>}
    </form>
  );
}
