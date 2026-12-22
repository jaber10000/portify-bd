"use client";

import { useState } from "react";
import Link from "next/link";
import AuthShell from "@/components/auth/auth-shell";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

const devMode = process.env.NODE_ENV !== "production";

function friendlyAuthError(message: string) {
  const value = message.toLowerCase();
  if (value.includes("invalid login credentials")) return "Email or password is incorrect. Check the admin account in Supabase Authentication → Users.";
  if (value.includes("email not confirmed")) return "This email has not been confirmed. Confirm the admin email in Supabase before signing in.";
  if (value.includes("too many requests")) return "Too many login attempts. Wait a little and try again.";
  return message;
}

export default function AdminLoginForm() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [seedBusy, setSeedBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function login(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true); setError(""); setNotice("");
    try {
      const supabase = createClient();
      const { error: authError } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
      if (authError) throw authError;
      const roleResponse = await fetch("/api/auth/portal", { cache: "no-store" });
      const role = await roleResponse.json();
      if (!roleResponse.ok || role.role !== "admin") {
        await supabase.auth.signOut();
        throw new Error("This account is not an authorized administrator. Use the user login or add this email to PORTIFY_ADMIN_EMAILS on the server.");
      }
      router.replace("/admin");
      router.refresh();
    } catch (err) {
      setError(friendlyAuthError(err instanceof Error ? err.message : "Admin login failed."));
    } finally {
      setBusy(false);
    }
  }

  async function seed() {
    setSeedBusy(true); setError(""); setNotice("");
    try {
      const response = await fetch("/api/admin/demo-seed", { method: "POST" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not prepare demo admin.");
      setNotice(result.message || "Demo admin setup request completed. Use the credentials configured by your project.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not prepare demo admin.");
    } finally {
      setSeedBusy(false);
    }
  }

  return (
    <AuthShell back="/login" title="A clearer view of your platform.">
          <h1 className="text-3xl font-extrabold text-slate-900">Admin sign in</h1>
          <p className="mt-2 text-sm text-slate-500">Use an administrator account authorized by your server configuration.</p>

          <form onSubmit={login} className="mt-8 space-y-5">
            <label className="block text-sm font-bold text-slate-700">Admin email
              <input type="email" required autoComplete="username" placeholder="admin@example.com" value={email} onChange={event => setEmail(event.target.value)} className="mt-2.5 w-full rounded-xl border border-slate-200 bg-slate-50/60 px-4 py-3.5 text-sm font-normal outline-none transition placeholder:text-slate-400 focus:border-brand-400 focus:bg-white focus:ring-4 focus:ring-brand-100" />
            </label>
            <label className="block text-sm font-bold text-slate-700">Password
              <input type="password" required autoComplete="current-password" placeholder="Enter your password" value={password} onChange={event => setPassword(event.target.value)} className="mt-2.5 w-full rounded-xl border border-slate-200 bg-slate-50/60 px-4 py-3.5 text-sm font-normal outline-none transition placeholder:text-slate-400 focus:border-brand-400 focus:bg-white focus:ring-4 focus:ring-brand-100" />
            </label>
            {error && <p role="alert" className="rounded-xl border border-rose-100 bg-rose-50 px-4 py-3 text-sm leading-6 text-rose-700">{error}</p>}
            {notice && <p role="status" className="rounded-xl border border-emerald-100 bg-emerald-50 px-4 py-3 text-sm leading-6 text-emerald-800">{notice}</p>}
            <button disabled={busy} className="flex w-full items-center justify-center gap-2 rounded-xl bg-brand-700 px-5 py-3.5 text-sm font-bold text-white shadow-lg shadow-brand-700/15 transition hover:-translate-y-0.5 hover:bg-brand-800 disabled:translate-y-0 disabled:opacity-60">{busy ? "Signing in…" : "Sign in to admin"}<span aria-hidden="true">→</span></button>
          </form>

          {devMode && <div className="mt-6 rounded-xl border border-amber-200 bg-amber-50/80 p-4">
            <p className="text-xs font-extrabold uppercase tracking-wider text-amber-900">Local development helper</p>
            <p className="mt-1.5 text-xs leading-5 text-amber-800">Creates the demo admin only when the development seed endpoint is configured. It does not reset an existing account password.</p>
            <button type="button" onClick={seed} disabled={seedBusy} className="mt-3 rounded-lg border border-amber-300 bg-white px-3.5 py-2.5 text-xs font-bold text-amber-900 transition hover:bg-amber-100 disabled:opacity-50">{seedBusy ? "Preparing…" : "Prepare demo admin"}</button>
          </div>}
          <div className="mt-7 flex flex-col items-center gap-3 border-t border-slate-100 pt-6">
            <Link href="/login" className="text-sm font-semibold text-slate-500 transition hover:text-brand-700">← Back to account selection</Link>
            <p className="text-[11px] text-slate-400">Admin access is checked again on the server after sign in.</p>
          </div>
    </AuthShell>
  );
}
