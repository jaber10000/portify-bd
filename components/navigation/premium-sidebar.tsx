"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import BrandMark from "@/components/brand/brand-mark";

type Item = { href: string; label: string; icon: string };
type Group = { label: string; icon: string; items: Item[] };

const studentPrimary: Item[] = [
  { href: "/dashboard", label: "Overview", icon: "⌂" },
  { href: "/ai-resume-analyzer", label: "AI Resume Analyzer", icon: "▤" },
  { href: "/ai-portfolio-review", label: "AI Portfolio Review", icon: "✦" },
  { href: "/profile", label: "My Profile", icon: "♙" },
  { href: "/tools", label: "Career Toolkit", icon: "✧" },
  { href: "/focus", label: "Focus Mate", icon: "◷" },
  { href: "/notes", label: "My Notes", icon: "▧" },
  { href: "/showcase", label: "User Showcase", icon: "◈" },
  { href: "/help", label: "Help Center", icon: "?" },
];
const adminPrimary: Item[] = [
  { href: "/admin", label: "Overview", icon: "⌂" },
  { href: "/admin/profile", label: "My Profile", icon: "♙" },
  { href: "/admin/users", label: "Students", icon: "♙" },
  { href: "/admin/portfolios", label: "Portfolios", icon: "▤" },
  { href: "/admin/themes", label: "Theme Studio", icon: "◈" },
  { href: "/admin/ai-reviews", label: "AI Career Reviews", icon: "✦" },
  { href: "/admin/notes", label: "User Notes", icon: "▧" },
  { href: "/admin/reports", label: "Trust & Verification", icon: "⚑" },
  { href: "/admin/notifications", label: "Announcements", icon: "◉" },
  { href: "/admin/settings", label: "Configuration", icon: "⚙" },
  { href: "/admin/operations", label: "Platform Operations", icon: "✧" },
  { href: "/admin/toolbox", label: "Smart Toolbox", icon: "✦" },
  { href: "/admin/focus", label: "Focus Mate", icon: "◷" },
  { href: "/admin/notes", label: "My Notes", icon: "▧" },
  { href: "/admin/users", label: "User Showcase", icon: "◈" },
  { href: "/help", label: "Help Center", icon: "?" },
];
const toolboxItems: Item[] = [
    { href: "/toolbox", label: "All tools", icon: "▦" },
    { href: "/toolbox/qr", label: "QR & Link Generator", icon: "▦" },
    { href: "/toolbox/pdf", label: "PDF Toolkit", icon: "▤" },
    { href: "/toolbox/writing", label: "Writing Toolkit", icon: "✎" },
    { href: "/toolbox/save-box", label: "Quick Save Box", icon: "▧" },
    { href: "/toolbox/reminders", label: "Reminder Center", icon: "◷" },
    { href: "/toolbox/excel", label: "Excel Toolkit", icon: "▥" },
    { href: "/toolbox/ocr", label: "Image to Text (OCR)", icon: "⌗" },
    { href: "/toolbox/seo", label: "SEO Checker", icon: "◎" },
    { href: "/toolbox/screenshot", label: "Website Screenshots", icon: "▣" },
    { href: "/toolbox/favicon", label: "Favicon Generator", icon: "◉" },
    { href: "/toolbox/reading", label: "Reading Tracker", icon: "▭" },
    { href: "/toolbox/vault", label: "Digital Vault", icon: "▣" },
    { href: "/toolbox/typing", label: "Typing Speed Test", icon: "⌨" },
    { href: "/toolbox/icons", label: "Icon Explorer", icon: "✦" },
    { href: "/toolbox/colors", label: "Image Color Extractor", icon: "◐" },
];
const studentGroups: Group[] = [
  { label: "Resume Builder", icon: "▤", items: [
    { href: "/resume-builder", label: "ATS Resume Builder", icon: "▤" },
    { href: "/custom-resume", label: "Custom Resume Builder", icon: "✎" },
    { href: "/toolbox/ocr", label: "Scan CV to text (OCR)", icon: "⌗" },
    { href: "/toolbox/vault", label: "Certificates Vault", icon: "▣" },
  ]},
  { label: "Portfolio Builder", icon: "◈", items: [
    { href: "/website-builder", label: "Custom Portfolio Builder", icon: "◈" },
    { href: "/website-builder/templates", label: "Portfolio Templates", icon: "▦" },
    { href: "/toolbox/seo", label: "Portfolio SEO Checker", icon: "◎" },
    { href: "/toolbox/screenshot", label: "Site Screenshots", icon: "▣" },
    { href: "/toolbox/favicon", label: "Favicon Generator", icon: "◉" },
    { href: "/toolbox/icons", label: "Icon Explorer", icon: "✦" },
    { href: "/toolbox/colors", label: "Image Color Extractor", icon: "◐" },
  ]},
  { label: "Smart Toolbox", icon: "✦", items: toolboxItems },
];


