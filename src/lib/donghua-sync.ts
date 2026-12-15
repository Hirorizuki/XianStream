import { DonghuaStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { scraperManager } from "@/scrapers";
import {
  ScrapedCatalogItem,
  ScrapedDonghuaDetail,
  ScrapedEpisodeStream,
} from "@/scrapers/types";
import { cleanText, generateSlug } from "@/scrapers/utils";

function mapDonghuaStatus(rawStatus?: string | null): DonghuaStatus {
  const normalized = cleanText(rawStatus).toLowerCase();
  if (normalized.includes("complete") || normalized.includes("tamat")) {
    return DonghuaStatus.COMPLETED;
  }
  if (normalized.includes("upcoming") || normalized.includes("soon")) {
    return DonghuaStatus.UPCOMING;
  }
  return DonghuaStatus.ONGOING;
}

function parseReleaseYear(
  yearRaw?: string | null,
  releasedRaw?: string | null
): number | null {
  const combined = `${yearRaw || ""} ${releasedRaw || ""}`;
  const match = combined.match(/\b(19\d{2}|20\d{2})\b/);
  return match ? Number(match[1]) : null;
}

function parseTotalEpisodes(
  rawTotal?: string | null,
  scrapedEpisodeCount = 0
): number | null {
  const match = cleanText(rawTotal).match(/\d+/);
  if (match) {
    const parsed = Number(match[0]);
    if (parsed > 0) return parsed;
  }
  return scrapedEpisodeCount > 0 ? scrapedEpisodeCount : null;
}

function parseDurationSeconds(rawDuration?: string | null): number {
  const match = cleanText(rawDuration).match(/(\d+)\s*(?:min|menit|m\b)/i);
  if (match) {
    const minutes = Number(match[1]);
    if (minutes > 0) return minutes * 60;
  }
  return 1440;
}

export async function syncDonghuaCatalogItemToDb(item: ScrapedCatalogItem) {
  const slug = item.slug || generateSlug(item.title);

  return prisma.donghua.upsert({
    where: { slug },
    update: {
      sourceUrl: item.url,
      sourceName: item.source,
      posterUrl: item.cover || undefined,
      type: item.type || undefined,
      lastScrapedAt: new Date(),
    },
    create: {
      slug,
      title: item.title,
      sourceUrl: item.url,
      sourceName: item.source,
      posterUrl: item.cover || null,
      type: item.type || "ONA",
      lastScrapedAt: new Date(),
    },
  });
}

export async function syncDonghuaDetailToDb(detail: ScrapedDonghuaDetail) {
  const slug = detail.slug || generateSlug(detail.title);
  const meta = detail.metadata;

  const status = mapDonghuaStatus(meta?.status || detail.info["Status"]);
  const type = cleanText(meta?.type || detail.info["Type"]) || "ONA";
  const studio = cleanText(meta?.studio || detail.info["Studio"]) || null;
  const duration = cleanText(meta?.duration || detail.info["Duration"]) || null;
  const releaseYear = parseReleaseYear(
    meta?.year || detail.info["Year"],
    meta?.released || detail.info["Released"]
  );
  const totalEpisodes = parseTotalEpisodes(
    meta?.totalEpisodes || detail.info["Episodes"],
    detail.episodes.length
  );
  const durationSeconds = parseDurationSeconds(duration);

  const donghua = await prisma.donghua.upsert({
    where: { slug },
    update: {
      sourceUrl: detail.url,
      sourceName: detail.source,
      title: detail.title,
      altTitle: detail.altTitle || undefined,
      synopsis: detail.synopsis || undefined,
      posterUrl: detail.cover || undefined,
      studio: studio || undefined,
      releaseYear: releaseYear ?? undefined,
      type,
      status,
      totalEpisodes: totalEpisodes ?? undefined,
      duration: duration || undefined,
      rating: detail.rating > 0 ? detail.rating : undefined,
      lastScrapedAt: new Date(),
    },
    create: {
      slug,
      sourceUrl: detail.url,
      sourceName: detail.source,
      title: detail.title,
      altTitle: detail.altTitle || null,
      synopsis: detail.synopsis || null,
      posterUrl: detail.cover || null,
      studio,
      releaseYear,
      type,
      status,
      totalEpisodes,
      duration,
      rating: detail.rating || 0,
      lastScrapedAt: new Date(),
    },
  });

  // 1. Sinkronisasi relasi Genre (many-to-many)
  const uniqueGenres = Array.from(
    new Set(
      (detail.genres || [])
        .map((g) => cleanText(g))
        .filter(Boolean)
    )
  );

  for (const genreName of uniqueGenres) {
    const genreSlug = generateSlug(genreName);
    if (!genreSlug) continue;

    const genre = await prisma.genre.upsert({
      where: { slug: genreSlug },
      update: { name: genreName },
      create: { name: genreName, slug: genreSlug },
    });

    await prisma.donghuaGenre.upsert({
      where: {
        donghuaId_genreId: {
          donghuaId: donghua.id,
          genreId: genre.id,
        },
      },
      update: {},
      create: {
        donghuaId: donghua.id,
        genreId: genre.id,
      },
    });
  }

  // 2. Sinkronisasi daftar Episode
  for (const ep of detail.episodes || []) {
    if (!ep.url || Number.isNaN(ep.episodeNumber)) continue;

    await prisma.episode.upsert({
      where: {
        donghuaId_episodeNumber: {
          donghuaId: donghua.id,
          episodeNumber: ep.episodeNumber,
        },
      },
      update: {
        title: ep.title,
        sourceUrl: ep.url,
        releaseDateText: ep.date || undefined,
        durationSeconds,
      },
      create: {
        donghuaId: donghua.id,
        episodeNumber: ep.episodeNumber,
        slug: ep.slug,
        title: ep.title,
        sourceUrl: ep.url,
        releaseDateText: ep.date || null,
        durationSeconds,
      },
    });
  }

  return donghua;
}

export async function syncEpisodeStreamsToDb(
  episodeId: string,
  scrapedStream: ScrapedEpisodeStream
) {
  const validStreams = (scrapedStream.streams || []).filter((s) => Boolean(s.url));
  const flattenedDownloads = (scrapedStream.downloads || []).flatMap((group) =>
    (group.links || [])
      .filter((link) => Boolean(link.url))
      .map((link) => ({
        episodeId,
        quality: group.quality || "Default",
        host: link.host || "Server",
        url: link.url,
      }))
  );

  await prisma.$transaction(async (tx) => {
    await tx.streamingSource.deleteMany({
      where: { episodeId },
    });

    if (validStreams.length > 0) {
      await tx.streamingSource.createMany({
        data: validStreams.map((stream, index) => ({
          episodeId,
          label: stream.label || `Server ${index + 1}`,
          streamUrl: stream.url,
          isHls: Boolean(stream.isHls),
          priority: index,
        })),
      });
    }

    await tx.downloadLink.deleteMany({
      where: { episodeId },
    });

    if (flattenedDownloads.length > 0) {
      await tx.downloadLink.createMany({
        data: flattenedDownloads,
      });
    }
  });

  return {
    streamsCount: validStreams.length,
    downloadsCount: flattenedDownloads.length,
  };
}

export async function syncEpisodeById(episodeId: string) {
  const episode = await prisma.episode.findUnique({
    where: { id: episodeId },
  });

  if (!episode) {
    throw new Error("Episode tidak ditemukan di database");
  }

  if (!episode.sourceUrl) {
    throw new Error("Episode ini tidak memiliki sourceUrl untuk di-scrape");
  }

  const scrapedStream = await scraperManager.getEpisode(episode.sourceUrl);
  const counts = await syncEpisodeStreamsToDb(episode.id, scrapedStream);

  return {
    episodeId: episode.id,
    episodeNumber: episode.episodeNumber,
    ...counts,
  };
}
