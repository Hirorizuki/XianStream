"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { Bell, BellRing, Calendar } from "lucide-react";
import { useToast } from "@/components/ui/Toast";

interface ComingSoonProps {
  anime: {
    id: string;
    slug: string;
    titleRomaji: string;
    titleEnglish?: string | null;
    bannerUrl?: string | null;
    posterUrl: string;
    season?: string | null;
    releaseYear?: number | null;
  };
  initialReminded?: boolean;
}

export function ComingSoonCard({ anime, initialReminded = false }: ComingSoonProps) {
  const [reminded, setReminded] = useState(initialReminded);
  const [loading, setLoading] = useState(false);
  const { showToast } = useToast();

  const title = anime.titleEnglish || anime.titleRomaji;
  const releaseLabel =
    anime.season && anime.releaseYear
      ? `Coming on ${anime.season} ${anime.releaseYear}`
      : anime.releaseYear
      ? `Coming in ${anime.releaseYear}`
      : "Coming Soon";

  const handleToggleReminder = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/library/toggle", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ animeId: anime.id, type: "REMINDER" }),
      });

      if (res.status === 401) {
        showToast("Silakan login untuk mengaktifkan pengingat rilis", "info");
        return;
      }

      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      setReminded(data.active);
      showToast(
        data.active
          ? `Pengingat aktif untuk ${title}`
          : `Pengingat dibatalkan untuk ${title}`,
        "success"
      );
    } catch {
      showToast("Gagal mengatur pengingat", "error");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="overflow-hidden rounded-2xl border border-[#232334] bg-[#12121B]">
      <Link href={`/anime/${anime.slug}`} className="relative block h-40 w-full overflow-hidden">
        <Image
          src={anime.bannerUrl || anime.posterUrl}
          alt={title}
          fill
          className="object-cover transition-transform duration-500 hover:scale-105"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#12121B] via-[#12121B]/30 to-transparent" />
      </Link>

      <div className="p-4 pt-2">
        <Link
          href={`/anime/${anime.slug}`}
          className="line-clamp-1 font-display text-base font-bold text-white hover:text-[#9B5CFF]"
        >
          {title}
        </Link>
        <p className="mt-1 flex items-center gap-1.5 text-xs text-[#9292A5]">
          <Calendar className="h-3.5 w-3.5 text-[#9B5CFF]" />
          {releaseLabel}
        </p>

        <button
          type="button"
          disabled={loading}
          onClick={handleToggleReminder}
          className={`mt-4 flex w-full items-center justify-center gap-2 rounded-xl py-2.5 text-xs font-bold transition-all ${
            reminded
              ? "border border-[#9B5CFF]/50 bg-[#9B5CFF]/15 text-[#D8BFFF]"
              : "bg-yume-gradient text-white shadow-[0_6px_20px_-4px_rgba(155,92,255,0.5)] hover:opacity-95"
          }`}
        >
          {reminded ? (
            <>
              <BellRing className="h-4 w-4 text-[#9B5CFF]" />
              Reminder Set
            </>
          ) : (
            <>
              <Bell className="h-4 w-4" />
              Set Reminder
            </>
          )}
        </button>
      </div>
    </div>
  );
}