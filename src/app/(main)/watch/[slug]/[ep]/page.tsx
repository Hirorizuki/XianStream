import React from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft, ChevronRight, List } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { scraperManager } from "@/scrapers";
import { DualVideoPlayer } from "@/components/player/DualVideoPlayer";
import { EpisodeComments } from "@/components/comments/EpisodeComments";

interface WatchPageProps {
  params: Promise<{ slug: string; ep: string }>;
}

export default async function WatchPage({ params }: WatchPageProps) {
  const { slug, ep } = await params;

  const donghua = await prisma.donghua.findUnique({
    where: { slug },
    include: {
      episodes: {
        orderBy: { episodeNumber: "asc" },
      },
    },
  });

  if (!donghua) notFound();

  const currentIndex = donghua.episodes.findIndex((item) => item.slug === ep);
  const currentEpisode = donghua.episodes[currentIndex];
  if (!currentEpisode) notFound();

  const prevEpisode = currentIndex > 0 ? donghua.episodes[currentIndex - 1] : null;
  const nextEpisode =
    currentIndex < donghua.episodes.length - 1
      ? donghua.episodes[currentIndex + 1]
      : null;

  // Ambil stream mirror & link download dari sumber scrape jika memiliki sourceUrl
  let streams: { label: string; url: string; isHls: boolean }[] = [];
  let downloads: { quality: string; links: { host: string; url: string }[] }[] = [];

  if (currentEpisode.sourceUrl) {
    try {
      const scraped = await scraperManager.getEpisode(currentEpisode.sourceUrl);
      streams = scraped.streams;
      downloads = scraped.downloads;
    } catch (err) {
      console.warn("[WatchPage] Gagal mengambil stream dari sumber:", err);
    }
  }

  // Fallback jika admin menambahkan stream manual di database
  if (streams.length === 0) {
    const dbStreams = await prisma.streamingSource.findMany({
      where: { episodeId: currentEpisode.id },
      orderBy: { priority: "asc" },
    });
    streams = dbStreams.map((s) => ({
      label: s.label,
      url: s.streamUrl,
      isHls: s.isHls,
    }));
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-6 sm:px-6 space-y-6">
      {/* Breadcrumb & Judul Episode */}
      <div className="space-y-1">
        <Link
          href={`/donghua/${donghua.slug}`}
          className="text-xs font-bold text-violet-400 hover:text-violet-300"
        >
          ← {donghua.title}
        </Link>
        <h1 className="text-lg sm:text-2xl font-extrabold text-white">
          {donghua.title} — Episode {currentEpisode.episodeNumber}
        </h1>
      </div>

      {/* Pemutar Video + Server Mirror + Download */}
      <DualVideoPlayer
        donghuaSlug={donghua.slug}
        episodeId={currentEpisode.id}
        episodeSlug={currentEpisode.slug}
        streams={streams}
        downloads={downloads}
      />

      {/* Navigasi Episode Prev / All / Next */}
      <div className="grid grid-cols-3 gap-2.5">
        {prevEpisode ? (
          <Link
            href={`/watch/${donghua.slug}/${prevEpisode.slug}`}
            className="flex items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-[#18181B] py-3 text-xs font-bold text-zinc-200 hover:border-violet-500 transition"
          >
            <ChevronLeft className="h-4 w-4" /> Ep {prevEpisode.episodeNumber}
          </Link>
        ) : (
          <div className="flex items-center justify-center rounded-xl border border-white/5 bg-zinc-900/40 py-3 text-xs text-zinc-600">
            Awal
          </div>
        )}

        <Link
          href={`/donghua/${donghua.slug}`}
          className="flex items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-[#18181B] py-3 text-xs font-bold text-violet-300 hover:border-violet-500 transition"
        >
          <List className="h-4 w-4" /> Semua Ep
        </Link>

        {nextEpisode ? (
          <Link
            href={`/watch/${donghua.slug}/${nextEpisode.slug}`}
            className="flex items-center justify-center gap-1.5 rounded-xl bg-violet-600 py-3 text-xs font-bold text-white hover:bg-violet-500 transition"
          >
            Ep {nextEpisode.episodeNumber} <ChevronRight className="h-4 w-4" />
          </Link>
        ) : (
          <div className="flex items-center justify-center rounded-xl border border-white/5 bg-zinc-900/40 py-3 text-xs text-zinc-600">
            Terbaru
          </div>
        )}
      </div>

      {/* Komentar Episode (Terkunci untuk Guest) */}
      <EpisodeComments
        episodeId={currentEpisode.id}
        callbackPath={`/watch/${donghua.slug}/${currentEpisode.slug}`}
      />
    </div>
  );
}