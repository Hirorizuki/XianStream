import React from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Play, Star, Tv, Calendar, Sparkles, ArrowLeft } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { scraperManager } from "@/scrapers";
import { enrichWithAniList } from "@/scrapers/anilist.provider";
import { EpisodeList } from "@/components/donghua/EpisodeList";
import { CacheVersionGuard } from "@/components/system/CacheVersionGuard";
import {
  cleanSynopsisText,
  fetchAniListSynopsis,
  isLikelyIndonesian,
  translateToIndonesian,
} from "@/lib/translate";

export const maxDuration = 30;

interface DonghuaDetailPageProps {
  params: Promise<{ slug: string }>;
}

const FALLBACK_POSTER =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="300" height="400" viewBox="0 0 300 400"><rect width="300" height="400" fill="#18181b"/><text x="50%" y="50%" dominant-baseline="middle" text-anchor="middle" fill="#52525b" font-family="sans-serif" font-size="14">No Poster</text></svg>`
  );

function normalizeSeriesSourceUrl(url: string): string {
  if (/\/anime\//i.test(url)) return url;
  try {
    const parsed = new URL(url);
    const cleanSlug = parsed.pathname
      .replace(/^\/+|\/+$/g, "")
      .replace(/-ep(?:isode)?-\d+.*$/i, "")
      .replace(/-(?:indonesia|english|sub|subtitle).*$/i, "")
      .replace(/-+$/, "");
    if (cleanSlug) {
      return `${parsed.origin}/anime/${cleanSlug}/`;
    }
  } catch {
    // abaikan jika URL tidak valid
  }
  return url;
}

export default async function DonghuaDetailPage({ params }: DonghuaDetailPageProps) {
  const { slug } = await params;

  // 1. Cari record di Neon PostgreSQL
  let foundDonghua = await prisma.donghua.findUnique({
    where: { slug },
    include: {
      episodes: { orderBy: { episodeNumber: "desc" } },
      genres: { include: { genre: true } },
    },
  });

  // 2. Jika belum ada di DB, cari lewat scraper berdasarkan kata kunci slug
  if (!foundDonghua) {
    let matched = null;
    try {
      const searchHits = await scraperManager.search(slug.replace(/-/g, " "));
      matched =
        searchHits.find((item) => item.slug === slug) || searchHits[0] || null;
    } catch (err) {
      console.warn("[DonghuaDetail] Gagal mencari di scraper:", err);
    }

    if (!matched) notFound();

    const isMatchedMovie =
      /^movie$/i.test(matched.type || "") ||
      /^movie$/i.test(matched.epBadge || "") ||
      /\bmovie\b/i.test(matched.title);

    foundDonghua = await prisma.donghua.upsert({
      where: { slug },
      update: {
        sourceUrl: matched.url,
        sourceName: matched.source,
        ...(isMatchedMovie ? { type: "Movie" } : {}),
      },
      create: {
        slug,
        title: matched.title,
        sourceUrl: matched.url,
        sourceName: matched.source,
        posterUrl: matched.cover || null,
        type: isMatchedMovie ? "Movie" : matched.type || "ONA",
      },
      include: {
        episodes: { orderBy: { episodeNumber: "desc" } },
        genres: { include: { genre: true } },
      },
    });
  }

  let donghua = foundDonghua;

  // 3. Sinkronkan detail & daftar episode terbaru jika memiliki sourceUrl
  const fixedSourceUrl = donghua.sourceUrl
    ? normalizeSeriesSourceUrl(donghua.sourceUrl)
    : null;

  const isMovieRecord =
    /^movie$/i.test(donghua.type || "") ||
    /\bmovie\b/i.test(donghua.title) ||
    /-movie(?:-|$)/i.test(donghua.slug);

  const validCachedSynopsis = cleanSynopsisText(donghua.synopsis);
  const needsSynopsisTranslation =
    Boolean(validCachedSynopsis) && !isLikelyIndonesian(validCachedSynopsis);

  const highestCachedEp = donghua.episodes.reduce(
    (max: number, ep) =>
      Number.isFinite(ep.episodeNumber) && ep.episodeNumber > max
        ? ep.episodeNumber
        : max,
    0
  );

  const hasIncompleteSeriesList =
    !isMovieRecord && donghua.episodes.length === 1 && highestCachedEp > 1;

  const hasCorruptData =
    donghua.episodes.some(
      (ep) =>
        !Number.isFinite(ep.episodeNumber) ||
        ep.episodeNumber > 500 ||
        (isMovieRecord && donghua.episodes.length === 1 && ep.episodeNumber !== 1)
    ) ||
    /\b(Indonesia|English|Sub|Subtitle)\b/i.test(donghua.title) ||
    (donghua.sourceUrl !== null && donghua.sourceUrl !== fixedSourceUrl) ||
    !validCachedSynopsis;

  const shouldRefresh =
    fixedSourceUrl &&
    (!donghua.lastScrapedAt ||
      Date.now() - donghua.lastScrapedAt.getTime() > 1000 * 60 * 15 ||
      donghua.episodes.length === 0 ||
      hasIncompleteSeriesList ||
      hasCorruptData);

  if (shouldRefresh && fixedSourceUrl) {
    try {
      const refreshTask = async () => {
        const snapshot = donghua;
        let activeSourceUrl = fixedSourceUrl;
        let detail = null;

        try {
          detail = await scraperManager.getDetail(activeSourceUrl);
        } catch {
          detail = null;
        }

        if (!detail || detail.episodes.length === 0) {
          const cleanKeyword = snapshot.title
            .replace(/\b(Indonesia|English|Sub|Subtitle).*$/i, "")
            .trim();
          const fallbackHits = await scraperManager
            .search(cleanKeyword)
            .catch(() => []);
          const found =
            fallbackHits.find((item) => item.slug === snapshot.slug) ||
            fallbackHits[0];

          if (found?.url && found.url !== activeSourceUrl) {
            activeSourceUrl = found.url;
            const retryDetail = await scraperManager
              .getDetail(activeSourceUrl)
              .catch(() => null);
            if (retryDetail && retryDetail.episodes.length > 0) {
              detail = retryDetail;
              activeSourceUrl = retryDetail.url || activeSourceUrl;
            }
          }
        }

        if (!detail) return;

        const anilist = snapshot.anilistId
          ? null
          : await enrichWithAniList(detail.title || snapshot.title).catch(
              () => null
            );

        const anilistRaw = anilist as {
          synopsis?: string | null;
          description?: string | null;
        } | null;

        let sourceSynopsis =
          cleanSynopsisText(detail.synopsis) ||
          cleanSynopsisText(anilistRaw?.synopsis) ||
          cleanSynopsisText(anilistRaw?.description) ||
          validCachedSynopsis;

        if (!sourceSynopsis) {
          sourceSynopsis = await fetchAniListSynopsis(
            detail.title || snapshot.title
          );
        }

        const translatedSynopsis = sourceSynopsis
          ? await translateToIndonesian(sourceSynopsis)
          : null;

        const movieTitle = `${detail.title || snapshot.title} (Movie)`;

        const normalizedEpisodes =
          detail.episodes.length === 1 &&
          (isMovieRecord ||
            /^movie$/i.test(detail.info?.["Type"] || "") ||
            detail.episodes[0].episodeNumber > 500)
            ? [
                {
                  ...detail.episodes[0],
                  num: "1",
                  episodeNumber: 1,
                  slug: "episode-1",
                  title: movieTitle,
                },
              ]
            : detail.episodes;

        if (hasCorruptData && normalizedEpisodes.length > 0) {
          await prisma.episode
            .deleteMany({
              where: { donghuaId: snapshot.id },
            })
            .catch(() => null);
        }

        if (normalizedEpisodes.length > 0) {
          await prisma.episode
            .createMany({
              data: normalizedEpisodes.map((ep) => ({
                donghuaId: snapshot.id,
                episodeNumber: ep.episodeNumber,
                slug: ep.slug,
                title: ep.title,
                sourceUrl: ep.url,
                releaseDateText: ep.date || null,
              })),
              skipDuplicates: true,
            })
            .catch(() => null);

          const newest = normalizedEpisodes[0];
          if (newest) {
            await prisma.episode
              .update({
                where: {
                  donghuaId_slug: {
                    donghuaId: snapshot.id,
                    slug: newest.slug,
                  },
                },
                data: {
                  title: newest.title,
                  sourceUrl: newest.url,
                  releaseDateText: newest.date || undefined,
                },
              })
              .catch(() => null);
          }
        }

        const resolvedType =
          isMovieRecord || /^movie$/i.test(detail.info?.["Type"] || "")
            ? "Movie"
            : detail.info?.["Type"] || snapshot.type;

        const updated = await prisma.donghua
          .update({
            where: { id: snapshot.id },
            data: {
              sourceUrl: activeSourceUrl,
              title: detail.title || snapshot.title,
              altTitle: detail.altTitle || snapshot.altTitle,
              synopsis: translatedSynopsis || snapshot.synopsis,
              posterUrl: detail.cover || anilist?.coverUrl || snapshot.posterUrl,
              bannerUrl: anilist?.bannerUrl || snapshot.bannerUrl,
              anilistId: anilist?.anilistId || snapshot.anilistId,
              studio:
                anilist?.studio || detail.info["Studio"] || snapshot.studio,
              releaseYear: anilist?.releaseYear || snapshot.releaseYear,
              rating: detail.rating || anilist?.rating || snapshot.rating,
              type: resolvedType,
              lastScrapedAt: new Date(),
            },
            include: {
              episodes: { orderBy: { episodeNumber: "desc" } },
              genres: { include: { genre: true } },
            },
          })
          .catch(() => null);

        if (updated) {
          donghua = updated;
        }
      };

      await Promise.race([
        refreshTask(),
        new Promise((resolve) => setTimeout(resolve, 9000)),
      ]);
    } catch (err) {
      console.warn(
        "[DonghuaDetail] Gagal refresh scrape, menggunakan cache DB:",
        err
      );
    }
  } else if (needsSynopsisTranslation && validCachedSynopsis) {
    const translated = await translateToIndonesian(validCachedSynopsis);
    if (translated && translated !== validCachedSynopsis) {
      const updated = await prisma.donghua
        .update({
          where: { id: donghua.id },
          data: { synopsis: translated },
          include: {
            episodes: { orderBy: { episodeNumber: "desc" } },
            genres: { include: { genre: true } },
          },
        })
        .catch(() => null);

      if (updated) {
        donghua = updated;
      }
    }
  }

  const finalSynopsis = cleanSynopsisText(donghua.synopsis);

  const safePoster = donghua.posterUrl
    ? `/api/image-proxy?url=${encodeURIComponent(donghua.posterUrl)}`
    : FALLBACK_POSTER;

  const safeBanner = donghua.bannerUrl || safePoster;

  const latestEpisode = donghua.episodes[0];
  const firstEpisode = donghua.episodes[donghua.episodes.length - 1];
  const isMovieDisplay = isMovieRecord || /^movie$/i.test(donghua.type || "");
  const displayStatus = isMovieDisplay ? "COMPLETED" : donghua.status;
  const availableEpisodeCount = donghua.episodes.length;

  return (
    <div className="pb-12">
      <CacheVersionGuard />

      {/* Banner Header */}
      <div className="relative h-64 sm:h-80 w-full overflow-hidden bg-zinc-900">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={safeBanner}
          alt={donghua.title}
          className="h-full w-full object-cover object-center opacity-40 blur-[1px]"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#09090B] via-[#09090B]/70 to-black/40" />

        <div className="absolute left-4 top-4 sm:left-8 sm:top-6 z-10">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-full bg-black/60 border border-white/10 px-3.5 py-1.5 text-xs font-semibold text-zinc-200 backdrop-blur-md hover:border-violet-500"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Kembali
          </Link>
        </div>
      </div>

      {/* Detail Info Card */}
      <div className="mx-auto max-w-6xl px-4 sm:px-6 -mt-28 sm:-mt-36 relative z-10 space-y-8">
        <div className="flex flex-col sm:flex-row gap-6">
          {/* Poster */}
          <div className="mx-auto sm:mx-0 w-40 sm:w-52 shrink-0">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={safePoster}
              alt={donghua.title}
              className="aspect-[3/4] w-full rounded-2xl object-cover border border-white/15 shadow-2xl bg-[#18181B]"
            />
          </div>

          {/* Metadata & Sinopsis */}
          <div className="flex-1 space-y-4 text-center sm:text-left">
            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
              <span
                className={`rounded-md px-2.5 py-0.5 text-xs font-bold border ${
                  displayStatus === "COMPLETED"
                    ? "bg-emerald-500/15 border-emerald-500/40 text-emerald-300"
                    : "bg-violet-600/20 border-violet-500/40 text-violet-300"
                }`}
              >
                {displayStatus}
              </span>
              <span
                className={`rounded-md px-2.5 py-0.5 text-xs font-semibold ${
                  isMovieDisplay
                    ? "bg-amber-500/20 border border-amber-400/40 text-amber-300"
                    : "bg-white/10 text-zinc-300"
                }`}
              >
                {isMovieDisplay ? "Movie" : donghua.type}
              </span>
              {donghua.rating > 0 && (
                <span className="inline-flex items-center gap-1 rounded-md bg-amber-500/15 border border-amber-500/30 px-2.5 py-0.5 text-xs font-bold text-amber-300">
                  <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                  {donghua.rating}
                </span>
              )}
            </div>

            <h1 className="text-2xl sm:text-3xl font-extrabold text-white leading-tight">
              {donghua.title}
            </h1>

            {donghua.altTitle && (
              <p className="text-xs text-zinc-400">{donghua.altTitle}</p>
            )}

            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-4 text-xs text-zinc-400">
              {donghua.studio && (
                <span className="inline-flex items-center gap-1.5">
                  <Sparkles className="h-3.5 w-3.5 text-violet-400" />
                  {donghua.studio}
                </span>
              )}
              {donghua.releaseYear && (
                <span className="inline-flex items-center gap-1.5">
                  <Calendar className="h-3.5 w-3.5 text-violet-400" />
                  {donghua.releaseYear}
                </span>
              )}
              <span className="inline-flex items-center gap-1.5">
                <Tv className="h-3.5 w-3.5 text-violet-400" />
                {isMovieDisplay
                  ? "Full Movie"
                  : `${availableEpisodeCount} Episode`}
              </span>
            </div>

            {/* Action Buttons */}
            {latestEpisode && (
              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-3 pt-2">
                <Link
                  href={`/watch/${donghua.slug}/${latestEpisode.slug}`}
                  className="inline-flex items-center gap-2 rounded-full bg-violet-600 px-6 py-2.5 text-sm font-bold text-white shadow-[0_0_20px_rgba(124,58,237,0.45)] hover:bg-violet-500 transition"
                >
                  <Play className="h-4 w-4 fill-white" />
                  {isMovieDisplay
                    ? "Tonton Movie"
                    : `Tonton Ep ${latestEpisode.episodeNumber}`}
                </Link>

                {!isMovieDisplay &&
                  firstEpisode &&
                  firstEpisode.slug !== latestEpisode.slug && (
                    <Link
                      href={`/watch/${donghua.slug}/${firstEpisode.slug}`}
                      className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-[#18181B] px-5 py-2.5 text-sm font-semibold text-zinc-200 hover:border-violet-500/50 transition"
                    >
                      Mulai Ep {firstEpisode.episodeNumber}
                    </Link>
                  )}
              </div>
            )}

            {/* Sinopsis */}
            {finalSynopsis && (
              <div className="rounded-2xl border border-white/[0.06] bg-[#18181B]/80 p-4 text-left">
                <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-400 mb-1.5">
                  Sinopsis
                </h3>
                <p className="text-xs sm:text-sm leading-relaxed text-zinc-300">
                  {finalSynopsis}
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Daftar Episode */}
        <div className="rounded-3xl border border-white/[0.06] bg-[#18181B]/60 p-4 sm:p-6">
          <EpisodeList
            donghuaSlug={donghua.slug}
            totalEpisodes={isMovieDisplay ? 1 : availableEpisodeCount}
            episodes={donghua.episodes.map((ep) => ({
              id: ep.id,
              num: isMovieDisplay ? "Movie" : String(ep.episodeNumber),
              episodeNumber: ep.episodeNumber,
              slug: ep.slug,
              title: ep.title,
              date: ep.releaseDateText,
            }))}
          />
        </div>
      </div>
    </div>
  );
}
