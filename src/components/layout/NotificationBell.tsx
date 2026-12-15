"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import {
  Bell,
  Megaphone,
  Sparkles,
  Tv,
  CheckCheck,
  MessageSquare,
  Bookmark,
  Loader2,
  X,
} from "lucide-react";

interface NotificationPayload {
  isLoggedIn: boolean;
  unreadCount: number;
  latestActivityAt: string | null;
  announcements: {
    id: string;
    content: string;
    href: string;
    createdAt: string;
  }[];
  accountNotifications: {
    id: string;
    category: "COMMUNITY" | "WATCHLIST";
    title: string;
    description: string;
    href: string;
    isRead: boolean;
    createdAt: string;
  }[];
  latestReleases: {
    id: string;
    donghuaTitle: string;
    episodeNumber: number;
    isMovie?: boolean;
    posterUrl: string | null;
    href: string;
    createdAt: string;
  }[];
}

const LAST_SEEN_KEY = "xianstream_notif_last_seen";

function formatRelativeTime(isoDate: string): string {
  const diffSec = Math.floor((Date.now() - new Date(isoDate).getTime()) / 1000);
  if (diffSec < 60) return "Baru saja";
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m lalu`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}j lalu`;
  return `${Math.floor(diffSec / 86400)}h lalu`;
}

