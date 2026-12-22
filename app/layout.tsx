import type { Metadata } from "next";
import { Suspense } from "react";
import { Inter, Plus_Jakarta_Sans, Geist_Mono } from "next/font/google";
import "./globals.css";
import "./theme.css";
import "./dark.css";
import "./portfolio-designs.css";
import "./resume-designs.css";
import "./motion.css";
import "./admin.css";
import "./rail.css";
import "./website-builder.css";
import "./toolbox.css";
import "./hud.css";
import AppearanceToggle from "@/components/ui/appearance";
import ScrollReveal from "@/components/ui/scroll-reveal";
import Ambient from "@/components/ui/ambient";
import AppRail from "@/components/navigation/app-rail";
import NavHistory from "@/components/navigation/nav-history";

const geistSans = Inter({ variable: "--font-geist-sans", subsets: ["latin"] });
const headingFont = Plus_Jakarta_Sans({ variable: "--font-heading", subsets: ["latin"], weight: ["600", "700", "800"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Portify BD | User Career Management Platform",
  description: "Manage your portfolio, resume, career preparation, study focus and personal workspace with Portify BD — an all-in-one user career management platform.",
  icons: { icon: [{ url: "/icon-192.png", sizes: "192x192", type: "image/png" }, { url: "/favicon.ico" }], apple: "/apple-icon.png" },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" data-theme="light" data-accent="violet" suppressHydrationWarning className={`${geistSans.variable} ${headingFont.variable} ${geistMono.variable} h-full antialiased`}>
      <head><script dangerouslySetInnerHTML={{ __html: `try{var d=document.documentElement,m=localStorage.getItem("portify-appearance")||(matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light");d.dataset.theme=m;d.style.colorScheme=m;var a=localStorage.getItem("portify-color-theme");if(a)d.dataset.accent=a}catch(e){}` }} /><link rel="preload" as="image" href="/icon-192.png" /></head>
      <body className="min-h-full flex flex-col"><Ambient /><ScrollReveal /><Suspense fallback={null}><NavHistory /></Suspense><Suspense fallback={null}><AppRail /></Suspense><Suspense fallback={null}>{children}</Suspense><AppearanceToggle /></body>
    </html>
  );
}