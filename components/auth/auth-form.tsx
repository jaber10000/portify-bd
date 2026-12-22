"use client";

import { useState } from "react";
import Link from "next/link";
import AuthShell from "@/components/auth/auth-shell";
import { useRouter, useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

type AuthFormProps = { mode: "login" | "register" };

function safeNextPath(value: string | null) {
  if (
    value &&
    value.startsWith("/") &&
    !value.startsWith("//") &&
    !value.startsWith("/\\") &&
    !value.startsWith("/admin")
  ) {
    return value;
  }
  return "/dashboard";
}

export default function AuthForm({ mode }: AuthFormProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const supabase = createClient();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const isRegister = mode === "register";
  const next = safeNextPath(searchParams.get("next"));
  const [show, setShow] = useState(false);
  const strength = [password.length >= 6, password.length >= 10, /[A-Z]/.test(password) && /[a-z]/.test(password), /\d|[^A-Za-z0-9]/.test(password)].filter(Boolean).length;
  const q = `?next=${encodeURIComponent(next)}`;

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError("");
    setMessage("");

    try {
      if (isRegister) {
        const configResponse = await fetch("/api/platform/config", { cache: "no-store" });
        const platformConfig = await configResponse.json();
        if (platformConfig.registrationEnabled === false) throw new Error("New user registrations are temporarily disabled by the platform administrator.");
        if (platformConfig.maintenanceMode === true) throw new Error("Portify BD is currently under maintenance. Please try again later.");
        const { data, error: authError } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: { full_name: name },
            emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`,
          },
        });
        if (authError) throw authError;

        if (data.session) {
          const portalResponse = await fetch("/api/auth/portal", { cache: "no-store" });
          const portal = await portalResponse.json();
          if (!portalResponse.ok) throw new Error(portal.error || "Could not determine account role.");
          router.replace(portal.destination || next);
          router.refresh();
        } else {
          setMessage("Account created. Please check your email and verify your account before logging in.");
        }
      } else {
        const { error: authError } = await supabase.auth.signInWithPassword({ email, password });
        if (authError) throw authError;
        const portalResponse = await fetch("/api/auth/portal", { cache: "no-store" });
        const portal = await portalResponse.json();
        if (!portalResponse.ok) throw new Error(portal.error || "Could not determine account role.");
        if (portal.role === "user") void fetch("/api/user/activity", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "Signed in" }) }).catch(() => undefined);
        router.replace(portal.destination || next);
        router.refresh();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthShell back="/login">
      <nav className="auth-tabs" aria-label="Account">
        <Link href={`/login/user${q}`} aria-current={!isRegister ? "page" : undefined}>Log in</Link>
        <Link href={`/register${q}`} aria-current={isRegister ? "page" : undefined}>Register</Link>
      </nav>
      <h1 className="text-3xl font-extrabold text-slate-900">{isRegister ? "Create your account" : "Welcome back"}</h1>
      <p className="mt-2 text-sm text-slate-500">{isRegister ? "Create an account to build your professional portfolio." : "Log in to continue creating your portfolio."}</p>
      <form onSubmit={handleSubmit} className="mt-7 space-y-4">
        {isRegister && <label className="block text-sm font-semibold text-slate-700">Full name<input required autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} className="auth-input" placeholder="Your name" /></label>}
        <label className="block text-sm font-semibold text-slate-700">Email address<input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className="auth-input" placeholder="you@example.com" /></label>
        <div>
          <div className="flex justify-between text-sm font-semibold text-slate-700"><label htmlFor="password">Password</label><button type="button" onClick={() => setShow((v) => !v)} className="text-xs text-brand-700">{show ? "Hide" : "Show"}</button></div>
          <input id="password" type={show ? "text" : "password"} required minLength={6} autoComplete={isRegister ? "new-password" : "current-password"} value={password} onChange={(e) => setPassword(e.target.value)} className="auth-input" placeholder="At least 6 characters" />
          {isRegister && <div className="meter" role="img" aria-label={`Password strength ${strength} of 4`}>{[1, 2, 3, 4].map((n) => <i key={n} className={n <= strength ? "on" : ""} />)}</div>}
        </div>
        {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
        {message && <p role="status" className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-700">{message}</p>}
        <button disabled={loading} className="auth-btn">{loading ? "Please wait..." : isRegister ? "Create account" : "Log in"}</button>
      </form>
    </AuthShell>
  );
}
