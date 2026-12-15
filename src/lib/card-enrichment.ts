import { prisma } from "@/lib/prisma";
import { scraperManager } from "@/scrapers";
import { ScrapedCatalogItem } from "@/scrapers/types";
import { DonghuaCardItem } from "@/components/donghua/DonghuaCard";

export interface PendingSyncItem {
  slug: string;
  url: string;
  title: string;
  type: string;
  source: string;
  cover: string;
  currentCount: number | null;
}

export interface EnrichBatchResult {
  items: DonghuaCardItem[];
  pendingSync: PendingSyncItem[];
}

interface EnrichOptions {
  fetchMissing?: boolean;
  maxFetch?: number;
  timeoutMs?: number;
  defaultStatus?: string;
  forceRefresh?: boolean;
}

const STALE_INTERVAL_MS = 1000 * 60 * 30; // 30 menit

function parseEpisodeNumberFromBadge(badge?: string): number | null {
  if (!badge) return null;
  if (/^(ongoing|completed|upcoming|hiatus|tamat|movie)$/i.test(badge.trim())) {
    return null;
  }
  const match = badge.replace(/\s*\[\d+\]/g, "").match(/(\d+(?:\.\d+)?)/);
  if (!match) return null;
  const num = parseFloat(match[1]);
  return Number.isFinite(num) && num > 0 ? num : null;
}

function isMovieItem(item: ScrapedCatalogItem): boolean {
  return (
    /^movie$/i.test(item.type || "") ||
    /^movie$/i.test(item.epBadge || "") ||
    /\bmovie\b/i.test(item.title || "") ||
    /-movie(?:-|$)/i.test(item.slug || "")
  );
}

async function runWithConcurrency<T>(
  tasks: (() => Promise<T>)[],
  concurrency = 4
): Promise<PromiseSettledResult<T>[]> {
  const results: PromiseSettledResult<T>[] = new Array(tasks.length);
  let cursor = 0;

  async function worker() {
    while (cursor < tasks.length) {
      const currentIndex = cursor;
      cursor += 1;
      try {
        const value = await tasks[currentIndex]();
        results[currentIndex] = { status: "fulfilled", value };
      } catch (reason) {
        results[currentIndex] = { status: "rejected", reason };
      }
    }
  }

  const workers = Array.from(
    { length: Math.min(concurrency, tasks.length) },
    () => worker()
  );
  await Promise.all(workers);
  return results;
}

