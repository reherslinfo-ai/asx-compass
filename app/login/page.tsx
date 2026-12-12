"use client";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { supabaseBrowser } from "@/lib/supabase/client";
import { Spinner } from "@/components/ui";

export default function LoginPage() {
  const sb = useMemo(() => supabaseBrowser(), []);
  const router = useRouter();
  const [hasOwner, setHasOwner] = useState<boolean | null>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    sb.rpc("owner_exists").then(({ data, error }) => setHasOwner(error ? true : !!data));
  }, [sb]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      if (!hasOwner) {
        if (password !== confirm) throw new Error("Passwords don't match");
        const { error } = await sb.rpc("create_owner_account", { p_email: email, p_password: password });
        if (error) throw new Error(error.message);
      }
      const { error } = await sb.auth.signInWithPassword({ email: email.trim().toLowerCase(), password });
      if (error) throw new Error(error.message);
      router.replace("/");
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }

  const input = "w-full rounded-xl border border-line px-3 py-2.5 outline-none focus:border-accent";
  return (
    <div className="flex min-h-screen items-center justify-center px-4">
      <form onSubmit={submit} className="w-full max-w-sm rounded-2xl border border-line bg-panel p-6">
        <div className="mb-5 flex items-center gap-2 text-lg font-semibold">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent font-bold text-bg">A</span>
          ASX Compass
        </div>
        {hasOwner === null ? (
          <Spinner />
        ) : (
          <>
            <h1 className="text-base font-semibold">{hasOwner ? "Sign in" : "Create your account"}</h1>
            {!hasOwner && <p className="mt-1 text-sm text-muted">First visit: set the email and password you'll use to sign in. This can only be done once.</p>}
            <div className="mt-4 space-y-3">
              <input className={input} type="email" required placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
              <input className={input} type="password" required placeholder={hasOwner ? "Password" : "Password (10+ characters)"} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete={hasOwner ? "current-password" : "new-password"} />
              {!hasOwner && <input className={input} type="password" required placeholder="Confirm password" value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="new-password" />}
            </div>
            {error && <p className="mt-3 text-sm text-bad">{error}</p>}
            <button disabled={busy} className="mt-5 w-full rounded-xl bg-accent py-2.5 font-medium text-bg disabled:opacity-60">
              {busy ? <Spinner /> : hasOwner ? "Sign in" : "Create account"}
            </button>
          </>
        )}
      </form>
    </div>
  );
}
