import { prisma } from "@/lib/prisma";
import { scraperManager } from "@/scrapers";
import { ScrapedCatalogItem } from "@/scrapers/types";
import { DonghuaCardItem } from "@/components/donghua/DonghuaCard";

interface EnrichOptions {
  fetchMissing?: boolean;
  maxFetch?: number;
  defaultStatus?: string;
}

function parseEpisodeFromBadge(badge?: string): number | null {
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

export async function enrichCatalogWithEpisodes(
  items: ScrapedCatalogItem[],
  options: EnrichOptions = {}
): Promise<DonghuaCardItem[]> {
  if (!items.length) return [];

  const { fetchMissing = false, maxFetch = 6, defaultStatus } = options;
  const slugs = Array.from(new Set(items.map((item) => item.slug).filter(Boolean)));

  const dbMap = new Map<
    string,
    {
      latestEp: number | null;
      totalEp: number;
      status: string;
    }
  >();

  try {
    const dbRecords = await prisma.donghua.findMany({
      where: { slug: { in: slugs } },
      select: {
        slug: true,
        status: true,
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
      const latestEp = rec.episodes[0]?.episodeNumber ?? null;
      const totalEp = Math.max(
        rec._count.episodes,
        latestEp ? Math.floor(latestEp) : 0
      );
      dbMap.set(rec.slug, {
        latestEp,
        totalEp,
        status: rec.status,
      });
    }
  } catch {
    // Tetap lanjutkan menggunakan data scraper jika query DB gagal
  }

  const enriched: DonghuaCardItem[] = items.map((item) => {
    const cached = dbMap.get(item.slug);
    const badgeEp = parseEpisodeFromBadge(item.epBadge);
    const dbEp = cached?.latestEp ?? null;

    const resolvedEp =
      dbEp !== null && badgeEp !== null
        ? Math.max(dbEp, badgeEp)
        : dbEp ?? badgeEp;

    const totalEpisodes = Math.max(
      cached?.totalEp ?? 0,
      resolvedEp ? Math.floor(resolvedEp) : 0
    );

    return {
      ...item,
      latestEpisode: resolvedEp,
      totalEpisodes: totalEpisodes > 0 ? totalEpisodes : null,
      status: defaultStatus || cached?.status || undefined,
    };
  });

  if (!fetchMissing) {
    return enriched;
  }

  // Untuk item yang belum punya nomor episode (mis. tab Terpopuler / Tamat / Jadwal),
  // ambil Daftar Episode dari halaman seri dan simpan ke DB agar badge ungu cover terisi
  const missingCandidates = enriched
    .filter((item) => !item.latestEpisode && !isMovieItem(item) && Boolean(item.url))
    .slice(0, maxFetch);

  if (missingCandidates.length === 0) {
    return enriched;
  }

  const fetchedResults = new Map<
    string,
    { latestEp: number; totalEp: number }
  >();

  await Promise.race([
    Promise.allSettled(
      missingCandidates.map(async (candidate) => {
        const detail = await scraperManager.getDetail(candidate.url);
        if (!detail || detail.episodes.length === 0) return;

        const highestEp = detail.episodes.reduce(
          (max, ep) =>
            Number.isFinite(ep.episodeNumber) && ep.episodeNumber > max
              ? ep.episodeNumber
              : max,
          0
        );

        if (highestEp <= 0) return;

        const totalEp = Math.max(detail.episodes.length, Math.floor(highestEp));
        fetchedResults.set(candidate.slug, {
          latestEp: highestEp,
          totalEp,
        });

        // Simpan ke PostgreSQL agar kunjungan berikutnya langsung membaca dari DB
        const savedDonghua = await prisma.donghua
          .upsert({
            where: { slug: candidate.slug },
            update: {
              sourceUrl: detail.url || candidate.url,
              posterUrl: detail.cover || candidate.cover || undefined,
            },
            create: {
              slug: candidate.slug,
              title: detail.title || candidate.title,
              sourceUrl: detail.url || candidate.url,
              sourceName: candidate.source,
              posterUrl: detail.cover || candidate.cover || null,
              type: detail.info?.["Type"] || candidate.type || "ONA",
              status: defaultStatus === "Completed" ? "COMPLETED" : "ONGOING",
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
        }
      })
    ),
    new Promise((resolve) => setTimeout(resolve, 4000)),
  ]);

  if (fetchedResults.size === 0) {
    return enriched;
  }

  return enriched.map((item) => {
    const fetched = fetchedResults.get(item.slug);
    if (!fetched) return item;
    return {
      ...item,
      latestEpisode: fetched.latestEp,
      totalEpisodes: fetched.totalEp,
    };
  });
}
