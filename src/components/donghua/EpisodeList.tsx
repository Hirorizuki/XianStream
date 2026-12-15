"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { Play, CheckCircle2, Search, ArrowUpDown } from "lucide-react";

export interface EpisodeListItem {
  id?: string;
  num: string;
  episodeNumber: number;
  slug: string;
  title: string;
  date?: string | null;
}

export interface EpisodeListProps {
  donghuaSlug: string;
  episodes: EpisodeListItem[];
  totalEpisodes?: number;
}

export function EpisodeList({
  donghuaSlug,
  episodes,
  totalEpisodes,
}: EpisodeListProps) {
  const [searchEp, setSearchEp] = useState("");
  const [ascending, setAscending] = useState(false);
  const [watchedSlugs, setWatchedSlugs] = useState<string[]>([]);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(`xianstream_watched_${donghuaSlug}`);
      if (raw) setWatchedSlugs(JSON.parse(raw));
    } catch {
      // Abaikan jika storage diblokir
    }
  }, [donghuaSlug]);

  const filtered = episodes
    .filter(
      (ep) =>
        ep.num.toLowerCase().includes(searchEp.toLowerCase()) ||
        ep.title.toLowerCase().includes(searchEp.toLowerCase())
    )
    .sort((a, b) =>
      ascending
        ? a.episodeNumber - b.episodeNumber
        : b.episodeNumber - a.episodeNumber
    );

  const displayCount =
    typeof totalEpisodes === "number" && totalEpisodes > 0
      ? totalEpisodes
      : episodes.length;

  const hasPartialList =
    typeof totalEpisodes === "number" && totalEpisodes > episodes.length;

  return (
    <div className="space-y-4">
      {/* Header & Filter Episode */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-base sm:text-lg font-bold text-white">
            {hasPartialList
              ? `Daftar Episode (${episodes.length} Tersedia • Total ${totalEpisodes} Ep)`
              : `Daftar Episode (${displayCount})`}
          </h2>
          {hasPartialList && (
            <p className="text-[11px] text-zinc-400 mt-0.5">
              Server sumber saat ini baru menyediakan {episodes.length} episode
              terbaru dari total {totalEpisodes} episode.
            </p>
          )}
        </div>

        <div className="flex items-center gap-2">
          <div className="relative flex-1 sm:w-48">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500" />
            <input
              type="text"
              value={searchEp}
              onChange={(e) => setSearchEp(e.target.value)}
              placeholder="Cari ep (mis: 78)..."
              className="w-full rounded-xl border border-white/10 bg-[#18181B] py-1.5 pl-8 pr-3 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-violet-500 focus:outline-none"
            />
          </div>

          <button
            type="button"
            onClick={() => setAscending((prev) => !prev)}
            title="Urutkan Episode"
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-[#18181B] px-3 py-1.5 text-xs font-semibold text-zinc-300 hover:border-violet-500/40"
          >
            <ArrowUpDown className="h-3.5 w-3.5 text-violet-400" />
            {ascending ? "Terlama" : "Terbaru"}
          </button>
        </div>
      </div>

      {/* Grid / List Episode */}
      {filtered.length > 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 max-h-[520px] overflow-y-auto pr-1">
          {filtered.map((ep, index) => {
            const isWatched = watchedSlugs.includes(ep.slug);
            return (
              <Link
                key={`${ep.slug}-${ep.episodeNumber}-${index}`}
                href={`/watch/${donghuaSlug}/${ep.slug}`}
                className={`group flex items-center justify-between rounded-xl border p-3 transition ${
                  isWatched
                    ? "border-white/[0.04] bg-zinc-900/40 text-zinc-500 hover:border-violet-500/30"
                    : "border-white/[0.08] bg-[#18181B] text-zinc-100 hover:border-violet-500/50 hover:bg-violet-600/10"
                }`}
              >
                <div className="min-w-0 pr-2">
                  <div className="flex items-center gap-2">
                    <span
                      className={`text-xs font-extrabold ${
                        isWatched ? "text-zinc-500" : "text-violet-400"
                      }`}
                    >
                      EP {ep.num}
                    </span>
                    {isWatched && (
                      <span className="inline-flex items-center gap-1 text-[10px] font-medium text-emerald-400/80">
                        <CheckCircle2 className="h-3 w-3" /> Ditonton
                      </span>
                    )}
                  </div>
                  <p className="truncate text-xs font-medium mt-0.5">
                    {ep.title}
                  </p>
                  {ep.date && (
                    <span className="text-[10px] text-zinc-500">{ep.date}</span>
                  )}
                </div>

                <div
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition ${
                    isWatched
                      ? "bg-white/5 text-zinc-500"
                      : "bg-violet-600/20 text-violet-400 group-hover:bg-violet-600 group-hover:text-white"
                  }`}
                >
                  <Play className="h-3.5 w-3.5 fill-current ml-0.5" />
                </div>
              </Link>
            );
          })}
        </div>
      ) : (
        <div className="rounded-2xl border border-white/10 bg-[#18181B] p-8 text-center text-xs text-zinc-400">
          Episode tidak ditemukan.
        </div>
      )}
    </div>
  );
}
