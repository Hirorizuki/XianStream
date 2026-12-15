import React from "react";
import Link from "next/link";
import { Flame, TrendingUp, CheckCircle2, ChevronRight } from "lucide-react";
import { scraperManager } from "@/scrapers";
import { ScrapedCatalogItem } from "@/scrapers/types";
import { prisma } from "@/lib/prisma";
import { DonghuaCard } from "@/components/donghua/DonghuaCard";
import { enrichCatalogBatch, PendingSyncItem } from "@/lib/card-enrichment";
import { CardAutoSync } from "@/components/donghua/CardAutoSync";
import { CacheVersionGuard } from "@/components/system/CacheVersionGuard";
import { PopularPosterGrid } from "@/components/donghua/PopularPosterGrid";

export const revalidate = 60;

export default async function HomePage() {
  const [latestRes, popularRes, completedRes] = await Promise.allSettled([
    scraperManager.getCatalog("ongoing", 1),
    scraperManager.getCatalog("popular", 1),
    scraperManager.getCatalog("completed", 1),
  ]);

  const latestRaw: ScrapedCatalogItem[] =
    latestRes.status === "fulfilled" ? latestRes.value.slice(0, 12) : [];
  const popularRaw: ScrapedCatalogItem[] =
    popularRes.status === "fulfilled" ? popularRes.value.slice(0, 12) : [];
  const completedRaw: ScrapedCatalogItem[] =
    completedRes.status === "fulfilled" ? completedRes.value.slice(0, 6) : [];

  const allUniqueItems = Array.from(
    new Map(
      [...latestRaw, ...popularRaw, ...completedRaw].map((item) => [
        item.slug,
        item,
      ])
    ).values()
  );

  if (allUniqueItems.length > 0) {
    await Promise.allSettled(
      allUniqueItems.map((item) => {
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
            status: "ONGOING",
          },
        });
      })
    );
  }

  const { items: enrichedAll, pendingSync } = await enrichCatalogBatch(
    allUniqueItems,
    {
      fetchMissing: true,
      maxFetch: 12,
      timeoutMs: 6500,
    }
  );

  const enrichedMap = new Map(
    enrichedAll.map((item) => [item.slug, item])
  );

  const latestItems = latestRaw.map(
    (raw) => enrichedMap.get(raw.slug) || raw
  );
  const popularItems = popularRaw.map(
    (raw) => enrichedMap.get(raw.slug) || raw
  );
  const completedItems = completedRaw.map((raw) => {
    const found = enrichedMap.get(raw.slug) || raw;
    return {
      ...found,
      status: "Completed",
    };
  });

  const uniquePendingSync: PendingSyncItem[] = Array.from(
    new Map(pendingSync.map((item) => [item.slug, item])).values()
  );

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 space-y-10">
      <CacheVersionGuard />
      <CardAutoSync items={uniquePendingSync} />

      <PopularPosterGrid />

      {/* Section 1: Rilisan Episode Terbaru */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Flame className="h-5 w-5 text-violet-400" />
            <h2 className="text-base sm:text-lg font-extrabold text-white">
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

        {latestItems.length > 0 ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3.5 sm:gap-4">
            {latestItems.map((item, idx) => (
              <DonghuaCard key={`${item.slug}-${idx}`} item={item} />
            ))}
          </div>
        ) : (
          <div className="rounded-2xl border border-white/10 bg-[#18181B] p-10 text-center text-xs text-zinc-400">
            Memuat daftar rilisan terbaru...
          </div>
        )}
      </section>

      {/* Section 2: Donghua Terpopuler */}
      {popularItems.length > 0 && (
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <TrendingUp className="h-5 w-5 text-violet-400" />
              <h2 className="text-base sm:text-lg font-extrabold text-white">
                Donghua Terpopuler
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
            {popularItems.map((item, idx) => (
              <DonghuaCard
                key={`${item.slug}-${idx}`}
                item={item}
                rank={idx + 1}
              />
            ))}
          </div>
        </section>
      )}

      {/* Section 3: Donghua Tamat */}
      {completedItems.length > 0 && (
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-5 w-5 text-emerald-400" />
              <h2 className="text-base sm:text-lg font-extrabold text-white">
                Donghua Tamat
              </h2>
            </div>
            <Link
              href="/explore?tab=completed"
              className="inline-flex items-center gap-1 text-xs font-semibold text-violet-400 hover:text-violet-300"
            >
              Lihat Semua <ChevronRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3.5 sm:gap-4">
            {completedItems.map((item, idx) => (
              <DonghuaCard key={`${item.slug}-${idx}`} item={item} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
