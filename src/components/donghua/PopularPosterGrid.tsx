"use client";

import React, { useState } from "react";
import { Flame } from "lucide-react";

const POSTER_IMAGE_URL = "https://files.catbox.moe/iqkmth.png";

const FALLBACK_POSTER_IMAGE =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630"><rect width="1200" height="630" fill="#18181b"/><text x="50%" y="50%" dominant-baseline="middle" text-anchor="middle" fill="#71717a" font-family="sans-serif" font-size="22">Donghua Populer</text></svg>`
  );

export function PopularPosterGrid() {
  const [highlighted, setHighlighted] = useState(false);
  const [useFallback, setUseFallback] = useState(false);

  const proxiedUrl = `/api/image-proxy?url=${encodeURIComponent(POSTER_IMAGE_URL)}`;
  const activeSrc = useFallback ? FALLBACK_POSTER_IMAGE : proxiedUrl;

  return (
    <section aria-label="Donghua Populer" className="space-y-3">
      <div className="flex items-center gap-2">
        <Flame className="h-4 w-4 text-violet-400" />
        <h2 className="text-sm sm:text-base font-bold text-white">
          Donghua Populer
        </h2>
      </div>

      <div
        onClick={() => setHighlighted((prev) => !prev)}
        className={`group relative w-full overflow-hidden rounded-2xl border bg-[#18181B] select-none transition-all duration-300 ${
          highlighted
            ? "border-violet-500/70 shadow-[0_0_28px_rgba(124,58,237,0.28)]"
            : "border-white/10 shadow-[0_10px_28px_rgba(0,0,0,0.45)] hover:border-violet-500/45"
        }`}
      >
        {/* Poster utuh tanpa dipisah */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={activeSrc}
          alt="Donghua Populer"
          onError={() => {
            if (!useFallback) setUseFallback(true);
          }}
          className="block w-full h-auto object-cover"
        />

        {/* Efek gradasi lembut di sisi kiri, kanan, dan bawah */}
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#09090B]/55 via-transparent to-[#09090B]/55" />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#09090B]/70 via-transparent to-black/25" />

        {/* Efek glow tipis di sisi tepi dalam */}
        <div
          className={`pointer-events-none absolute inset-0 rounded-2xl ring-1 ring-inset transition-all duration-300 ${
            highlighted
              ? "ring-violet-400/50 shadow-[inset_0_0_24px_rgba(139,92,246,0.25)]"
              : "ring-white/10 group-hover:ring-violet-400/35 group-hover:shadow-[inset_0_0_18px_rgba(124,58,237,0.16)]"
          }`}
        />

        {/* Label tulisan Donghua Populer */}
        <div className="pointer-events-none absolute left-3 top-3 z-10">
          <span
            className={`inline-flex items-center rounded-lg border px-2.5 py-1 text-[11px] font-bold tracking-wide backdrop-blur-md transition-colors duration-300 ${
              highlighted
                ? "border-violet-400/70 bg-violet-600/90 text-white"
                : "border-violet-500/35 bg-zinc-950/75 text-violet-200 group-hover:border-violet-400/60 group-hover:bg-violet-600/85 group-hover:text-white"
            }`}
          >
            Donghua Populer
          </span>
        </div>
      </div>
    </section>
  );
}
