"use client";

import React, { useState } from "react";
import { Flame } from "lucide-react";

const COLLAGE_IMAGE_URL = "https://files.catbox.moe/iqkmth.png";

const FALLBACK_POSTER_IMAGE =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="440" viewBox="0 0 320 440"><rect width="320" height="440" fill="#18181b"/><text x="50%" y="50%" dominant-baseline="middle" text-anchor="middle" fill="#71717a" font-family="sans-serif" font-size="14">Donghua Populer</text></svg>`
  );

interface PosterTile {
  id: string;
  label: string;
  row: 0 | 1;
  col: 0 | 1 | 2 | 3 | 4;
}

const POSTER_TILES: PosterTile[] = [
  { id: "tales-of-herding-gods", label: "Donghua Populer", row: 0, col: 0 },
  { id: "renegade-immortal", label: "Donghua Populer", row: 0, col: 1 },
  { id: "swallowed-star", label: "Donghua Populer", row: 0, col: 2 },
  { id: "soul-land-2", label: "Donghua Populer", row: 0, col: 3 },
  { id: "throne-of-seal", label: "Donghua Populer", row: 0, col: 4 },
  { id: "battle-through-the-heavens", label: "Donghua Populer", row: 1, col: 0 },
  { id: "beyond-times-gaze", label: "Donghua Populer", row: 1, col: 1 },
  { id: "tomb-of-fallen-gods", label: "Donghua Populer", row: 1, col: 2 },
  { id: "one-slash-to-the-heavens", label: "Donghua Populer", row: 1, col: 3 },
  { id: "way-of-choices", label: "Donghua Populer", row: 1, col: 4 },
];

export function PopularPosterGrid() {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [useFallback, setUseFallback] = useState(false);

  const proxiedUrl = `/api/image-proxy?url=${encodeURIComponent(COLLAGE_IMAGE_URL)}`;
  const activeImageSrc = useFallback ? FALLBACK_POSTER_IMAGE : proxiedUrl;

  return (
    <section aria-label="Donghua Populer" className="space-y-3">
      <div className="flex items-center gap-2">
        <Flame className="h-4 w-4 text-violet-400" />
        <h2 className="text-sm sm:text-base font-bold text-white">
          Donghua Populer
        </h2>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3 sm:gap-3.5">
        {POSTER_TILES.map((tile) => {
          const isActive = selectedId === tile.id;
          const posX = `${(tile.col / 4) * 100}%`;
          const posY = tile.row === 0 ? "0%" : "100%";

          return (
            <div
              key={tile.id}
              onClick={() =>
                setSelectedId((prev) => (prev === tile.id ? null : tile.id))
              }
              className={`group relative aspect-[3/4] w-full overflow-hidden rounded-xl border bg-[#18181B] select-none transition-all duration-300 ${
                isActive
                  ? "border-violet-500 shadow-[0_0_24px_rgba(124,58,237,0.35)] -translate-y-0.5"
                  : "border-white/10 hover:border-violet-500/50 hover:shadow-[0_8px_24px_rgba(0,0,0,0.45)] hover:-translate-y-0.5"
              }`}
            >
              {/* Elemen tersembunyi untuk memicu fallback jika gambar gagal dimuat */}
              {!useFallback && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={proxiedUrl}
                  alt={tile.label}
                  onError={() => setUseFallback(true)}
                  className="hidden"
                />
              )}

              {/* Potongan poster dari gambar kolase */}
              <div
                role="img"
                aria-label={tile.label}
                style={{
                  backgroundImage: `url("${activeImageSrc}")`,
                  backgroundSize: useFallback ? "cover" : "500% 200%",
                  backgroundPosition: useFallback ? "center" : `${posX} ${posY}`,
                  backgroundRepeat: "no-repeat",
                }}
                className="h-full w-full transition-transform duration-500 ease-out group-hover:scale-105 group-active:scale-100"
              />

              {/* Gradasi & kilau halus saat di-hover / dipilih */}
              <div
                className={`pointer-events-none absolute inset-0 transition-opacity duration-300 bg-gradient-to-t from-black/75 via-transparent to-black/35 ${
                  isActive ? "opacity-100" : "opacity-80 group-hover:opacity-100"
                }`}
              />

              {/* Badge Donghua Populer */}
              <div className="pointer-events-none absolute left-2 top-2 z-10">
                <span
                  className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[10px] font-bold tracking-wide backdrop-blur-md transition-colors duration-300 ${
                    isActive
                      ? "border-violet-400/70 bg-violet-600/90 text-white"
                      : "border-violet-500/30 bg-zinc-950/75 text-violet-200 group-hover:border-violet-400/60 group-hover:bg-violet-600/85 group-hover:text-white"
                  }`}
                >
                  {tile.label}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
