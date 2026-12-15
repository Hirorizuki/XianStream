import React from "react";
import Link from "next/link";
import { Play } from "lucide-react";
import { ScrapedCatalogItem } from "@/scrapers/types";

export type DonghuaCardItem = ScrapedCatalogItem & {
  episodeNumber?: string | number | null;
  latestEpisode?: string | number | null;
  totalEpisodes?: number | null;
  status?: string | null;
};

interface DonghuaCardProps {
  item: DonghuaCardItem;
  rank?: number;
}

const FALLBACK_POSTER =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="300" height="400" viewBox="0 0 300 400"><rect width="300" height="400" fill="#18181b"/><text x="50%" y="50%" dominant-baseline="middle" text-anchor="middle" fill="#52525b" font-family="sans-serif" font-size="14">No Poster</text></svg>`
  );

function extractNumericEpisode(raw?: string | number | null): number | null {
  if (raw === undefined || raw === null) return null;
  const cleaned = String(raw).replace(/\s*\[\d+\]/g, "").trim();
  if (!cleaned) return null;
  const match = cleaned.match(/(\d+(?:\.\d+)?)/);
  if (!match) return null;
  const num = parseFloat(match[1]);
  return Number.isFinite(num) && num > 0 ? num : null;
}

function parseCardMeta(item: DonghuaCardItem) {
  const rawBadge = (item.epBadge || "").trim();
  const rawType = (item.type || "").trim();
  const isStatusText = /^(ongoing|completed|upcoming|hiatus|tamat)$/i.test(rawBadge);

  const isMovie =
    /^movie$/i.test(rawType) ||
    /^movie$/i.test(rawBadge) ||
    /\bmovie\b/i.test(item.title || "") ||
    /-movie(?:-|$)/i.test(item.slug || "") ||
    /-movie(?:-|$)/i.test(item.url || "");

  const typeLabel = isMovie ? "Movie" : rawType || "ONA";

  // 1. Badge Ungu Bawah Poster — Prioritaskan data dari Daftar Episode (latestEpisode / totalEpisodes)
  const directEp = item.latestEpisode ?? item.episodeNumber;
  const directEpNum = extractNumericEpisode(directEp);
  const badgeEpNum = !isStatusText ? extractNumericEpisode(rawBadge) : null;
  const resolvedLatestNum =
    directEpNum !== null && badgeEpNum !== null
      ? Math.max(directEpNum, badgeEpNum)
      : directEpNum ?? badgeEpNum;

  let episodeBadge: string | null = null;

  if (isMovie) {
    episodeBadge = "Full Movie";
  } else if (resolvedLatestNum !== null) {
    episodeBadge = `Episode ${resolvedLatestNum}`;
  } else if (
    directEp !== undefined &&
    directEp !== null &&
    String(directEp).trim() !== ""
  ) {
    const epStr = String(directEp).trim().replace(/\s*\[\d+\]/g, "");
    episodeBadge = /^ep(isode)?\b/i.test(epStr)
      ? epStr.replace(/^ep(isode)?\.?\s*/i, "Episode ")
      : `Episode ${epStr}`;
  } else if (
    typeof item.totalEpisodes === "number" &&
    item.totalEpisodes > 0
  ) {
    episodeBadge = `Episode ${item.totalEpisodes}`;
  } else if (rawBadge && !isStatusText) {
    const cleanBadge = rawBadge.replace(/\s*\[\d+\]/g, "").trim();
    if (/^ep(isode)?\b/i.test(cleanBadge)) {
      episodeBadge = cleanBadge.replace(/^ep(isode)?\.?\s*/i, "Episode ");
    } else if (/^\d+/.test(cleanBadge)) {
      episodeBadge = `Episode ${cleanBadge}`;
    } else {
      episodeBadge = cleanBadge;
    }
  }

  // 2. Status Bawah Judul (Ongoing / Completed / Hiatus)
  const rawStatus =
    item.status?.trim() ||
    (isStatusText ? rawBadge : "") ||
    (isMovie ? "Completed" : "Ongoing");

  const normalizedStatus = rawStatus.toLowerCase();
  const statusLabel =
    normalizedStatus === "completed" || normalizedStatus === "tamat"
      ? "Completed"
      : normalizedStatus === "hiatus"
      ? "Hiatus"
      : normalizedStatus === "upcoming"
      ? "Upcoming"
      : "Ongoing";

  return { isMovie, typeLabel, episodeBadge, statusLabel };
}

export function DonghuaCard({ item, rank }: DonghuaCardProps) {
  const safeCover = item.cover
    ? `/api/image-proxy?url=${encodeURIComponent(item.cover)}`
    : FALLBACK_POSTER;

  const { isMovie, typeLabel, episodeBadge, statusLabel } = parseCardMeta(item);

  return (
    <Link
      href={`/donghua/${item.slug}`}
      className="group relative flex flex-col overflow-hidden rounded-2xl border border-white/[0.06] bg-[#18181B] transition-all duration-300 hover:-translate-y-1 hover:border-violet-500/40 hover:shadow-[0_8px_24px_rgba(124,58,237,0.18)]"
    >
      {/* Poster Container */}
      <div className="relative aspect-[3/4] w-full overflow-hidden bg-zinc-900">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={safeCover}
          alt={item.title}
          loading="lazy"
          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
        />

        {/* Gradient Bawah */}
        <div className="absolute inset-0 bg-gradient-to-t from-[#09090B] via-transparent to-black/30 opacity-90" />

        {/* Rank Badge (Opsional untuk Trending) */}
        {typeof rank === "number" && (
          <div className="absolute left-2.5 top-2.5 flex h-7 w-7 items-center justify-center rounded-lg bg-violet-600 text-xs font-extrabold text-white shadow-lg">
            #{rank}
          </div>
        )}

        {/* Type Badge (Movie vs ONA) */}
        {typeLabel && !rank && (
          <span
            className={`absolute left-2.5 top-2.5 rounded-md px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider backdrop-blur-md border ${
              isMovie
                ? "bg-amber-500/90 text-zinc-950 border-amber-300/50 shadow"
                : "bg-black/70 text-zinc-200 border-white/10"
            }`}
          >
            {typeLabel}
          </span>
        )}

        {/* Badge Ungu Episode / Movie Bawah Cover */}
        {episodeBadge && (
          <span
            className={`absolute bottom-2.5 left-2.5 rounded-md px-2 py-0.5 text-[11px] font-bold shadow ${
              isMovie
                ? "bg-amber-500/95 text-zinc-950"
                : "bg-violet-600/90 text-white"
            }`}
          >
            {episodeBadge}
          </span>
        )}

        {/* Hover Play Overlay */}
        <div className="absolute inset-0 flex items-center justify-center bg-black/40 opacity-0 transition-opacity duration-300 group-hover:opacity-100">
          <div className="flex h-11 w-11 items-center justify-center rounded-full bg-violet-600 text-white shadow-[0_0_20px_rgba(124,58,237,0.8)]">
            <Play className="h-5 w-5 fill-white ml-0.5" />
          </div>
        </div>
      </div>

      {/* Info Title */}
      <div className="flex flex-1 flex-col justify-between p-3">
        <h3 className="line-clamp-2 text-xs sm:text-sm font-semibold leading-snug text-zinc-100 group-hover:text-violet-300 transition-colors">
          {item.title}
        </h3>
        <div className="mt-1.5 flex items-center gap-1.5 text-[10px] font-medium text-zinc-500">
          <span>Sub Indo</span>
          <span>•</span>
          <span
            className={
              statusLabel === "Completed"
                ? "text-emerald-400 font-semibold"
                : statusLabel === "Hiatus"
                ? "text-amber-400 font-semibold"
                : "text-violet-400 font-semibold"
            }
          >
            {statusLabel}
          </span>
        </div>
      </div>
    </Link>
  );
}