export async function enrichCatalogBatch(
  items: ScrapedCatalogItem[],
  options: EnrichOptions = {}
): Promise<EnrichBatchResult> {
  if (!items.length) {
    return { items: [], pendingSync: [] };
  }

  const {
    fetchMissing = true,
    maxFetch = 12,
    timeoutMs = 6000,
    defaultStatus,
    forceRefresh = false,
  } = options;

  const slugs = Array.from(
    new Set(items.map((item) => item.slug).filter(Boolean))
  );

  const dbMap = new Map<
    string,
    {
      listCount: number;
      highestEp: number;
      lastScrapedAt: Date | null;
      status: string;
      type: string;
    }
  >();

  try {
    const dbRecords = await prisma.donghua.findMany({
      where: { slug: { in: slugs } },
      select: {
        slug: true,
        status: true,
        type: true,
        lastScrapedAt: true,
        episodes: {
          orderBy: { episodeNumber: "desc" },
          take: 1,
          select: { episodeNumber: true },
        },
        _count: {
          select: { episodes: true },
        },
      },
    });

    for (const rec of dbRecords) {
      dbMap.set(rec.slug, {
        listCount: rec._count.episodes,
        highestEp: rec.episodes[0]?.episodeNumber ?? 0,
        lastScrapedAt: rec.lastScrapedAt,
        status: rec.status,
        type: rec.type,
      });
    }
  } catch {
    // Tetap lanjutkan menggunakan data katalog jika query DB sementara gagal
  }

  const now = Date.now();
  const needsSyncSlugs = new Set<string>();

  const enriched: DonghuaCardItem[] = items.map((item) => {
    const cached = dbMap.get(item.slug);
    const listCount = cached?.listCount ?? 0;
    const badgeEp = parseEpisodeNumberFromBadge(item.epBadge);

    const hasNewerEpisodeOnBadge =
      badgeEp !== null && (cached?.highestEp ?? 0) < badgeEp;

    const isStaleRecord =
      !cached?.lastScrapedAt ||
      now - cached.lastScrapedAt.getTime() > STALE_INTERVAL_MS;

    if (
      !isMovieItem(item) &&
      Boolean(item.url) &&
      (forceRefresh || listCount <= 0 || hasNewerEpisodeOnBadge || isStaleRecord)
    ) {
      needsSyncSlugs.add(item.slug);
    }

    return {
      ...item,
      type: cached?.type || item.type,
      episodeListCount: listCount > 0 ? listCount : null,
      status: defaultStatus || cached?.status || undefined,
    };
  });

  if (!fetchMissing || needsSyncSlugs.size === 0) {
    const pendingSync: PendingSyncItem[] = enriched
      .filter((item) => needsSyncSlugs.has(item.slug))
      .map((item) => ({
        slug: item.slug,
        url: item.url,
        title: item.title,
        type: item.type || "ONA",
        source: item.source,
        cover: item.cover,
        currentCount: item.episodeListCount ?? null,
      }));

    return { items: enriched, pendingSync };
  }

  // Deduplikasi kandidat yang perlu diperbarui daftar episodenya
  const uniqueCandidatesMap = new Map<string, DonghuaCardItem>();
  for (const item of enriched) {
    if (needsSyncSlugs.has(item.slug) && !uniqueCandidatesMap.has(item.slug)) {
      uniqueCandidatesMap.set(item.slug, item);
    }
  }

  const allCandidates = Array.from(uniqueCandidatesMap.values());
  const batchToFetch = allCandidates.slice(0, maxFetch);
  const fetchedCounts = new Map<string, number>();

  const tasks = batchToFetch.map((candidate) => async () => {
    const detail = await scraperManager.getDetail(candidate.url);
    if (!detail || detail.episodes.length === 0) return;

    const savedDonghua = await prisma.donghua
      .upsert({
        where: { slug: candidate.slug },
        update: {
          sourceUrl: detail.url || candidate.url,
          posterUrl: detail.cover || candidate.cover || undefined,
          lastScrapedAt: new Date(),
        },
        create: {
          slug: candidate.slug,
          title: detail.title || candidate.title,
          sourceUrl: detail.url || candidate.url,
          sourceName: candidate.source,
          posterUrl: detail.cover || candidate.cover || null,
          type: detail.info?.["Type"] || candidate.type || "ONA",
          status: defaultStatus === "Completed" ? "COMPLETED" : "ONGOING",
          lastScrapedAt: new Date(),
        },
        select: { id: true },
      })
      .catch(() => null);

    if (savedDonghua) {
      await prisma.episode
        .createMany({
          data: detail.episodes.map((ep) => ({
            donghuaId: savedDonghua.id,
            episodeNumber: ep.episodeNumber,
            slug: ep.slug,
            title: ep.title,
            sourceUrl: ep.url,
            releaseDateText: ep.date || null,
          })),
          skipDuplicates: true,
        })
        .catch(() => null);

      const exactDbCount = await prisma.episode
        .count({
          where: { donghuaId: savedDonghua.id },
        })
        .catch(() => detail.episodes.length);

      fetchedCounts.set(
        candidate.slug,
        Math.max(exactDbCount, detail.episodes.length)
      );
    } else {
      fetchedCounts.set(candidate.slug, detail.episodes.length);
    }
  });

  await Promise.race([
    runWithConcurrency(tasks, 4),
    new Promise((resolve) => setTimeout(resolve, timeoutMs)),
  ]);

  const updatedItems = enriched.map((item) => {
    const count = fetchedCounts.get(item.slug);
    if (!count || count <= 0) return item;
    return {
      ...item,
      episodeListCount: count,
    };
  });

  // Sisa item yang belum sempat selesai dalam batas waktu SSR akan disinkronkan oleh CardAutoSync
  const pendingSync: PendingSyncItem[] = allCandidates
    .filter((candidate) => !fetchedCounts.has(candidate.slug))
    .map((candidate) => ({
      slug: candidate.slug,
      url: candidate.url,
      title: candidate.title,
      type: candidate.type || "ONA",
      source: candidate.source,
      cover: candidate.cover,
      currentCount: candidate.episodeListCount ?? null,
    }));

  return { items: updatedItems, pendingSync };
}

export async function enrichCatalogWithEpisodes(
  items: ScrapedCatalogItem[],
  options: EnrichOptions = {}
): Promise<DonghuaCardItem[]> {
  const result = await enrichCatalogBatch(items, options);
  return result.items;
}
