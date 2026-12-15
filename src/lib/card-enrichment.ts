import { prisma } from "@/lib/prisma";
import { scraperManager } from "@/scrapers";
import { ScrapedCatalogItem } from "@/scrapers/types";
import { DonghuaCardItem } from "@/components/donghua/DonghuaCard";

interface EnrichOptions {
  fetchMissing?: boolean;
  maxFetch?: number;
  defaultStatus?: string;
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

  const { fetchMissing = true, maxFetch = 12, defaultStatus } = options;
  const slugs = Array.from(new Set(items.map((item) => item.slug).filter(Boolean)));

  const dbMap = new Map<
    string,
    {
      listCount: number;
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
        _count: {
          select: { episodes: true },
        },
      },
    });

    for (const rec of dbRecords) {
      dbMap.set(rec.slug, {
        listCount: rec._count.episodes,
        status: rec.status,
        type: rec.type,
      });
    }
  } catch {
    // Tetap lanjutkan jika query DB sementara gagal
  }

  const enriched: DonghuaCardItem[] = items.map((item) => {
    const cached = dbMap.get(item.slug);
    const listCount = cached?.listCount ?? 0;

    return {
      ...item,
      type: cached?.type || item.type,
      episodeListCount: listCount > 0 ? listCount : null,
      status: defaultStatus || cached?.status || undefined,
    };
  });

  if (!fetchMissing) {
    return enriched;
  }

  // Ambil Daftar Episode untuk donghua yang belum memiliki episode di DB
  const missingCandidates = enriched
    .filter(
      (item) =>
        (!item.episodeListCount || item.episodeListCount <= 0) &&
        !isMovieItem(item) &&
        Boolean(item.url)
    )
    .slice(0, maxFetch);

  if (missingCandidates.length === 0) {
    return enriched;
  }

  const fetchedCounts = new Map<string, number>();

  await Promise.race([
    Promise.allSettled(
      missingCandidates.map(async (candidate) => {
        const detail = await scraperManager.getDetail(candidate.url);
        if (!detail || detail.episodes.length === 0) return;

        const listCount = detail.episodes.length;
        fetchedCounts.set(candidate.slug, listCount);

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
    new Promise((resolve) => setTimeout(resolve, 4500)),
  ]);

  if (fetchedCounts.size === 0) {
    return enriched;
  }

  return enriched.map((item) => {
    const count = fetchedCounts.get(item.slug);
    if (!count || count <= 0) return item;
    return {
      ...item,
      episodeListCount: count,
    };
  });
}
