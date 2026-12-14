import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { AnimeCard, AnimeCardData } from "./AnimeCard";

interface AnimeRowSectionProps {
  title: string;
  seeAllHref?: string;
  items: AnimeCardData[];
}

export function AnimeRowSection({ title, seeAllHref, items }: AnimeRowSectionProps) {
  if (items.length === 0) return null;

  return (
    <section className="mx-auto max-w-7xl px-4 pt-8 sm:px-6 lg:px-8">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="font-display text-lg font-bold tracking-tight text-white sm:text-xl">
          {title}
        </h2>
        {seeAllHref && (
          <Link
            href={seeAllHref}
            className="inline-flex items-center gap-0.5 text-xs font-semibold text-[#9292A5] transition hover:text-[#9B5CFF] sm:text-sm"
          >
            See All
            <ChevronRight className="h-4 w-4" />
          </Link>
        )}
      </div>

      {/* Responsive Grid / Horizontal Snap Scroll */}
      <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 sm:gap-4 md:grid-cols-5 lg:grid-cols-6">
        {items.map((anime) => (
          <AnimeCard key={anime.id} anime={anime} />
        ))}
      </div>
    </section>
  );
}