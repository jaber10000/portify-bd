"use client";
import { useEffect, useState } from "react";

let visits = 0; // counts page entries in this tab so the sweep direction can alternate

/** Black shade that sweeps off the screen on every page load or route change.
 *  Reload and first visit sweep bottom to top with a boot readout. Then it alternates right to left, bottom to top. */
export default function Curtain() {
  const [n] = useState(() => (typeof window === "undefined" ? 0 : visits++));
  const [gone, setGone] = useState(false);
  const dir = n % 2 === 0 ? "up" : "left";
  const boot = n === 0;
  useEffect(() => { const t = window.setTimeout(() => setGone(true), boot ? 1900 : 1250); return () => window.clearTimeout(t); }, [boot]);
  if (gone) return null;
  return (
    <div className={`curtain dir-${dir} ${boot ? "is-boot" : ""}`} aria-hidden="true">
      <i className="c3" /><i className="c2" /><i className="c1">
        {boot && <span className="curtain-hud"><b>PORTIFY</b><em>SYSTEM ONLINE</em><u /></span>}
      </i>
    </div>
  );
}
