"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { Play, Info, ChevronLeft, ChevronRight, Sparkles } from "lucide-react";
import { ScrapedCatalogItem } from "@/scrapers/types";

interface HeroSliderProps {
  items: ScrapedCatalogItem[];
}

const FALLBACK_POSTER =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="300" height="400" viewBox="0 0 300 400"><rect width="300" height="400" fill="#18181b"/><text x="50%" y="50%" dominant-baseline="middle" text-anchor="middle" fill="#52525b" font-family="sans-serif" font-size="14">No Poster</text></svg>`
  );

export function HeroSlider({ items }: HeroSliderProps) {
  const slides = items.slice(0, 5);
  const [current, setCurrent] = useState(0);

  useEffect(() => {
    if (slides.length <= 1) return;
    const timer = setInterval(() => {
      setCurrent((prev) => (prev + 1) % slides.length);
    }, 6000);
    return () => clearInterval(timer);
  }, [slides.length]);

  if (slides.length === 0) return null;
  const activeItem = slides[current];
  const safeCover = activeItem.cover
    ? `/api/image-proxy?url=${encodeURIComponent(activeItem.cover)}`
    : FALLBACK_POSTER;

  return (
    <section className="relative mx-auto max-w-7xl px-4 pt-4 sm:px-6">
      <div className="relative h-[340px] sm:h-[420px] w-full overflow-hidden rounded-3xl border border-white/10 bg-[#18181B]">
        {/* Background Blur & Poster */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={safeCover}
          alt={activeItem.title}
          onError={(e) => {
            e.currentTarget.src = FALLBACK_POSTER;
          }}
          className="absolute inset-0 h-full w-full object-cover object-center scale-105 blur-[2px] opacity-45 transition-all duration-700"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#09090B] via-[#09090B]/60 to-transparent" />
        <div className="absolute inset-0 bg-gradient-to-r from-[#09090B] via-[#09090B]/75 to-transparent" />

        {/* Content */}
        <div className="relative z-10 flex h-full items-end sm:items-center justify-between p-6 sm:p-10">
          <div className="max-w-xl space-y-3 sm:space-y-4">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-violet-600/20 border border-violet-500/30 px-3 py-1 text-xs font-semibold text-violet-300">
              <Sparkles className="h-3.5 w-3.5" />
              Featured Donghua #{current + 1}
            </div>

            <h1 className="line-clamp-2 text-2xl sm:text-4xl font-extrabold tracking-tight text-white">
              {activeItem.title}
            </h1>

            <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-zinc-300">
              <span className="rounded bg-white/10 px-2 py-0.5">{activeItem.type || "ONA"}</span>
              {activeItem.epBadge && (
                <span className="rounded bg-violet-600/30 text-violet-300 px-2 py-0.5">
                  {activeItem.epBadge}
                </span>
              )}
              <span>• Subtitle Indonesia</span>
            </div>

            <div className="flex items-center gap-3 pt-2">
              <Link
                href={`/donghua/${activeItem.slug}`}
                className="inline-flex items-center gap-2 rounded-full bg-violet-600 px-6 py-2.5 text-sm font-bold text-white shadow-[0_0_20px_rgba(124,58,237,0.5)] hover:bg-violet-500 transition"
              >
                <Play className="h-4 w-4 fill-white" />
                Watch Now
              </Link>
              <Link
                href={`/donghua/${activeItem.slug}`}
                className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-5 py-2.5 text-sm font-semibold text-zinc-200 backdrop-blur-md hover:bg-white/10 transition"
              >
                <Info className="h-4 w-4" />
                Detail
              </Link>
            </div>
          </div>

          {/* Poster Samping (Desktop Only) */}
          <div className="hidden md:block shrink-0">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={safeCover}
              alt={activeItem.title}
              onError={(e) => {
                e.currentTarget.src = FALLBACK_POSTER;
              }}
              className="h-72 w-48 rounded-2xl object-cover border border-white/15 shadow-2xl"
            />
          </div>
        </div>

        {/* Navigation Arrows & Dots */}
        {slides.length > 1 && (
          <>
            <button
              type="button"
              onClick={() => setCurrent((prev) => (prev - 1 + slides.length) % slides.length)}
              aria-label="Sebelumnya"
              className="hidden sm:flex absolute left-3 top-1/2 -translate-y-1/2 z-20 h-9 w-9 items-center justify-center rounded-full bg-black/50 text-white border border-white/10 hover:bg-violet-600 transition"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={() => setCurrent((prev) => (prev + 1) % slides.length)}
              aria-label="Berikutnya"
              className="hidden sm:flex absolute right-3 top-1/2 -translate-y-1/2 z-20 h-9 w-9 items-center justify-center rounded-full bg-black/50 text-white border border-white/10 hover:bg-violet-600 transition"
            >
              <ChevronRight className="h-5 w-5" />
            </button>

            <div className="absolute bottom-4 right-6 z-20 flex items-center gap-1.5">
              {slides.map((_, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setCurrent(idx)}
                  aria-label={`Slide ${idx + 1}`}
                  className={`h-1.5 rounded-full transition-all ${
                    current === idx ? "w-6 bg-violet-500" : "w-1.5 bg-white/30"
                  }`}
                />
              ))}
            </div>
          </>
        )}
      </div>
    </section>
  );
}