export function NotificationBell() {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [hasNewGlobal, setHasNewGlobal] = useState(false);
  const [data, setData] = useState<NotificationPayload | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const loadNotifications = async (markSeen = false) => {
    setLoading(true);
    try {
      const res = await fetch("/api/notifications", { cache: "no-store" });
      if (res.ok) {
        const json: NotificationPayload = await res.json();
        setData(json);

        if (json.latestActivityAt) {
          const latestTime = new Date(json.latestActivityAt).getTime();
          if (markSeen) {
            localStorage.setItem(LAST_SEEN_KEY, String(latestTime));
            setHasNewGlobal(false);
          } else {
            const lastSeen = Number(localStorage.getItem(LAST_SEEN_KEY) || "0");
            setHasNewGlobal(latestTime > lastSeen);
          }
        }
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadNotifications(false);

    // Cek ulang otomatis setiap 90 detik & saat pengguna kembali membuka tab
    const interval = setInterval(() => {
      if (document.visibilityState === "visible") {
        loadNotifications(false);
      }
    }, 90_000);

    const handleVisibility = () => {
      if (document.visibilityState === "visible") {
        loadNotifications(false);
      }
    };

    document.addEventListener("visibilitychange", handleVisibility);
    return () => {
      clearInterval(interval);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, []);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  const handleToggle = () => {
    const nextState = !open;
    setOpen(nextState);
    if (nextState) {
      loadNotifications(true);
    }
  };

  const handleMarkAllRead = async () => {
    await fetch("/api/notifications", { method: "PATCH" });
    setHasNewGlobal(false);
    setData((prev) =>
      prev
        ? {
            ...prev,
            unreadCount: 0,
            accountNotifications: prev.accountNotifications.map((n) => ({
              ...n,
              isRead: true,
            })),
          }
        : prev
    );
  };

  const unreadCount = data?.unreadCount || 0;
  const showRedDot = unreadCount > 0 || hasNewGlobal;

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={handleToggle}
        aria-label="Notifikasi"
        className="relative rounded-full p-2 text-zinc-400 transition hover:bg-white/5 hover:text-white"
      >
        <Bell className="h-5 w-5" />
        {showRedDot && (
          <span className="absolute right-1.5 top-1.5 flex h-2.5 w-2.5">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-rose-400 opacity-75" />
            <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-rose-500 ring-2 ring-[#09090B]" />
          </span>
        )}
      </button>

      {open && (
        <div className="fixed inset-x-3 top-16 sm:absolute sm:inset-x-auto sm:right-0 sm:top-11 sm:w-96 z-50 overflow-hidden rounded-2xl border border-white/15 bg-[#121216] shadow-2xl">
          {/* Header Panel */}
          <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
            <div className="flex items-center gap-2">
              <span className="text-sm font-extrabold text-white">Notifikasi</span>
              {unreadCount > 0 && (
                <span className="rounded-full bg-rose-500 px-2 py-0.5 text-[10px] font-bold text-white">
                  {unreadCount} Baru
                </span>
              )}
            </div>

            <div className="flex items-center gap-3">
              {data?.isLoggedIn && unreadCount > 0 && (
                <button
                  type="button"
                  onClick={handleMarkAllRead}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-violet-400 hover:text-violet-300"
                >
                  <CheckCheck className="h-3.5 w-3.5" /> Tandai dibaca
                </button>
              )}

              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Tutup notifikasi"
                className="rounded-lg p-1 text-zinc-400 hover:bg-white/10 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Body Scrollable */}
          <div className="max-h-[75vh] overflow-y-auto divide-y divide-white/10">
            {loading && !data ? (
              <div className="flex items-center justify-center py-10 text-zinc-400">
                <Loader2 className="h-5 w-5 animate-spin text-violet-500" />
              </div>
            ) : (
              <>
                {/* SEKSI 1: PENGUMUMAN KHUSUS ADMIN */}
                {data?.announcements && data.announcements.length > 0 && (
                  <div className="p-3 space-y-2 bg-amber-500/[0.04]">
                    <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-amber-400">
                      <Megaphone className="h-3.5 w-3.5" /> Pengumuman Sekte
                    </div>
                    {data.announcements.map((item) => (
                      <Link
                        key={item.id}
                        href={item.href}
                        onClick={() => setOpen(false)}
                        className="block rounded-xl border border-amber-500/20 bg-[#18181B] p-2.5 text-xs text-zinc-200 hover:border-amber-400/50 transition"
                      >
                        <p className="line-clamp-2 leading-relaxed">{item.content}</p>
                        <span className="mt-1 block text-[10px] text-amber-400/80">
                          {formatRelativeTime(item.createdAt)}
                        </span>
                      </Link>
                    ))}
                  </div>
                )}

                {/* SEKSI 2: NOTIFIKASI KHUSUS AKUN (WATCHLIST & KOMUNITAS) */}
                <div className="p-3 space-y-2">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-violet-400">
                    <Sparkles className="h-3.5 w-3.5" /> Khusus Untukmu
                  </div>

                  {!data?.isLoggedIn ? (
                    <div className="rounded-xl border border-white/10 bg-[#18181B] p-3 text-center space-y-2">
                      <p className="text-xs text-zinc-400">
                        Login untuk menerima notifikasi episode baru dari Watchlist & balasan komentar.
                      </p>
                      <Link
                        href="/login"
                        onClick={() => setOpen(false)}
                        className="inline-block rounded-lg bg-violet-600 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-violet-500"
                      >
                        Masuk Akun
                      </Link>
                    </div>
                  ) : data.accountNotifications.length === 0 ? (
                    <p className="rounded-xl bg-[#18181B]/60 px-3 py-2.5 text-xs text-zinc-500">
                      Belum ada notifikasi pribadi. Simpan donghua ke Watchlist atau ikut berdiskusi di Komunitas!
                    </p>
                  ) : (
                    <div className="space-y-1.5">
                      {data.accountNotifications.map((notif) => (
                        <Link
                          key={notif.id}
                          href={notif.href}
                          onClick={() => setOpen(false)}
                          className={`flex items-start gap-2.5 rounded-xl p-2.5 transition ${
                            notif.isRead
                              ? "bg-[#18181B]/50 text-zinc-400 hover:bg-[#18181B]"
                              : "bg-violet-600/15 border border-violet-500/30 text-white hover:bg-violet-600/25"
                          }`}
                        >
                          <div className="mt-0.5 rounded-lg bg-violet-500/20 p-1.5 text-violet-300 shrink-0">
                            {notif.category === "WATCHLIST" ? (
                              <Bookmark className="h-3.5 w-3.5" />
                            ) : (
                              <MessageSquare className="h-3.5 w-3.5" />
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-bold truncate">{notif.title}</p>
                            <p className="text-[11px] text-zinc-400 line-clamp-1">
                              {notif.description}
                            </p>
                            <span className="text-[10px] text-zinc-500">
                              {formatRelativeTime(notif.createdAt)}
                            </span>
                          </div>
                        </Link>
                      ))}
                    </div>
                  )}
                </div>

                {/* SEKSI 3: RILIS EPISODE TERBARU (GLOBAL UPDATE) */}
                <div className="p-3 space-y-2">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-emerald-400">
                    <Tv className="h-3.5 w-3.5" /> Rilis Episode Terbaru
                  </div>

                  {data?.latestReleases && data.latestReleases.length > 0 ? (
                    <div className="space-y-1.5">
                      {data.latestReleases.map((rel) => (
                        <Link
                          key={rel.id}
                          href={rel.href}
                          onClick={() => setOpen(false)}
                          className="flex items-center gap-2.5 rounded-xl bg-[#18181B]/70 p-2 hover:bg-[#18181B] border border-transparent hover:border-white/10 transition"
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={
                              rel.posterUrl
                                ? `/api/image-proxy?url=${encodeURIComponent(rel.posterUrl)}`
                                : "/images/placeholder-poster.webp"
                            }
                            alt={rel.donghuaTitle}
                            className="h-11 w-8 rounded-md object-cover bg-zinc-800 shrink-0"
                          />
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-bold text-zinc-100 truncate">
                              {rel.donghuaTitle}
                            </p>
                            <p
                              className={`text-[11px] font-semibold ${
                                rel.isMovie ? "text-amber-400" : "text-violet-400"
                              }`}
                            >
                              {rel.isMovie ? "Full Movie" : `Episode ${rel.episodeNumber}`}
                            </p>
                          </div>
                          <span className="text-[10px] text-zinc-500 shrink-0">
                            {formatRelativeTime(rel.createdAt)}
                          </span>
                        </Link>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-zinc-500 py-2">
                      Belum ada rilis terbaru hari ini.
                    </p>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default NotificationBell;
