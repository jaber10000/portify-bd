"use client";

import { useEffect, useState } from "react";

/** Visible branded loader; reduced-motion users get a static ring. */
export default function PageLoader({ wait = false }: { wait?: boolean }) {
  const [visible, setVisible] = useState(true);
  const [exiting, setExiting] = useState(false);

  useEffect(() => {
    if (wait) return;
    const exitTimer = window.setTimeout(() => setExiting(true), 760);
    const removeTimer = window.setTimeout(() => setVisible(false), 900);
    return () => {
      window.clearTimeout(exitTimer);
      window.clearTimeout(removeTimer);
    };
  }, [wait]);

  if (!visible) return null;

  return (
    <div className={`portify-page-loader${wait ? " portify-page-loader--wait" : ""}${exiting ? " portify-page-loader--exit" : ""}`} role="status" aria-label="Loading Portify">
      <div className="portify-page-loader__content">
        <span className="portify-page-loader__badge">
          <span className="portify-page-loader__ring" />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/icon-192.png" alt="Portify" width={40} height={40} decoding="async" />
        </span>
        <span className="portify-page-loader__label">PORTIFY</span>
        <span className="portify-page-loader__caption">Preparing your workspace</span>
      </div>
    </div>
  );
}
