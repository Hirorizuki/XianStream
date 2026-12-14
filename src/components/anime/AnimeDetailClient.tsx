"use client";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  Play,
  Heart,
  Bookmark,
  Share2,
  Star,
  Calendar,
  Film,
  Building2,
  Send,
  Check,
} from "lucide-react";
import { useToast } from "@/components/ui/Toast";
import { AnimeCard, AnimeCardData } from "./AnimeCard";
import { formatTime } from "@/lib/utils";

interface EpisodeItem {
  id: string;
  number: number;
  title: string | null;
  thumbnailUrl: string | null;
  duration: number | null;
  isFiller: boolean;
}

interface CommentItem {
  id: string;
  content: string;
  createdAt: string;
  user: {
    name: string | null;
    username: string | null;
  };
}

interface AnimeDetailClientProps {
  anime: {
    id: string;
    slug: string;
    titleRomaji: string;
    titleEnglish: string | null;
    titleJapanese: string | null;
    synopsis: string | null;
    posterUrl: string;
    bannerUrl: string | null;
    type: string;
    status: string;
    season: string | null;
    releaseYear: number | null;
    totalEpisodes: number | null;
    duration: number | null;
    averageScore: number;
    ratingCount: number;
    genres: { name: string; slug: string }[];
    studios: { name: string }[];
  };
  episodes: EpisodeItem[];
  relatedAnime: AnimeCardData[];
  initialComments: CommentItem[];
  initialWatchlist: boolean;
  initialFavorite: boolean;
  watchedEpisodeIds: string[];
  isLoggedIn: boolean;
}

