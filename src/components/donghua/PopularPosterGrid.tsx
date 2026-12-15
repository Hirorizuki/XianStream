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

      <style jsx>{`
        @keyframes orbitClockwise {
          0% {
            transform: translate(-50%, -50%) rotate(0deg);
          }
          100% {
            transform: translate(-50%, -50%) rotate(360deg);
          }
        }

        @keyframes orbitCounterClockwise {
          0% {
            transform: translate(-50%, -50%) rotate(360deg);
          }
          100% {
            transform: translate(-50%, -50%) rotate(0deg);
          }
        }

        .yang-orbit {
          position: absolute;
          left: 50%;
          top: 50%;
          width: 240%;
          height: 240%;
          background: conic-gradient(
            from 0deg,
            transparent 0deg,
            transparent 290deg,
            rgba(255, 255, 255, 0.25) 315deg,
            rgba(250, 204, 21, 0.85) 340deg,
            rgba(255, 255, 255, 0.95) 352deg,
            transparent 360deg
          );
          animation: orbitClockwise 9s linear infinite;
          will-change: transform;
        }

        .yin-orbit {
          position: absolute;
          left: 50%;
          top: 50%;
          width: 240%;
          height: 240%;
          background: conic-gradient(
            from 180deg,
            transparent 0deg,
            transparent 290deg,
            rgba(99, 102, 241, 0.35) 315deg,
            rgba(168, 85, 247, 0.9) 340deg,
            rgba(192, 132, 252, 0.95) 352deg,
            transparent 360deg
          );
          animation: orbitCounterClockwise 9s linear infinite;
          will-change: transform;
        }
      `}</style>

      {/* Bingkai luar dengan efek cahaya Yin & Yang berlawanan arah */}
      <div
        onClick={() => setHighlighted((prev) => !prev)}
        className={`group relative w-full overflow-hidden rounded-2xl p-[2px] select-none transition-all duration-300 ${
          highlighted
            ? "shadow-[0_0_28px_rgba(139,92,246,0.35)]"
            : "shadow-[0_10px_28px_rgba(0,0,0,0.5)] hover:shadow-[0_0_24px_rgba(124,58,237,0.28)]"
        }`}
      >
        {/* Cahaya Yang (searah jarum jam: terang/keemasan lembut) */}
        <div
          aria-hidden="true"
          className={`pointer-events-none yang-orbit transition-opacity duration-300 ${
            highlighted ? "opacity-100" : "opacity-80 group-hover:opacity-100"
          }`}
        />

        {/* Cahaya Yin (berlawanan arah jarum jam: violet/indigo) */}
        <div
          aria-hidden="true"
          className={`pointer-events-none yin-orbit transition-opacity duration-300 ${
            highlighted ? "opacity-100" : "opacity-80 group-hover:opacity-100"
          }`}
        />

        {/* Wadah dalam poster */}
        <div className="relative w-full overflow-hidden rounded-[14px] bg-[#18181B]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={activeSrc}
            alt="Donghua Populer"
            onError={() => {
              if (!useFallback) setUseFallback(true);
            }}
            className="block w-full h-auto object-cover"
          />

          {/* Gradasi halus di sisi kiri & kanan agar menyatu dengan frame */}
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#09090B]/45 via-transparent to-[#09090B]/45" />
          <div
            className={`pointer-events-none absolute inset-0 rounded-[14px] transition-shadow duration-300 ${
              highlighted
                ? "shadow-[inset_0_0_20px_rgba(168,85,247,0.25)]"
                : "shadow-[inset_0_0_14px_rgba(0,0,0,0.35)]"
            }`}
          />
        </div>
      </div>
    </section>
  );
}
