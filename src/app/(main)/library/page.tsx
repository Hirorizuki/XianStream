"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { Bookmark, PlayCircle, Trash2 } from "lucide-react";

interface LocalWatchRecord {
  donghuaSlug: string;
  episodes: string[];
}

export default function LibraryPage() {
  const [records, setRecords] = useState<LocalWatchRecord[]>([]);

  useEffect(() => {
    const found: LocalWatchRecord[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && key.startsWith("xianstream_watched_")) {
        const slug = key.replace("xianstream_watched_", "");
        try {
          const episodes = JSON.parse(localStorage.getItem(key) || "[]");
          if (Array.isArray(episodes) && episodes.length > 0) {
            found.push({ donghuaSlug: slug, episodes });
          }
        } catch {
          // Abaikan data rusak
        }
      }
    }
    setRecords(found);
  }, []);

  const handleClear = (slug: string) => {
    localStorage.removeItem(`xianstream_watched_${slug}`);
    setRecords((prev) => prev.filter((r) => r.donghuaSlug !== slug));
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-6 sm:px-6 space-y-6">
      <div className="flex items-center gap-2.5">
        <Bookmark className="h-5 w-5 text-violet-400" />
        <h1 className="text-lg sm:text-xl font-extrabold text-white">
          Riwayat Tontonan Saya
        </h1>
      </div>

      {records.length > 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          {records.map((rec) => {
            const lastEp = rec.episodes[rec.episodes.length - 1];
            const cleanTitle = rec.donghuaSlug
              .split("-")
              .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
              .join(" ");

            return (
              <div
                key={rec.donghuaSlug}
                className="flex items-center justify-between rounded-2xl border border-white/10 bg-[#18181B] p-4"
              >
                <div className="min-w-0 pr-3">
                  <Link
                    href={`/donghua/${rec.donghuaSlug}`}
                    className="block truncate text-sm font-bold text-white hover:text-violet-400"
                  >
                    {cleanTitle}
                  </Link>
                  <p className="text-xs text-zinc-400 mt-0.5">
                    {rec.episodes.length} episode ditonton • Terakhir:{" "}
                    <span className="text-violet-300 font-semibold">{lastEp}</span>
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <Link
                    href={`/watch/${rec.donghuaSlug}/${lastEp}`}
                    className="inline-flex items-center gap-1 rounded-xl bg-violet-600 px-3 py-2 text-xs font-bold text-white hover:bg-violet-500"
                  >
                    <PlayCircle className="h-3.5 w-3.5" /> Lanjut
                  </Link>
                  <button
                    type="button"
                    onClick={() => handleClear(rec.donghuaSlug)}
                    title="Hapus Riwayat"
                    className="rounded-xl border border-white/10 p-2 text-zinc-400 hover:text-rose-400"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="rounded-2xl border border-white/10 bg-[#18181B] p-12 text-center space-y-2">
          <p className="text-sm font-semibold text-zinc-200">
            Belum ada riwayat tontonan
          </p>
          <p className="text-xs text-zinc-500">
            Mulai tonton donghua favoritmu, riwayat episode akan otomatis tersimpan di sini.
          </p>
        </div>
      )}
    </div>
  );
}