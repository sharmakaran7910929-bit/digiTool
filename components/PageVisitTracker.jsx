
"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

export default function PageVisitTracker() {
  const pathname = usePathname();

  useEffect(() => {
    if (!pathname) return;

    fetch("/api/page-visit", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        page: pathname,
        referrer: document.referrer || "Direct",
      }),
      keepalive: true,
    }).catch((error) => {
      console.error("Page visit tracking failed:", error);
    });

  }, [pathname]);

  return null;
}
