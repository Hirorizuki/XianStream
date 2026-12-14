"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { Play, ChevronRight, Sparkles } from "lucide-react";

export interface HeroBannerItem {
  id: string;
  title: string;
  subtitle?: string | null;
  imageUrl: string;
  ctaText: string;
  ctaLink: string;
}

export function HeroBanner({ banners }: { banners: HeroBannerItem[] }) {
  const [current, setCurrent] = useState(0);

  useEffect(() => {
    if (banners.length <= 1) return;
    const interval = setInterval(() => {
      setCurrent((prev) => (prev + 1) % banners.length);
    }, 6000);
    return () => clearInterval(interval);
  }, [banners.length]);

  if (banners.length === 0) return null;

  const active = banners[current];

  const handleNext = () => {
    setCurrent((prev) => (prev + 1) % banners.length);
  };

  return (
    <section className="relative mx-auto max-w-7xl px-4 pt-3 sm:px-6 lg:px-8">
      <div className="relative h-[380px] w-full overflow-hidden rounded-3xl border border-[#232334]/80 bg-[#12121B] shadow-2xl sm:h-[440px] lg:h-[480px]">
        {/* Background Image */}
        <Image
          key={active.id}
          src={active.imageUrl}
          alt={active.title}
          fill
          priority
          className="object-cover object-center transition-all duration-700"
        />

        {/* Cinematic Gradient Overlays */}
        <div className="absolute inset-0 bg-hero-fade-bottom" />
        <div className="absolute inset-0 bg-hero-fade-left" />

        {/* Content Overlay */}
        <div className="relative z-10 flex h-full flex-col justify-end p-6 sm:p-10 lg:max-w-2xl">
          <div className="mb-3 inline-flex w-fit items-center gap-1.5 rounded-full border border-[#9B5CFF]/40 bg-[#9B5CFF]/15 px-3 py-1 text-[11px] font-semibold tracking-wide text-[#D8BFFF] backdrop-blur-md">
            <Sparkles className="h-3.5 w-3.5 text-[#9B5CFF]" />
            FEATURED SPOTLIGHT
          </div>

          <h1 className="font-display line-clamp-2 text-2xl font-extrabold tracking-tight text-white sm:text-4xl lg:text-5xl">
            {active.title}
          </h1>

          {active.subtitle && (
            <p className="mt-2 line-clamp-1 text-xs font-medium text-[#9292A5] sm:text-sm">
              {active.subtitle}
            </p>
          )}

          {/* Action Row + Next Circle Button (Sesuai Referensi UI) */}
          <div className="mt-5 flex items-center justify-between gap-4">
            <Link
              href={active.ctaLink}
              className="inline-flex items-center gap-2.5 rounded-2xl bg-yume-gradient px-6 py-3 text-sm font-bold text-white shadow-[0_8px_25px_-5px_rgba(155,92,255,0.65)] transition-transform active:scale-95 hover:opacity-95"
            >
              <Play className="h-4 w-4 fill-current" />
              {active.ctaText || "Watch Now"}
            </Link>

            {banners.length > 1 && (
              <button
                type="button"
                onClick={handleNext}
                aria-label="Slide berikutnya"
                className="flex h-11 w-11 items-center justify-center rounded-full border border-white/15 bg-[#12121B]/75 text-white backdrop-blur-md transition hover:border-[#9B5CFF] hover:bg-[#9B5CFF]"
              >
                <ChevronRight className="h-5 w-5" />
              </button>
            )}
          </div>

          {/* Pagination Dots */}
          {banners.length > 1 && (
            <div className="mt-5 flex items-center gap-1.5">
              {banners.map((item, idx) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setCurrent(idx)}
                  aria-label={`Pilih banner ${idx + 1}`}
                  className={`h-1.5 rounded-full transition-all duration-300 ${
                    idx === current
                      ? "w-7 bg-[#9B5CFF]"
                      : "w-1.5 bg-white/30 hover:bg-white/60"
                  }`}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}