import type { ReactNode } from "react";
import Curtain from "@/components/ui/curtain";

/** Route wrapper: a black shade sweeps off on every navigation and reload, then the page settles in. */
export default function Template({ children }: { children: ReactNode }) {
  return (
    <>
      <Curtain />
      <div className="portify-route-transition min-h-full min-w-0 flex-1">{children}</div>
    </>
  );
}
