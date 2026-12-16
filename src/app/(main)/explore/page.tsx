import React from "react";
import Link from "next/link";
import {
  Search,
  Calendar,
  Flame,
  TrendingUp,
  Film,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { scraperManager } from "@/scrapers";
import { ScrapedCatalogItem, ScrapedScheduleGroup } from "@/scrapers/types";
import { prisma } from "@/lib/prisma";
import { DonghuaCard, DonghuaCardItem } from "@/components/donghua/DonghuaCard";
import { enrichCatalogBatch, PendingSyncItem } from "@/lib/card-enrichment";
import { CardAutoSync } from "@/components/donghua/CardAutoSync";
import { CacheVersionGuard } from "@/components/system/CacheVersionGuard";

export const revalidate = 60;

const DAY_LABELS_ID: Record<string, string> = {
  Monday: "Senin",
  Tuesday: "Selasa",
  Wednesday: "Rabu",
  Thursday: "Kamis",
  Friday: "Jumat",
  Saturday: "Sabtu",
  Sunday: "Minggu",
};

interface ExplorePageProps {
  searchParams: Promise<{ q?: string; tab?: string; page?: string }>;
}

function isSameCatalogBatch(
  current: ScrapedCatalogItem[],
  reference: ScrapedCatalogItem[]
): boolean {
  if (current.length === 0 || reference.length === 0) return false;

  const currentSlugs = current.map((item) => item.slug);
  const refSlugs = reference.map((item) => item.slug);

  if (
    currentSlugs.length === refSlugs.length &&
    currentSlugs.every((slug, idx) => slug === refSlugs[idx])
  ) {
    return true;
  }

  const refSet = new Set(refSlugs);
  const overlapCount = currentSlugs.filter((slug) => refSet.has(slug)).length;
  return overlapCount === currentSlugs.length;
}

export default async function ExplorePage({ searchParams }: ExplorePageProps) {
  const params = await searchParams;
  const query = params.q?.trim() || "";
  const tab = query ? "search" : params.tab || "ongoing";
  const page = Math.max(1, Number(params.page || 1) || 1);

  let items: ScrapedCatalogItem[] = [];
  let scheduleGroups: ScrapedScheduleGroup[] = [];
  let isLastPage = false;

  if (query) {
    items = await scraperManager.search(query);
    isLastPage = true;
  } else if (tab === "schedule") {
    scheduleGroups = await scraperManager.getSchedule();
    isLastPage = true;
  } else {
    const mode =
      tab === "popular" || tab === "movie" || tab === "completed"
        ? tab
        : "ongoing";

    const rawPageItems = await scraperManager.getCatalog(mode, page);

    if (page > 1) {
      const [prevPageRes, firstPageRes] = await Promise.allSettled([
        scraperManager.getCatalog(mode, page - 1),
        scraperManager.getCatalog(mode, 1),
      ]);

      const prevPageItems =
        prevPageRes.status === "fulfilled" ? prevPageRes.value : [];
      const firstPageItems =
        firstPageRes.status === "fulfilled" ? firstPageRes.value : [];

      if (rawPageItems.length === 0) {
        items = prevPageItems;
        isLastPage = true;
      } else if (
        isSameCatalogBatch(rawPageItems, prevPageItems) ||
        isSameCatalogBatch(rawPageItems, firstPageItems)
      ) {
        items = rawPageItems;
        isLastPage = true;
      } else {
        items = rawPageItems;
        isLastPage = rawPageItems.length < 6;
      }
    } else {
      items = rawPageItems;
      isLastPage = rawPageItems.length === 0 || rawPageItems.length < 6;
    }
  }

  if (items.length > 0 && tab !== "schedule") {
    await Promise.allSettled(
      items.map((item: ScrapedCatalogItem) => {
        const isMovie =
          tab === "movie" ||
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
            ...(tab === "completed" ? { status: "COMPLETED" } : {}),
          },
          create: {
            slug: item.slug,
            title: item.title,
            sourceUrl: item.url,
            sourceName: item.source,
            posterUrl: item.cover || null,
            type: isMovie ? "Movie" : item.type || "ONA",
            status: tab === "completed" ? "COMPLETED" : "ONGOING",
          },
        });
      })
    );
  }

  let enrichedItems: DonghuaCardItem[] = [];
  let pendingSync: PendingSyncItem[] = [];

  if (tab !== "schedule" && items.length > 0) {
    const batchResult = await enrichCatalogBatch(items, {
      fetchMissing: tab !== "movie",
      maxFetch: 12,
      timeoutMs: 6500,
      defaultStatus:
        tab === "completed" || tab === "movie" ? "Completed" : undefined,
    });
    enrichedItems = batchResult.items;
    pendingSync = batchResult.pendingSync;
  }

  const enrichedScheduleGroups =
    tab === "schedule" && scheduleGroups.length > 0
      ? await Promise.all(
          scheduleGroups.map(async (group) => {
            const batchResult = await enrichCatalogBatch(
              group.items.map((item) => ({
                title: item.title,
                slug: item.slug,
                url: item.url,
                cover: item.cover,
                type: "ONA",
                epBadge: DAY_LABELS_ID[group.day] || group.day,
                source: "Donghive",
              })),
              { fetchMissing: false }
            );
            return {
              day: group.day,
              items: batchResult.items,
            };
          })
        )
      : [];

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 space-y-6">
      <CacheVersionGuard />
      <CardAutoSync items={pendingSync} />

      {/* Search Bar */}
      <form action="/explore" method="GET" className="relative">
        <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-zinc-500" />
        <input
          type="text"
          name="q"
          defaultValue={query}
          placeholder="Cari judul donghua (contoh: Soul Land, Battle Through the Heavens)..."
          className="w-full rounded-2xl border border-white/10 bg-[#18181B] py-3.5 pl-12 pr-24 text-sm text-white placeholder:text-zinc-500 focus:border-violet-500 focus:outline-none"
        />
        <button
          type="submit"
          className="absolute right-2 top-1/2 -translate-y-1/2 rounded-xl bg-violet-600 px-4 py-2 text-xs font-bold text-white hover:bg-violet-500 transition"
        >
          Cari
        </button>
      </form>

      {/* Filter Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
        <Link
          href="/explore?tab=ongoing"
          className={`inline-flex items-center gap-1.5 shrink-0 rounded-full px-4 py-2 text-xs font-bold transition ${
            tab === "ongoing"
              ? "bg-violet-600 text-white"
              : "bg-[#18181B] text-zinc-400 border border-white/10 hover:text-white"
          }`}
        >
          <Flame className="h-3.5 w-3.5" /> Ongoing
        </Link>

        <Link
          href="/explore?tab=popular"
          className={`inline-flex items-center gap-1.5 shrink-0 rounded-full px-4 py-2 text-xs font-bold transition ${
            tab === "popular"
              ? "bg-violet-600 text-white"
              : "bg-[#18181B] text-zinc-400 border border-white/10 hover:text-white"
          }`}
        >
          <TrendingUp className="h-3.5 w-3.5" /> Terpopuler
        </Link>

        <Link
          href="/explore?tab=movie"
          className={`inline-flex items-center gap-1.5 shrink-0 rounded-full px-4 py-2 text-xs font-bold transition ${
            tab === "movie"
              ? "bg-amber-500 text-zinc-950"
              : "bg-[#18181B] text-zinc-400 border border-white/10 hover:text-white"
          }`}
        >
          <Film className="h-3.5 w-3.5" /> Movie
        </Link>

        <Link
          href="/explore?tab=completed"
          className={`inline-flex items-center gap-1.5 shrink-0 rounded-full px-4 py-2 text-xs font-bold transition ${
            tab === "completed"
              ? "bg-emerald-600 text-white"
              : "bg-[#18181B] text-zinc-400 border border-white/10 hover:text-white"
          }`}
        >
          <CheckCircle2 className="h-3.5 w-3.5" /> Tamat
        </Link>

        <Link
          href="/explore?tab=schedule"
          className={`inline-flex items-center gap-1.5 shrink-0 rounded-full px-4 py-2 text-xs font-bold transition ${
            tab === "schedule"
              ? "bg-violet-600 text-white"
              : "bg-[#18181B] text-zinc-400 border border-white/10 hover:text-white"
          }`}
        >
          <Calendar className="h-3.5 w-3.5" /> Jadwal Rilis
        </Link>
      </div>

      {/* Konten Berdasarkan Tab */}
      {tab === "schedule" ? (
        <div className="space-y-8">
          {enrichedScheduleGroups.length > 0 ? (
            enrichedScheduleGroups.map((group) => (
              <div key={group.day} className="space-y-3">
                <h2 className="text-base font-bold text-violet-300 border-l-4 border-violet-500 pl-3">
                  {DAY_LABELS_ID[group.day] || group.day} ({group.items.length})
                </h2>
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3.5">
                  {group.items.map((item, idx) => (
                    <DonghuaCard key={`${item.slug}-${idx}`} item={item} />
                  ))}
                </div>
              </div>
            ))
          ) : (
            <div className="rounded-2xl border border-white/10 bg-[#18181B] p-10 text-center text-sm text-zinc-400">
              Jadwal rilis mingguan belum tersedia saat ini.
            </div>
          )}
        </div>
      ) : (
        <>
          {query && (
            <p className="text-xs text-zinc-400">
              Menampilkan hasil pencarian untuk:{" "}
              <span className="font-bold text-white">&ldquo;{query}&rdquo;</span>
            </p>
          )}

          {enrichedItems.length > 0 ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3.5 sm:gap-4">
              {enrichedItems.map((item, idx) => (
                <DonghuaCard key={`${item.slug}-${idx}`} item={item} />
              ))}
            </div>
          ) : (
            <div className="rounded-2xl border border-white/10 bg-[#18181B] p-12 text-center space-y-2">
              <p className="text-sm font-semibold text-zinc-200">
                Donghua tidak ditemukan
              </p>
              <p className="text-xs text-zinc-500">
                Coba gunakan kata kunci judul berbahasa Inggris atau Romaji.
              </p>
            </div>
          )}

          {/* Pagination */}
          {!query && enrichedItems.length > 0 && (
            <div className="flex flex-col items-center justify-center gap-2 pt-4">
              <div className="flex items-center justify-center gap-3">
                {page > 1 ? (
                  <Link
                    href={`/explore?tab=${tab}&page=${page - 1}`}
                    className="inline-flex items-center gap-1 rounded-xl border border-white/10 bg-[#18181B] px-4 py-2 text-xs font-semibold text-zinc-200 hover:border-violet-500 transition"
                  >
                    <ChevronLeft className="h-4 w-4" />
                    Sebelumnya
                  </Link>
                ) : (
                  <button
                    type="button"
                    disabled
                    aria-disabled="true"
                    className="inline-flex items-center gap-1 rounded-xl border border-white/10 bg-[#18181B] px-4 py-2 text-xs font-semibold text-zinc-500 opacity-40 cursor-not-allowed"
                  >
                    <ChevronLeft className="h-4 w-4" />
                    Sebelumnya
                  </button>
                )}

                <span className="min-w-[84px] text-center text-xs font-bold text-violet-400">
                  Halaman {page}
                </span>

                {isLastPage ? (
                  <button
                    type="button"
                    disabled
                    aria-disabled="true"
                    className="inline-flex items-center gap-1 rounded-xl border border-white/10 bg-[#18181B] px-4 py-2 text-xs font-semibold text-zinc-500 opacity-40 cursor-not-allowed"
                  >
                    Berikutnya
                    <ChevronRight className="h-4 w-4" />
                  </button>
                ) : (
                  <Link
                    href={`/explore?tab=${tab}&page=${page + 1}`}
                    className="inline-flex items-center gap-1 rounded-xl border border-violet-500/40 bg-[#18181B] px-4 py-2 text-xs font-semibold text-zinc-200 hover:border-violet-400 transition"
                  >
                    Berikutnya
                    <ChevronRight className="h-4 w-4" />
                  </Link>
                )}
              </div>

              {isLastPage && (
                <p className="text-[11px] text-zinc-500">
                  Sudah mencapai halaman terakhir
                </p>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
