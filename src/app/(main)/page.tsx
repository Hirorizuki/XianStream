import React from "react";
import Link from "next/link";
import { Flame, TrendingUp, Film, ChevronRight, MessageSquare } from "lucide-react";
import { scraperManager } from "@/scrapers";
import { prisma } from "@/lib/prisma";
import { HeroSlider } from "@/components/donghua/HeroSlider";
import { DonghuaCard } from "@/components/donghua/DonghuaCard";

export const revalidate = 600;

const QUICK_GENRES = [
  "Cultivation",
  "Martial Arts",
  "Fantasy",
  "Action",
  "Adventure",
  "Romance",
  "Reincarnation",
  "Sci-Fi",
];

export default async function HomePage() {
  const [ongoingList, popularList, movieList] = await Promise.all([
    scraperManager.getCatalog("ongoing", 1),
    scraperManager.getCatalog("popular", 1),
    scraperManager.getCatalog("movie", 1).catch(() => []),
  ]);

  const combined = [...ongoingList, ...popularList, ...movieList];
  if (combined.length > 0) {
    await Promise.allSettled(
      combined.slice(0, 36).map((item) => {
        const isMovie =
          /^movie$/i.test(item.type || "") ||
          /^movie$/i.test(item.epBadge || "") ||
          /\bmovie\b/i.test(item.title);

        return prisma.donghua.upsert({
          where: { slug: item.slug },
          update: {
            sourceUrl: item.url,
            sourceName: item.source,
            posterUrl: item.cover || undefined,
            ...(isMovie ? { type: "Movie" } : {}),
          },
          create: {
            slug: item.slug,
            title: item.title,
            sourceUrl: item.url,
            sourceName: item.source,
            posterUrl: item.cover || null,
            type: isMovie ? "Movie" : item.type || "ONA",
          },
        });
      })
    );
  }

  const heroItems = popularList.length > 0 ? popularList : ongoingList;

  return (
    <div className="space-y-8 pb-8">
      {/* Hero Banner */}
      <HeroSlider items={heroItems} />

      {/* Quick Genre Pills */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar py-1">
          {QUICK_GENRES.map((genre) => (
            <Link
              key={genre}
              href={`/explore?q=${encodeURIComponent(genre)}`}
              className="shrink-0 rounded-full border border-white/10 bg-[#18181B] px-4 py-1.5 text-xs font-semibold text-zinc-300 hover:border-violet-500/50 hover:bg-violet-600/15 hover:text-violet-300 transition"
            >
              {genre}
            </Link>
          ))}
        </div>
      </section>

      {/* Banner Ajakan Komunitas */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6">
        <Link
          href="/community"
          className="flex items-center justify-between rounded-2xl border border-violet-500/25 bg-gradient-to-r from-violet-950/50 via-[#18181B] to-indigo-950/40 p-4 sm:px-6 hover:border-violet-500/50 transition"
        >
          <div className="flex items-center gap-3.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-violet-600/20 text-violet-400 border border-violet-500/30">
              <MessageSquare className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-white">
                Aula Diskusi Kultivator XianStream
              </h2>
              <p className="text-xs text-zinc-400">
                Bahas episode terbaru, minta judul baru, & cek pengumuman resmi Admin.
              </p>
            </div>
          </div>
          <span className="shrink-0 rounded-full bg-violet-600 px-3.5 py-1.5 text-xs font-bold text-white">
            Masuk Chat
          </span>
        </Link>
      </section>

      {/* Trending Donghua */}
      {popularList.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 sm:px-6 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <TrendingUp className="h-5 w-5 text-violet-400" />
              <h2 className="text-base sm:text-lg font-bold text-white">
                Trending Donghua
              </h2>
            </div>
            <Link
              href="/explore?tab=popular"
              className="inline-flex items-center gap-1 text-xs font-semibold text-violet-400 hover:text-violet-300"
            >
              Lihat Semua <ChevronRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3.5 sm:gap-4">
            {popularList.slice(0, 6).map((item, idx) => (
              <DonghuaCard key={item.slug} item={item} rank={idx + 1} />
            ))}
          </div>
        </section>
      )}

      {/* Latest Updates (Ongoing) */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Flame className="h-5 w-5 text-violet-400" />
            <h2 className="text-base sm:text-lg font-bold text-white">
              Rilisan Episode Terbaru
            </h2>
          </div>
          <Link
            href="/explore?tab=ongoing"
            className="inline-flex items-center gap-1 text-xs font-semibold text-violet-400 hover:text-violet-300"
          >
            Eksplorasi <ChevronRight className="h-4 w-4" />
          </Link>
        </div>

        {ongoingList.length > 0 ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3.5 sm:gap-4">
            {ongoingList.slice(0, 12).map((item) => (
              <DonghuaCard key={item.slug} item={item} />
            ))}
          </div>
        ) : (
          <div className="rounded-2xl border border-white/10 bg-[#18181B] p-10 text-center text-sm text-zinc-400">
            Sedang menyinkronkan katalog dari server. Silakan muat ulang sebentar lagi.
          </div>
        )}
      </section>

      {/* Donghua Movie */}
      {movieList.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 sm:px-6 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Film className="h-5 w-5 text-amber-400" />
              <h2 className="text-base sm:text-lg font-bold text-white">
                Donghua Movie
              </h2>
            </div>
            <Link
              href="/explore?tab=movie"
              className="inline-flex items-center gap-1 text-xs font-semibold text-amber-400 hover:text-amber-300"
            >
              Lihat Semua <ChevronRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3.5 sm:gap-4">
            {movieList.slice(0, 6).map((item) => (
              <DonghuaCard key={item.slug} item={item} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
