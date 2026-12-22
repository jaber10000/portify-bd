import { createClient } from "@/lib/supabase/server";
import { isConfiguredAdminEmail } from "@/lib/auth/portal";
import Link from "next/link";
import { redirect } from "next/navigation";
import AuthShell from "@/components/auth/auth-shell";

function safeNextPath(value?: string) {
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

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (data.user) {
    if (isConfiguredAdminEmail(data.user.email)) redirect("/admin");
    redirect("/dashboard");
  }
  const params = await searchParams;
  const next = safeNextPath(params.next);
  const userLoginHref = `/login/user?next=${encodeURIComponent(next)}`;

  return (
    <AuthShell>
      <h1 className="text-3xl font-extrabold text-slate-900">Sign in</h1>
      <p className="mt-2 text-sm text-slate-500">Choose the account type you want to access.</p>
      <div className="mt-7 space-y-3">
        {[{ href: userLoginHref, icon: "♙", name: "User account", desc: "Create and manage your portfolio, profile and dashboard." },
          { href: "/admin/login", icon: "⚙", name: "Administrator", desc: "Platform analytics, users, moderation and settings." }].map((c) => (
          <Link key={c.name} href={c.href} className="choice">
            <span className="stat-icon grid h-11 w-11 shrink-0 place-items-center rounded-xl text-lg">{c.icon}</span>
            <span><b className="block text-slate-900">{c.name}</b><span className="text-sm text-slate-500">{c.desc}</span></span>
          </Link>
        ))}
      </div>
      <p className="mt-7 text-sm text-slate-600">New to Portify BD? <Link href="/register" className="font-semibold text-brand-700">Create a user account</Link></p>
    </AuthShell>
  );
}