export default function PremiumSidebar({
  role, collapsed, onToggle, onNavigate,
}: {
  role: "admin" | "student";
  collapsed: boolean;
  onToggle: () => void;
  onNavigate?: () => void;
}) {
  const pathname = usePathname();
  const [query, setQuery] = useState("");
  const [openGroups, setOpenGroups] = useState<string[]>([]);
  const isAdmin = role === "admin";
  const primary = isAdmin ? adminPrimary : studentPrimary;
  const groups = isAdmin ? [] : studentGroups;
  const matches = (label: string) => label.toLowerCase().includes(query.trim().toLowerCase());
  const visiblePrimary = primary.filter((item) => matches(item.label));
  const visibleGroups = groups.map((group) => ({ ...group, items: group.items.filter((item) => matches(item.label) || matches(group.label)) })).filter((group) => group.items.length);
  const active = (href: string) => href === "/admin" || href === "/dashboard" ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);
  const linkClass = (href: string) => `portify-side-link ${active(href) ? "is-active" : ""} ${collapsed ? "is-collapsed" : ""}`;

  return (
    <aside className={`portify-sidebar portify-sidebar-${role} ${collapsed ? "is-collapsed" : "is-expanded"}`} aria-label={`${role} navigation`}>
      <div className="portify-side-head">
        <Link href="/" className="portify-side-brand" title="Portify BD — go to home" aria-label="Portify BD home" onClick={onNavigate}>
          <span className="portify-side-logo"><BrandMark size={31} /></span>
          <span className="portify-side-brand-copy"><strong>Portify<span>BD.</span></strong><small>{isAdmin ? "Admin workspace" : "User workspace"}</small></span>
        </Link>
        <button type="button" onClick={onToggle} className="portify-side-toggle" aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"} title={collapsed ? "Expand sidebar" : "Collapse sidebar"}>
          <span>{collapsed ? "›" : "‹"}</span>
        </button>
      </div>

      {!collapsed && <div className="portify-side-search"><span aria-hidden="true">⌕</span><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search menu..." aria-label="Search navigation" /><kbd>⌘ K</kbd></div>}
      {collapsed && <button type="button" className="portify-side-search-icon" onClick={onToggle} title="Expand to search" aria-label="Expand sidebar to search">⌕</button>}

      <div className="portify-side-scroll">
        {!collapsed && <div className="portify-side-section-title"><span>WORKSPACE</span><i /></div>}
        <nav className="portify-side-nav">
          {visiblePrimary.map((item, index) => (
            <Link key={`${item.href}-${item.label}`} href={item.href} onClick={onNavigate} title={collapsed ? item.label : undefined} aria-label={item.label} className={linkClass(item.href)} style={{ "--side-delay": `${index * 35}ms` } as React.CSSProperties}>
              <span className="portify-side-icon">{item.icon}</span><span className="portify-side-label">{item.label}</span><span className="portify-side-active-mark" />
            </Link>
          ))}
        </nav>

        {visibleGroups.length > 0 && <div className="portify-side-groups">
          {!collapsed && <div className="portify-side-section-title"><span>{isAdmin ? "MANAGEMENT TOOLS" : "BUILD & CREATE"}</span><i /></div>}
          {visibleGroups.map((group) => {
            const expanded = openGroups.includes(group.label) || group.items.some((item) => active(item.href));
            return <div className={`portify-side-group ${expanded ? "is-open" : ""}`} key={group.label}>
              <button type="button" className="portify-side-group-trigger" onClick={() => collapsed ? onToggle() : setOpenGroups((current) => current.includes(group.label) ? current.filter((name) => name !== group.label) : [...current, group.label])} title={collapsed ? group.label : undefined}>
                <span className="portify-side-icon">{group.icon}</span><span className="portify-side-label">{group.label}</span>{!collapsed && <span className="portify-side-chevron">⌄</span>}
              </button>
              {!collapsed && <div className="portify-side-subnav">{group.items.map((item, index) => <Link key={`${item.href}-${item.label}`} href={item.href} onClick={onNavigate} className={`portify-side-sub-link ${active(item.href) ? "is-active" : ""}`} style={{ "--side-delay": `${index * 30}ms` } as React.CSSProperties}><span className="portify-side-sub-dot" />{item.label}</Link>)}</div>}
            </div>;
          })}
        </div>}
      </div>

      <div className="portify-side-footer">
        {!collapsed && <div className="portify-side-pro"><span className="portify-side-pro-icon">✦</span><div><strong>{isAdmin ? "Admin Control" : "Career Growth"}</strong><small>{isAdmin ? "Manage your platform" : "Keep building your future"}</small></div><span className="portify-side-pro-arrow">↗</span></div>}
        <div className="portify-side-profile" title={collapsed ? (isAdmin ? "Admin profile" : "User profile") : undefined}>
          <span className="portify-side-avatar">{isAdmin ? "A" : "S"}</span>
          {!collapsed && <span className="portify-side-profile-copy"><strong>{isAdmin ? "Administrator" : "User Account"}</strong><small>{isAdmin ? "Platform manager" : "Personal workspace"}</small></span>}
          {!collapsed && <span className="portify-side-profile-more">•••</span>}
        </div>
      </div>
    </aside>
  );
}
