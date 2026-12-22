"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";

type Profile = { name: string; email: string; image: string };

export default function UserNav() {
  // undefined = still checking, null = logged out
  const [profile, setProfile] = useState<Profile | null | undefined>(undefined);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const supabase = createClient();
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      const user = session?.user;
      setProfile(
        user
          ? { name: user.user_metadata?.full_name || user.email?.split("@")[0] || "My Profile", email: user.email ?? "", image: user.user_metadata?.avatar_url || user.user_metadata?.profile_image || "" }
          : null
      );
    });
    const onProfileUpdated = (event: Event) => {
      const detail = (event as CustomEvent<{ fullName?: string; profileImage?: string }>).detail;
      setProfile(current => current ? { ...current, name: detail?.fullName || current.name, image: detail?.profileImage || "" } : current);
    };
    window.addEventListener("portify-profile-updated", onProfileUpdated);
    return () => { data.subscription.unsubscribe(); window.removeEventListener("portify-profile-updated", onProfileUpdated); };
  }, []);

  async function handleLogout() {
    await createClient().auth.signOut();
    setOpen(false);
  }

  if (profile === undefined) {
    return <div className="h-10 w-28 animate-pulse rounded-lg bg-slate-100" />;
  }

  if (!profile) {
    return (
      <div className="flex items-center gap-3">
        <Link href="/login" className="rounded-md px-3 py-2 text-sm font-medium text-slate-600 hover:text-slate-950">Login</Link>
        <Link href="/login" className="hidden btn-ink rounded-md px-4 py-2 text-sm font-medium sm:block">Build Portfolio</Link>
      </div>
    );
  }

  const menuItem = "block w-full px-4 py-2.5 text-left text-sm font-medium hover:bg-slate-50";

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        className="flex items-center gap-2 rounded-full border border-slate-200 py-1 pl-1 pr-3 hover:bg-slate-50"
      >
        {profile.image ? <img src={profile.image} alt="Profile" className="h-8 w-8 rounded-full object-cover" /> : <span className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-600 text-sm font-semibold uppercase text-white">{profile.name.charAt(0)}</span>}
        <span className="max-w-32 truncate text-sm font-semibold">{profile.name}</span>
        <span aria-hidden className="text-xs text-slate-400">▾</span>
      </button>

      {open && (
        <div className="absolute right-0 z-20 mt-2 w-60 overflow-hidden rounded-xl border border-slate-200 bg-white py-1 shadow-xl">
          <div className="border-b border-slate-100 px-4 py-3">
            <p className="truncate text-sm font-bold">{profile.name}</p>
            <p className="truncate text-xs text-slate-500">{profile.email}</p>
          </div>
          <Link href="/dashboard" onClick={() => setOpen(false)} className={menuItem}>Dashboard</Link>
          <Link href="/profile" onClick={() => setOpen(false)} className={menuItem}>Profile Management</Link>
          <button type="button" onClick={handleLogout} className={`${menuItem} border-t border-slate-100 text-red-600`}>Log out</button>
        </div>
      )}
    </div>
  );
}
