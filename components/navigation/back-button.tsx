"use client";

import { usePathname, useRouter } from "next/navigation";

export default function BackButton() {
  const router = useRouter();
  const pathname = usePathname();

  // Keep the global shortcut out of the landing page and account chooser.
  if (pathname === "/" || pathname === "/login" || pathname === "/admin/login") return null;

  function goBack() {
    if (pathname === "/dashboard" || pathname === "/admin" || pathname.startsWith("/admin/")) {
      router.push("/");
      return;
    }
    if (typeof window !== "undefined" && window.history.length > 1) {
      router.back();
      return;
    }
    if (pathname.startsWith("/admin/")) router.push("/admin");
    else if (pathname.startsWith("/create-portfolio/")) router.push("/create-portfolio");
    else if (pathname.startsWith("/dashboard")) router.push("/dashboard");
    else router.push("/");
  }

  return (
    <button
      type="button"
      onClick={goBack}
      aria-label="Go back"
      title="Go back"
      className="portify-back-button"
    >
      <span aria-hidden="true">←</span>
      <span>Back</span>
    </button>
  );
}
