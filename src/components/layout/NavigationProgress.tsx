"use client";

import React, { useEffect, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";

export function NavigationProgress() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [loading, setLoading] = useState(false);

  // Matikan loading bar segera setelah halaman baru selesai muncul
  useEffect(() => {
    setLoading(false);
  }, [pathname, searchParams]);

  // Deteksi klik pada link internal secara instan (0 ms)
  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      const target = (e.target as HTMLElement)?.closest("a");
      if (!target) return;

      const href = target.getAttribute("href");
      const targetAttr = target.getAttribute("target");

      if (
        !href ||
        href.startsWith("#") ||
        href.startsWith("http") ||
        href.startsWith("mailto:") ||
        targetAttr === "_blank"
      ) {
        return;
      }

      const currentUrl = `${window.location.pathname}${window.location.search}`;
      if (href !== currentUrl) {
        setLoading(true);
      }
    };

    document.addEventListener("click", handleClick, true);
    return () => document.removeEventListener("click", handleClick, true);
  }, []);

  if (!loading) return null;

  return (
    <div className="fixed top-0 left-0 right-0 z-[9999] h-1 bg-violet-950/50 overflow-hidden pointer-events-none">
      <div className="h-full w-2/3 bg-gradient-to-r from-violet-500 via-fuchsia-400 to-violet-500 animate-[pulse_0.8s_ease-in-out_infinite] rounded-r-full shadow-[0_0_12px_rgba(167,139,250,0.9)]" />
    </div>
  );
}
