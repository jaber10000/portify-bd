"use client";
import { usePathname } from "next/navigation";
import PageBack from "@/components/navigation/page-back";
import NotificationBell from "@/components/dashboard/notification-bell";
import ThemeMode from "@/components/ui/theme-mode";
import UserNav from "@/components/home/user-nav";

export default function AdminShell({ children, title, subtitle }: { children: React.ReactNode; title: string; subtitle: string }) {
  const atRoot = usePathname() === "/admin";
  return (
    <div className="admin-shell hud-on min-h-screen bg-[#f8fafc] text-[#0f172a]">
      <main className="min-w-0 flex-1">
        <header className="sticky top-0 z-30 border-b border-[#e2e8f0] bg-white/85 backdrop-blur-xl">
          <div className="brand-bar" />
          <div className="flex items-center justify-between gap-4 px-4 py-4 sm:px-7 lg:px-9">
            <div className="flex min-w-0 items-center gap-3">
              {atRoot ? <PageBack fallback="/" label="Home" forceFallback /> : <PageBack fallback="/admin" />}
              <div className="min-w-0"><h1 className="truncate text-lg font-semibold tracking-tight">{title}</h1><p className="hidden truncate text-[13px] text-[#64748b] sm:block">{subtitle}</p></div>
            </div>
            <div className="flex items-center gap-2 sm:gap-3"><ThemeMode /><NotificationBell /><UserNav /></div>
          </div>
        </header>
        <div className="mx-auto max-w-[1500px] p-4 sm:p-7 lg:p-9">{children}</div>
      </main>
    </div>
  );
}
