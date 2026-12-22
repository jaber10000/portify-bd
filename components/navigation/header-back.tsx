"use client";

import { usePathname } from "next/navigation";
import PageBack from "./page-back";

/** Back button for the public header: shown on every page except the home page. */
export default function HeaderBack() {
  const pathname = usePathname();
  if (pathname === "/") return null;
  return <PageBack fallback="/" />;
}
