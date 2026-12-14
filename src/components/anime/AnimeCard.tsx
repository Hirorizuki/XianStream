import Image from "next/image";
import Link from "next/link";
import { Star, Play } from "lucide-react";

export interface AnimeCardData {
  id: string;
  slug: string;
  titleRomaji: string;
  titleEnglish?: string | null;
  posterUrl: string;
  averageScore: number;
  type: string;
  status: string;
  totalEpisodes?: number | null;
  latestEpisodeNumber?: number | null;
}

export function AnimeCard({ anime }: { anime: AnimeCardData }) {
  const displayTitle = anime.titleEnglish || anime.titleRomaji;

  return (
    <Link
      href={`/anime/${anime.slug}`}
      className="group relative flex flex-col gap-2 focus:outline-none"
    >
      {/* Poster Container */}
      <div className="relative aspect-[2/3] w-full overflow-hidden rounded-2xl border border-[#232334]/70 bg-[#12121B] transition-all duration-300 group-hover:-translate-y-1 group-hover:border-[#9B5CFF]/60 group-hover:shadow-[0_12px_30px_-10px_rgba(155,92,255,0.45)]">
        <Image
          src={anime.posterUrl}
          alt={displayTitle}
          fill
          sizes="(max-width: 640px) 33vw, (max-width: 1024px) 22vw, 18vw"
          className="object-cover transition-transform duration-500 group-hover:scale-105"
        />

        {/* Subtle Bottom Gradient */}
        <div className="absolute inset-0 bg-gradient-to-t from-[#09090F]/90 via-transparent to-transparent opacity-80" />

        {/* Top Left Format Badge */}
        <span className="absolute left-2 top-2 rounded-md bg-[#09090F]/80 px-1.5 py-0.5 text-[10px] font-semibold tracking-wide text-white backdrop-blur-md">
          {anime.type}
        </span>

        {/* Top Right Episode Badge */}
        {(anime.latestEpisodeNumber || anime.totalEpisodes) && (
          <span className="absolute right-2 top-2 rounded-md bg-[#9B5CFF]/90 px-1.5 py-0.5 text-[10px] font-semibold text-white shadow-sm">
            {anime.latestEpisodeNumber
              ? `Ep ${anime.latestEpisodeNumber}`
              : `${anime.totalEpisodes} Eps`}
          </span>
        )}

        {/* Hover Play Overlay */}
        <div className="absolute inset-0 flex items-center justify-center bg-[#09090F]/40 opacity-0 transition-opacity duration-300 group-hover:opacity-100">
          <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[#9B5CFF] text-white shadow-[0_0_20px_rgba(155,92,255,0.8)] transition-transform duration-300 group-hover:scale-110">
            <Play className="ml-0.5 h-5 w-5 fill-current" />
          </div>
        </div>
      </div>

      {/* Title & Rating (Sesuai layout kartu referensi) */}
      <div className="px-0.5">
        <h3 className="line-clamp-1 text-xs font-semibold text-white transition-colors group-hover:text-[#9B5CFF] sm:text-sm">
          {displayTitle}
        </h3>
        <div className="mt-1 flex items-center gap-2 text-[11px] text-[#9292A5]">
          <span className="inline-flex items-center gap-1 font-medium text-amber-400">
            <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
            {anime.averageScore > 0 ? anime.averageScore.toFixed(1) : "N/A"}
          </span>
          <span>•</span>
          <span className="capitalize">{anime.status.toLowerCase()}</span>
        </div>
      </div>
    </Link>
  );
}