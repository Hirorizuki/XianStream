"use client";

import { useState } from "react";
import Image from "next/image";
import {
  Search,
  Download,
  PlusCircle,
  Film,
  Users,
  Tv,
  MessageSquare,
  CheckCircle2,
} from "lucide-react";
import { useToast } from "@/components/ui/Toast";

interface AniListSearchItem {
  id: number;
  title: { romaji: string; english: string | null };
  coverImage: { large: string };
  format: string | null;
  status: string | null;
  seasonYear: number | null;
  episodes: number | null;
}

interface LocalAnimeOption {
  id: string;
  titleRomaji: string;
  titleEnglish: string | null;
  status: string;
  _count: { episodes: number };
}

interface AdminDashboardClientProps {
  stats: {
    totalAnime: number;
    totalEpisodes: number;
    totalUsers: number;
    totalComments: number;
  };
  localAnimeList: LocalAnimeOption[];
}

export function AdminDashboardClient({ stats, localAnimeList }: AdminDashboardClientProps) {
  const { showToast } = useToast();
  const [activeTab, setActiveTab] = useState<"import" | "episode" | "catalog">("import");

  // State AniList Importer
  const [searchQuery, setSearchQuery] = useState("");
  const [searching, setSearching] = useState(false);
  const [searchResults, setSearchResults] = useState<AniListSearchItem[]>([]);
  const [importingId, setImportingId] = useState<number | null>(null);
  const [markTrending, setMarkTrending] = useState(true);

  // State Tambah Episode
  const [selectedAnimeId, setSelectedAnimeId] = useState(localAnimeList[0]?.id ?? "");
  const [epNumber, setEpNumber] = useState("1");
  const [epTitle, setEpTitle] = useState("");
  const [serverName, setServerName] = useState("Yume Server 1");
  const [quality, setQuality] = useState("1080p");
  const [sourceType, setSourceType] = useState<"HLS" | "MP4" | "EMBED">("HLS");
  const [videoUrl, setVideoUrl] = useState("");
  const [savingEpisode, setSavingEpisode] = useState(false);

  const handleSearchAniList = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    setSearching(true);
    try {
      const res = await fetch(
        `/api/admin/search-anilist?q=${encodeURIComponent(searchQuery.trim())}`
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setSearchResults(data.results || []);
    } catch {
      showToast("Gagal mengambil data dari AniList", "error");
    } finally {
      setSearching(false);
    }
  };

  const handleImportAnime = async (anilistId: number) => {
    setImportingId(anilistId);
    try {
      const res = await fetch("/api/admin/import-anilist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          anilistId,
          isTrending: markTrending,
          isFeatured: false,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      showToast("Anime berhasil di-import ke database!", "success");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Gagal import anime", "error");
    } finally {
      setImportingId(null);
    }
  };

  const handleCreateEpisode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedAnimeId || !videoUrl.trim()) {
      showToast("Pilih anime dan masukkan URL video terlebih dahulu", "error");
      return;
    }

    setSavingEpisode(true);
    try {
      const res = await fetch("/api/admin/episodes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          animeId: selectedAnimeId,
          number: Number(epNumber),
          title: epTitle.trim() || undefined,
          sources: [
            {
              serverName,
              quality,
              type: sourceType,
              url: videoUrl.trim(),
              isDefault: true,
            },
          ],
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      showToast(`Episode ${epNumber} berhasil dipublikasikan!`, "success");
      setEpNumber(String(Number(epNumber) + 1));
      setEpTitle("");
      setVideoUrl("");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Gagal menambahkan episode", "error");
    } finally {
      setSavingEpisode(false);
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
      <div className="mb-6">
        <h1 className="font-display text-2xl font-extrabold text-white sm:text-3xl">
          YUME <span className="text-[#9B5CFF]">COMMAND CENTER</span>
        </h1>
        <p className="mt-1 text-xs text-[#9292A5]">
          Kelola katalog anime, sumber streaming episode, dan komunitas dalam satu panel.
        </p>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
        <StatCard icon={Tv} label="Total Anime" value={stats.totalAnime} />
        <StatCard icon={Film} label="Total Episodes" value={stats.totalEpisodes} />
        <StatCard icon={Users} label="Registered Users" value={stats.totalUsers} />
        <StatCard icon={MessageSquare} label="Comments" value={stats.totalComments} />
      </div>

      {/* Navigation Tabs */}
      <div className="mt-8 flex flex-wrap gap-2 border-b border-[#232334] pb-3">
        {[
          { id: "import", label: "1. Import dari AniList" },
          { id: "episode", label: "2. Upload Link Episode" },
          { id: "catalog", label: `3. Katalog Lokal (${localAnimeList.length})` },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setActiveTab(t.id as typeof activeTab)}
            className={`rounded-xl px-4 py-2 text-xs font-bold transition sm:text-sm ${
              activeTab === t.id
                ? "bg-yume-gradient text-white shadow-md"
                : "bg-[#12121B] text-[#9292A5] hover:text-white"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* TAB 1: ONE-CLICK ANILIST IMPORTER */}
      {activeTab === "import" && (
        <div className="mt-6 rounded-3xl border border-[#232334] bg-[#12121B] p-5 sm:p-6">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div>
              <h2 className="font-display text-lg font-bold text-white">
                One-Click AniList Metadata Importer
              </h2>
              <p className="text-xs text-[#9292A5]">
                Cari judul anime dari AniList dan simpan poster HD, banner, sinopsis, genre, serta
                studio otomatis.
              </p>
            </div>
            <label className="flex items-center gap-2 text-xs text-[#D0D0DF]">
              <input
                type="checkbox"
                checked={markTrending}
                onChange={(e) => setMarkTrending(e.target.checked)}
                className="h-4 w-4 accent-[#9B5CFF]"
              />
              Tandai sebagai Trending
            </label>
          </div>

          <form onSubmit={handleSearchAniList} className="mt-4 flex gap-2">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Ketik judul anime (misal: Jujutsu Kaisen, Dandadan, Frieren)..."
              className="h-11 flex-1 rounded-xl border border-[#232334] bg-[#09090F] px-4 text-sm text-white focus:border-[#9B5CFF] focus:outline-none"
            />
            <button
              type="submit"
              disabled={searching}
              className="inline-flex items-center gap-2 rounded-xl bg-yume-gradient px-5 text-xs font-bold text-white disabled:opacity-50"
            >
              <Search className="h-4 w-4" />
              {searching ? "Mencari..." : "Cari"}
            </button>
          </form>

          {searchResults.length > 0 && (
            <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {searchResults.map((item) => {
                const title = item.title.english || item.title.romaji;
                return (
                  <div
                    key={item.id}
                    className="flex flex-col justify-between rounded-2xl border border-[#232334] bg-[#09090F] p-3"
                  >
                    <div className="flex gap-3">
                      <div className="relative h-20 w-14 shrink-0 overflow-hidden rounded-lg">
                        <Image
                          src={item.coverImage.large}
                          alt={title}
                          fill
                          className="object-cover"
                        />
                      </div>
                      <div className="min-w-0">
                        <h3 className="line-clamp-2 text-xs font-bold text-white">{title}</h3>
                        <p className="mt-1 text-[11px] text-[#9292A5]">
                          {item.format} • {item.seasonYear || "TBA"}
                        </p>
                        <p className="text-[11px] text-[#9B5CFF]">
                          {item.episodes ? `${item.episodes} Eps` : item.status}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={importingId === item.id}
                      onClick={() => handleImportAnime(item.id)}
                      className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#9B5CFF]/20 py-2 text-xs font-bold text-[#D8BFFF] transition hover:bg-[#9B5CFF] hover:text-white disabled:opacity-50"
                    >
                      <Download className="h-3.5 w-3.5" />
                      {importingId === item.id ? "Importing..." : "Import ke DB"}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: UPLOAD EPISODE & VIDEO SOURCE */}
      {activeTab === "episode" && (
        <form
          onSubmit={handleCreateEpisode}
          className="mt-6 max-w-2xl space-y-4 rounded-3xl border border-[#232334] bg-[#12121B] p-6"
        >
          <h2 className="font-display text-lg font-bold text-white">
            Publikasikan Episode & Sumber Video
          </h2>

          <div>
            <label className="text-xs font-semibold text-[#9292A5]">Pilih Anime</label>
            <select
              value={selectedAnimeId}
              onChange={(e) => setSelectedAnimeId(e.target.value)}
              className="mt-1.5 h-11 w-full rounded-xl border border-[#232334] bg-[#09090F] px-3.5 text-sm text-white focus:border-[#9B5CFF] focus:outline-none"
            >
              {localAnimeList.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.titleEnglish || a.titleRomaji} ({a._count.episodes} eps)
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-[#9292A5]">Nomor Episode</label>
              <input
                type="number"
                step="0.5"
                required
                value={epNumber}
                onChange={(e) => setEpNumber(e.target.value)}
                className="mt-1.5 h-11 w-full rounded-xl border border-[#232334] bg-[#09090F] px-3.5 text-sm text-white focus:border-[#9B5CFF] focus:outline-none"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-[#9292A5]">Judul Episode (Opsional)</label>
              <input
                type="text"
                value={epTitle}
                onChange={(e) => setEpTitle(e.target.value)}
                placeholder="Contoh: Awal Petualangan"
                className="mt-1.5 h-11 w-full rounded-xl border border-[#232334] bg-[#09090F] px-3.5 text-sm text-white focus:border-[#9B5CFF] focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="text-xs font-semibold text-[#9292A5]">Nama Server</label>
              <input
                type="text"
                required
                value={serverName}
                onChange={(e) => setServerName(e.target.value)}
                className="mt-1.5 h-11 w-full rounded-xl border border-[#232334] bg-[#09090F] px-3.5 text-xs text-white focus:border-[#9B5CFF] focus:outline-none"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-[#9292A5]">Resolusi</label>
              <select
                value={quality}
                onChange={(e) => setQuality(e.target.value)}
                className="mt-1.5 h-11 w-full rounded-xl border border-[#232334] bg-[#09090F] px-3 text-xs text-white focus:border-[#9B5CFF] focus:outline-none"
              >
                <option value="1080p">1080p</option>
                <option value="720p">720p</option>
                <option value="480p">480p</option>
                <option value="AUTO">AUTO</option>
              </select>
            </div>

            <div>
              <label className="text-xs font-semibold text-[#9292A5]">Tipe Stream</label>
              <select
                value={sourceType}
                onChange={(e) => setSourceType(e.target.value as "HLS" | "MP4" | "EMBED")}
                className="mt-1.5 h-11 w-full rounded-xl border border-[#232334] bg-[#09090F] px-3 text-xs text-white focus:border-[#9B5CFF] focus:outline-none"
              >
                <option value="HLS">HLS (.m3u8)</option>
                <option value="MP4">Direct MP4</option>
                <option value="EMBED">Iframe Embed</option>
              </select>
            </div>
          </div>

          <div>
            <label className="text-xs font-semibold text-[#9292A5]">URL Video / Embed</label>
            <input
              type="url"
              required
              value={videoUrl}
              onChange={(e) => setVideoUrl(e.target.value)}
              placeholder="https://.../playlist.m3u8 atau https://www.youtube.com/embed/..."
              className="mt-1.5 h-11 w-full rounded-xl border border-[#232334] bg-[#09090F] px-3.5 text-sm text-white focus:border-[#9B5CFF] focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={savingEpisode}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-yume-gradient py-3 text-sm font-bold text-white shadow-[0_8px_25px_-5px_rgba(155,92,255,0.6)] transition hover:opacity-95 disabled:opacity-50"
          >
            <PlusCircle className="h-4 w-4" />
            {savingEpisode ? "Menyimpan..." : "Publikasikan Episode"}
          </button>
        </form>
      )}

      {/* TAB 3: KATALOG LOKAL */}
      {activeTab === "catalog" && (
        <div className="mt-6 overflow-hidden rounded-2xl border border-[#232334] bg-[#12121B]">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#232334] bg-[#09090F] text-[#9292A5]">
              <tr>
                <th className="px-4 py-3">Judul Anime</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Episode Terupload</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#232334]">
              {localAnimeList.map((a) => (
                <tr key={a.id} className="hover:bg-[#191926]/50">
                  <td className="px-4 py-3 font-semibold text-white">
                    {a.titleEnglish || a.titleRomaji}
                  </td>
                  <td className="px-4 py-3">
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#9B5CFF]/15 px-2.5 py-0.5 text-[11px] font-medium text-[#D8BFFF]">
                      <CheckCircle2 className="h-3 w-3" /> {a.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-[#9292A5]">{a._count.episodes} Episode</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function StatCard({
  icon: Icon,
  label,
  value,
}: {
  icon: React.ElementType;
  label: string;
  value: number;
}) {
  return (
    <div className="rounded-2xl border border-[#232334] bg-[#12121B] p-4">
      <div className="flex items-center justify-between">
        <span className="text-xs text-[#9292A5]">{label}</span>
        <Icon className="h-4 w-4 text-[#9B5CFF]" />
      </div>
      <p className="mt-2 font-display text-2xl font-extrabold text-white">{value}</p>
    </div>
  );
}