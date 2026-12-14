"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import {
  ShieldAlert,
  ArrowLeft,
  Lock,
  Unlock,
  Image as ImageIcon,
  Save,
  Users,
  AlertTriangle,
  CheckCircle,
  Ban,
  VolumeX,
} from "lucide-react";

export default function AdminDashboardPage() {
  const [isCommunityLocked, setIsCommunityLocked] = useState(false);
  const [allowImages, setAllowImages] = useState(true);
  const [animexinUrl, setAnimexinUrl] = useState("https://animexin.dev");
  const [donghiveUrl, setDonghiveUrl] = useState("https://donghive.vip");
  const [saving, setSaving] = useState(false);
  const [savedToast, setSavedToast] = useState(false);

  const [users, setUsers] = useState<
    {
      id: string;
      name: string | null;
      username: string | null;
      email: string;
      role: string;
      isChatMuted: boolean;
      isSuspended: boolean;
    }[]
  >([]);
  const [reports, setReports] = useState<
    {
      id: string;
      serverName: string;
      createdAt: string;
      episode: {
        episodeNumber: number;
        slug: string;
        donghua: { title: string; slug: string };
      };
    }[]
  >([]);

  useEffect(() => {
    fetch("/api/admin/overview")
      .then((r) => r.json())
      .then((json) => {
        if (json.success) {
          setIsCommunityLocked(json.settings.community_locked === "true");
          setAllowImages(json.settings.community_allow_images !== "false");
          if (json.settings.animexin_url) setAnimexinUrl(json.settings.animexin_url);
          if (json.settings.donghive_url) setDonghiveUrl(json.settings.donghive_url);
          setUsers(json.users);
          setReports(json.reports);
        }
      });
  }, []);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await fetch("/api/admin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "update_settings",
          settings: {
            community_locked: String(isCommunityLocked),
            community_allow_images: String(allowImages),
            animexin_url: animexinUrl.trim(),
            donghive_url: donghiveUrl.trim(),
          },
        }),
      });
      setSavedToast(true);
      setTimeout(() => setSavedToast(false), 2500);
    } finally {
      setSaving(false);
    }
  };

  const handleToggleUser = async (
    userId: string,
    field: "isChatMuted" | "isSuspended",
    nextVal: boolean
  ) => {
    await fetch("/api/admin", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "toggle_user_flag", userId, field, value: nextVal }),
    });
    setUsers((prev) =>
      prev.map((u) => (u.id === userId ? { ...u, [field]: nextVal } : u))
    );
  };

  const handleResolveReport = async (reportId: string) => {
    await fetch("/api/admin", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "resolve_report", reportId }),
    });
    setReports((prev) => prev.filter((r) => r.id !== reportId));
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-6 sm:px-6 space-y-6">
      {/* Header Admin */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-600/20 border border-violet-500/40 text-violet-400">
            <ShieldAlert className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-lg sm:text-xl font-extrabold text-white">
              Panel Kontrol Admin XianStream
            </h1>
            <p className="text-xs text-zinc-400">
              Kendali penuh komunitas, domain scraper, moderasi pengguna, & laporan server.
            </p>
          </div>
        </div>

        <Link
          href="/"
          className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-[#18181B] px-4 py-2 text-xs font-bold text-zinc-200 hover:border-violet-500"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Kembali ke Web
        </Link>
      </div>

      {/* Form Kontrol Komunitas & Domain Scraper */}
      <form
        onSubmit={handleSaveSettings}
        className="rounded-3xl border border-white/10 bg-[#18181B] p-6 space-y-5"
      >
        <h2 className="text-sm font-bold text-white">
          Kontrol Ruang Komunitas & Sumber Scraper
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <button
            type="button"
            onClick={() => setIsCommunityLocked((p) => !p)}
            className={`flex items-center justify-between rounded-2xl border p-4 text-left transition ${
              isCommunityLocked
                ? "border-rose-500/50 bg-rose-500/15 text-rose-200"
                : "border-emerald-500/30 bg-emerald-500/10 text-emerald-200"
            }`}
          >
            <div>
              <p className="text-xs font-extrabold">
                {isCommunityLocked ? "Komunitas DITUTUP" : "Komunitas DIBUKA"}
              </p>
              <p className="text-[11px] opacity-80 mt-0.5">
                Klik untuk mengunci/membuka akses chat seluruh member.
              </p>
            </div>
            {isCommunityLocked ? <Lock className="h-5 w-5" /> : <Unlock className="h-5 w-5" />}
          </button>

          <button
            type="button"
            onClick={() => setAllowImages((p) => !p)}
            className={`flex items-center justify-between rounded-2xl border p-4 text-left transition ${
              allowImages
                ? "border-violet-500/40 bg-violet-600/15 text-violet-200"
                : "border-white/10 bg-[#09090B] text-zinc-400"
            }`}
          >
            <div>
              <p className="text-xs font-extrabold">
                {allowImages ? "Kirim Gambar Member: AKTIF" : "Kirim Gambar Member: NONAKTIF"}
              </p>
              <p className="text-[11px] opacity-80 mt-0.5">
                Admin tetap bisa kirim gambar kapan saja.
              </p>
            </div>
            <ImageIcon className="h-5 w-5" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-zinc-300">
              Domain Utama AnimeXin
            </label>
            <input
              type="url"
              value={animexinUrl}
              onChange={(e) => setAnimexinUrl(e.target.value)}
              className="w-full rounded-xl border border-white/10 bg-[#09090B] px-3.5 py-2.5 text-xs text-white focus:border-violet-500 focus:outline-none"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-zinc-300">
              Domain Cadangan Donghive
            </label>
            <input
              type="url"
              value={donghiveUrl}
              onChange={(e) => setDonghiveUrl(e.target.value)}
              className="w-full rounded-xl border border-white/10 bg-[#09090B] px-3.5 py-2.5 text-xs text-white focus:border-violet-500 focus:outline-none"
            />
          </div>
        </div>

        <div className="flex items-center justify-end gap-3">
          {savedToast && (
            <span className="text-xs font-semibold text-emerald-400">
              Pengaturan tersimpan!
            </span>
          )}
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-xl bg-violet-600 px-5 py-2.5 text-xs font-bold text-white hover:bg-violet-500"
          >
            <Save className="h-4 w-4" /> Simpan Pengaturan
          </button>
        </div>
      </form>

      {/* Laporan Server Rusak */}
      <div className="rounded-3xl border border-white/10 bg-[#18181B] p-6 space-y-4">
        <h2 className="text-sm font-bold text-white flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 text-amber-400" />
          Laporan Server Rusak ({reports.length})
        </h2>

        {reports.length > 0 ? (
          <div className="space-y-2.5">
            {reports.map((rep) => (
              <div
                key={rep.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#09090B] p-3 text-xs"
              >
                <div>
                  <Link
                    href={`/watch/${rep.episode.donghua.slug}/${rep.episode.slug}`}
                    className="font-bold text-violet-300 hover:underline"
                  >
                    {rep.episode.donghua.title} — Ep {rep.episode.episodeNumber}
                  </Link>
                  <p className="text-zinc-400 mt-0.5">
                    Server bermasalah: <span className="text-rose-300">{rep.serverName}</span>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleResolveReport(rep.id)}
                  className="inline-flex items-center gap-1 rounded-lg bg-emerald-600/20 border border-emerald-500/40 px-3 py-1.5 font-bold text-emerald-300 hover:bg-emerald-600/30"
                >
                  <CheckCircle className="h-3.5 w-3.5" /> Selesai
                </button>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-xs text-zinc-500">Tidak ada laporan link rusak saat ini.</p>
        )}
      </div>

      {/* Daftar Anggota & Moderasi */}
      <div className="rounded-3xl border border-white/10 bg-[#18181B] p-6 space-y-4">
        <h2 className="text-sm font-bold text-white flex items-center gap-2">
          <Users className="h-4 w-4 text-violet-400" />
          Moderasi Anggota Terdaftar ({users.length})
        </h2>

        <div className="space-y-2.5 max-h-96 overflow-y-auto pr-1">
          {users.map((u) => (
            <div
              key={u.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#09090B] p-3 text-xs"
            >
              <div>
                <span className="font-bold text-white">
                  {u.name || u.username}{" "}
                  <span className="text-violet-400">({u.role})</span>
                </span>
                <p className="text-[11px] text-zinc-500">{u.email}</p>
              </div>

              {u.role !== "ADMIN" && (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      handleToggleUser(u.id, "isChatMuted", !u.isChatMuted)
                    }
                    className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 font-semibold border ${
                      u.isChatMuted
                        ? "bg-amber-500/20 border-amber-500/40 text-amber-300"
                        : "bg-white/5 border-white/10 text-zinc-400"
                    }`}
                  >
                    <VolumeX className="h-3.5 w-3.5" />
                    {u.isChatMuted ? "Unmute" : "Mute Chat"}
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      handleToggleUser(u.id, "isSuspended", !u.isSuspended)
                    }
                    className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 font-semibold border ${
                      u.isSuspended
                        ? "bg-rose-600/25 border-rose-500/50 text-rose-300"
                        : "bg-white/5 border-white/10 text-zinc-400"
                    }`}
                  >
                    <Ban className="h-3.5 w-3.5" />
                    {u.isSuspended ? "Aktifkan" : "Suspend"}
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}