export function AnimeDetailClient({
  anime,
  episodes,
  relatedAnime,
  initialComments,
  initialWatchlist,
  initialFavorite,
  watchedEpisodeIds,
  isLoggedIn,
}: AnimeDetailClientProps) {
  const [activeTab, setActiveTab] = useState<"episodes" | "related" | "details">("episodes");
  const [inWatchlist, setInWatchlist] = useState(initialWatchlist);
  const [isFavorite, setIsFavorite] = useState(initialFavorite);
  const [comments, setComments] = useState<CommentItem[]>(initialComments);
  const [commentText, setCommentText] = useState("");
  const [submittingComment, setSubmittingComment] = useState(false);
  const { showToast } = useToast();

  const displayTitle = anime.titleEnglish || anime.titleRomaji;
  const firstEpisode = episodes[0];
  const watchedSet = new Set(watchedEpisodeIds);

  const handleToggleLibrary = async (type: "WATCHLIST" | "FAVORITE") => {
    if (!isLoggedIn) {
      showToast("Silakan login terlebih dahulu", "info");
      return;
    }

    try {
      const res = await fetch("/api/library/toggle", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ animeId: anime.id, type }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      if (type === "WATCHLIST") {
        setInWatchlist(data.active);
        showToast(
          data.active ? "Ditambahkan ke Watchlist" : "Dihapus dari Watchlist",
          "success"
        );
      } else {
        setIsFavorite(data.active);
        showToast(
          data.active ? "Ditambahkan ke Favorite" : "Dihapus dari Favorite",
          "success"
        );
      }
    } catch {
      showToast("Gagal memperbarui library", "error");
    }
  };

  const handleShare = async () => {
    const shareUrl = window.location.href;
    if (navigator.share) {
      await navigator.share({ title: displayTitle, url: shareUrl }).catch(() => {});
    } else {
      await navigator.clipboard.writeText(shareUrl);
      showToast("Link anime disalin ke clipboard!", "success");
    }
  };

  const handlePostComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isLoggedIn) {
      showToast("Login untuk mengirim komentar", "info");
      return;
    }
    if (!commentText.trim()) return;

    setSubmittingComment(true);
    try {
      const res = await fetch("/api/comments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          animeId: anime.id,
          content: commentText.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      setComments((prev) => [data.comment, ...prev]);
      setCommentText("");
      showToast("Komentar terkirim", "success");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Gagal mengirim komentar", "error");
    } finally {
      setSubmittingComment(false);
    }
  };

  return (
    <div className="pb-12">
      {/* Top Banner Backdrop */}
      <div className="relative h-64 w-full overflow-hidden bg-[#12121B] sm:h-80 lg:h-96">
        <Image
          src={anime.bannerUrl || anime.posterUrl}
          alt={displayTitle}
          fill
          priority
          className="object-cover object-center opacity-65"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#09090F] via-[#09090F]/60 to-transparent" />
      </div>

      {/* Main Info Section */}
      <div className="relative z-10 mx-auto -mt-28 max-w-7xl px-4 sm:-mt-32 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-6 md:flex-row md:items-end">
          {/* Poster */}
          <div className="relative mx-auto aspect-[2/3] w-40 shrink-0 overflow-hidden rounded-2xl border-2 border-[#232334] bg-[#12121B] shadow-2xl sm:w-48 md:mx-0">
            <Image src={anime.posterUrl} alt={displayTitle} fill className="object-cover" />
          </div>

          {/* Title, Meta & CTA */}
          <div className="flex-1 text-center md:text-left">
            <h1 className="font-display text-2xl font-extrabold text-white sm:text-3xl lg:text-4xl">
              {displayTitle}
            </h1>
            {anime.titleRomaji !== displayTitle && (
              <p className="mt-1 text-xs text-[#9292A5] sm:text-sm">{anime.titleRomaji}</p>
            )}

            {/* Rating & Episode Count Row */}
            <div className="mt-3 flex flex-wrap items-center justify-center gap-3 text-xs text-[#9292A5] md:justify-start sm:text-sm">
              <span className="inline-flex items-center gap-1 font-bold text-amber-400">
                <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
                {anime.averageScore > 0 ? anime.averageScore.toFixed(1) : "N/A"}
                <span className="font-normal text-[#9292A5]">({anime.ratingCount})</span>
              </span>
              <span>•</span>
              <span className="rounded-md bg-[#12121B] px-2 py-0.5 font-semibold text-white">
                {anime.type}
              </span>
              <span>•</span>
              <span>{anime.totalEpisodes ? `${anime.totalEpisodes} eps` : "Ongoing"}</span>
              <span>•</span>
              <span className="capitalize text-[#9B5CFF]">{anime.status.toLowerCase()}</span>
            </div>

            {/* Genre Chips */}
            <div className="mt-3 flex flex-wrap justify-center gap-2 md:justify-start">
              {anime.genres.map((g) => (
                <Link
                  key={g.slug}
                  href={`/explore?genre=${g.slug}`}
                  className="rounded-full border border-[#232334] bg-[#12121B] px-3 py-1 text-xs font-medium text-[#D0D0DF] transition hover:border-[#9B5CFF] hover:text-white"
                >
                  {g.name}
                </Link>
              ))}
            </div>

            {/* Synopsis */}
            {anime.synopsis && (
              <p className="mt-4 line-clamp-3 max-w-3xl text-xs leading-relaxed text-[#9292A5] sm:text-sm">
                {anime.synopsis}
              </p>
            )}

            {/* Primary CTA + Quick Action Buttons (Adaptasi Referensi Detail Screen) */}
            <div className="mt-5 flex flex-wrap items-center justify-center gap-3 md:justify-start">
              {firstEpisode ? (
                <Link
                  href={`/watch/${anime.slug}/${firstEpisode.number}`}
                  className="inline-flex min-w-[180px] items-center justify-center gap-2 rounded-2xl bg-yume-gradient px-7 py-3.5 text-sm font-bold text-white shadow-[0_8px_25px_-5px_rgba(155,92,255,0.65)] transition hover:opacity-95"
                >
                  <Play className="h-4 w-4 fill-current" />
                  Watch Now
                </Link>
              ) : (
                <span className="inline-flex items-center gap-2 rounded-2xl border border-[#232334] bg-[#12121B] px-6 py-3.5 text-xs font-semibold text-[#9292A5]">
                  Belum Ada Episode
                </span>
              )}

              <button
                type="button"
                onClick={() => handleToggleLibrary("WATCHLIST")}
                className={`flex items-center gap-2 rounded-2xl border px-4 py-3.5 text-xs font-semibold transition ${
                  inWatchlist
                    ? "border-[#9B5CFF] bg-[#9B5CFF]/15 text-[#D8BFFF]"
                    : "border-[#232334] bg-[#12121B] text-white hover:border-[#9B5CFF]/50"
                }`}
              >
                {inWatchlist ? <Check className="h-4 w-4 text-[#9B5CFF]" /> : <Bookmark className="h-4 w-4" />}
                Watchlist
              </button>

              <button
                type="button"
                onClick={() => handleToggleLibrary("FAVORITE")}
                className={`flex items-center gap-2 rounded-2xl border px-4 py-3.5 text-xs font-semibold transition ${
                  isFavorite
                    ? "border-rose-500/60 bg-rose-500/15 text-rose-300"
                    : "border-[#232334] bg-[#12121B] text-white hover:border-rose-500/50"
                }`}
              >
                <Heart className={`h-4 w-4 ${isFavorite ? "fill-rose-500 text-rose-500" : ""}`} />
                Favorite
              </button>

              <button
                type="button"
                onClick={handleShare}
                aria-label="Bagikan"
                className="flex h-12 w-12 items-center justify-center rounded-2xl border border-[#232334] bg-[#12121B] text-[#9292A5] transition hover:border-[#9B5CFF]/50 hover:text-white"
              >
                <Share2 className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Navigation Tabs: Episodes | Related | Details */}
        <div className="mt-8 border-b border-[#232334]">
          <div className="flex gap-6">
            {(
              [
                { id: "episodes", label: `Episodes (${episodes.length})` },
                { id: "related", label: "Related" },
                { id: "details", label: "Details & Discussion" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`relative pb-3 text-sm font-bold transition ${
                  activeTab === tab.id ? "text-[#9B5CFF]" : "text-[#9292A5] hover:text-white"
                }`}
              >
                {tab.label}
                {activeTab === tab.id && (
                  <span className="absolute bottom-0 left-0 right-0 h-0.5 rounded-full bg-[#9B5CFF]" />
                )}
              </button>
            ))}
          </div>
        </div>

        {/* Tab Contents */}
        <div className="mt-6">
          {activeTab === "episodes" && (
            <div>
              {episodes.length === 0 ? (
                <div className="rounded-2xl border border-[#232334] bg-[#12121B] p-8 text-center text-xs text-[#9292A5]">
                  Episode belum tersedia untuk anime ini.
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {episodes.map((ep) => {
                    const isWatched = watchedSet.has(ep.id);
                    return (
                      <Link
                        key={ep.id}
                        href={`/watch/${anime.slug}/${ep.number}`}
                        className={`group flex items-center gap-3.5 rounded-2xl border p-3 transition ${
                          isWatched
                            ? "border-[#232334]/60 bg-[#12121B]/50 opacity-75 hover:opacity-100"
                            : "border-[#232334] bg-[#12121B] hover:border-[#9B5CFF]/60"
                        }`}
                      >
                        <div className="relative h-16 w-28 shrink-0 overflow-hidden rounded-xl bg-[#191926]">
                          <Image
                            src={ep.thumbnailUrl || anime.bannerUrl || anime.posterUrl}
                            alt={`Episode ${ep.number}`}
                            fill
                            className="object-cover transition-transform duration-300 group-hover:scale-105"
                          />
                          <div className="absolute inset-0 flex items-center justify-center bg-black/35">
                            <Play className="h-5 w-5 fill-white text-white" />
                          </div>
                        </div>

                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-bold text-[#9B5CFF]">
                              EP {ep.number}
                            </span>
                            {ep.isFiller && (
                              <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-amber-300">
                                Filler
                              </span>
                            )}
                          </div>
                          <p className="mt-0.5 truncate text-sm font-semibold text-white group-hover:text-[#9B5CFF]">
                            {ep.title || `Episode ${ep.number}`}
                          </p>
                          {ep.duration && (
                            <p className="mt-1 text-[11px] text-[#9292A5]">
                              {formatTime(ep.duration)}
                            </p>
                          )}
                        </div>
                      </Link>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {activeTab === "related" && (
            <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-6">
              {relatedAnime.map((item) => (
                <AnimeCard key={item.id} anime={item} />
              ))}
            </div>
          )}

          {activeTab === "details" && (
            <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
              {/* Metadata Info Card */}
              <div className="space-y-3 rounded-2xl border border-[#232334] bg-[#12121B] p-5 text-xs">
                <h3 className="font-display text-sm font-bold text-white">Information</h3>
                <div className="flex justify-between border-b border-[#232334]/60 pb-2">
                  <span className="text-[#9292A5]">Japanese</span>
                  <span className="font-medium text-white">{anime.titleJapanese || "-"}</span>
                </div>
                <div className="flex justify-between border-b border-[#232334]/60 pb-2">
                  <span className="inline-flex items-center gap-1.5 text-[#9292A5]">
                    <Film className="h-3.5 w-3.5" /> Format
                  </span>
                  <span className="font-medium text-white">{anime.type}</span>
                </div>
                <div className="flex justify-between border-b border-[#232334]/60 pb-2">
                  <span className="inline-flex items-center gap-1.5 text-[#9292A5]">
                    <Calendar className="h-3.5 w-3.5" /> Season
                  </span>
                  <span className="font-medium text-white">
                    {anime.season ? `${anime.season} ${anime.releaseYear ?? ""}` : anime.releaseYear || "-"}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="inline-flex items-center gap-1.5 text-[#9292A5]">
                    <Building2 className="h-3.5 w-3.5" /> Studio
                  </span>
                  <span className="font-medium text-white">
                    {anime.studios.map((s) => s.name).join(", ") || "-"}
                  </span>
                </div>
              </div>

              {/* Community Comments */}
              <div className="lg:col-span-2">
                <h3 className="font-display text-sm font-bold text-white">
                  Comments ({comments.length})
                </h3>

                <form onSubmit={handlePostComment} className="mt-3 flex gap-2">
                  <input
                    type="text"
                    value={commentText}
                    onChange={(e) => setCommentText(e.target.value)}
                    placeholder={
                      isLoggedIn
                        ? "Tulis komentar tentang anime ini..."
                        : "Login untuk berkomentar..."
                    }
                    disabled={!isLoggedIn || submittingComment}
                    className="flex-1 rounded-xl border border-[#232334] bg-[#12121B] px-4 py-2.5 text-xs text-white placeholder-[#9292A5] focus:border-[#9B5CFF] focus:outline-none disabled:opacity-50"
                  />
                  <button
                    type="submit"
                    disabled={!isLoggedIn || submittingComment || !commentText.trim()}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-yume-gradient px-4 py-2.5 text-xs font-bold text-white disabled:opacity-50"
                  >
                    <Send className="h-3.5 w-3.5" />
                    Kirim
                  </button>
                </form>

                <div className="mt-4 space-y-3">
                  {comments.map((c) => (
                    <div
                      key={c.id}
                      className="rounded-2xl border border-[#232334] bg-[#12121B] p-4"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-[#9B5CFF]">
                          {c.user.name || c.user.username || "Member"}
                        </span>
                        <span className="text-[11px] text-[#9292A5]">
                          {new Date(c.createdAt).toLocaleDateString("id-ID")}
                        </span>
                      </div>
                      <p className="mt-1.5 text-xs leading-relaxed text-[#E2E2EC]">{c.content}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}