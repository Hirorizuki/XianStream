"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { useSession, signOut } from "next-auth/react";
import {
  Camera,
  Save,
  LogOut,
  ShieldAlert,
  Lock,
  Check,
  Loader2,
  Sparkles,
} from "lucide-react";
import { UserAvatar } from "@/components/profile/UserAvatar";
import { UserBadge } from "@/components/profile/UserBadge";
import { AVATAR_BORDERS, ALL_BORDER_IDS } from "@/lib/borders";
import { cropAvatarSquare } from "@/lib/image-compress";

export default function ProfilePage() {
  const { data: session, update } = useSession();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [previewAvatar, setPreviewAvatar] = useState<string | null>(null);
  const [selectedBorder, setSelectedBorder] = useState("qi-condensation");
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; msg: string } | null>(null);

  useEffect(() => {
    if (session?.user) {
      setName(session.user.name || "");
      setUsername(session.user.username || "");
      setPreviewAvatar(session.user.image || null);
      setSelectedBorder(session.user.activeBorder || "qi-condensation");
    }
  }, [session]);

  if (!session?.user) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-violet-500" />
      </div>
    );
  }

  const isAdmin = session.user.role === "ADMIN";
  const unlockedBorders = isAdmin
    ? ALL_BORDER_IDS
    : session.user.ownedBorders || ["qi-condensation"];

  // Pilih foto dari galeri HP -> otomatis center-crop persegi 1:1 bulat sempurna
  const handlePickGallery = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const squareWebp = await cropAvatarSquare(file, 256);
      setPreviewAvatar(squareWebp);
      setFeedback(null);
    } catch (err) {
      setFeedback({
        type: "err",
        msg: err instanceof Error ? err.message : "Gagal memproses foto galeri.",
      });
    } finally {
      e.target.value = "";
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);

    try {
      const res = await fetch("/api/user/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          username,
          image: previewAvatar || undefined,
          activeBorder: selectedBorder,
        }),
      });
      const json = await res.json();

      if (!json.success) {
        setFeedback({ type: "err", msg: json.error || "Gagal menyimpan profil." });
        return;
      }

      // Perbarui token sesi JWT agar foto bulat, nama, dan border langsung berubah di seluruh UI
      await update({
        name: json.user.name,
        username: json.user.username,
        image: json.user.image,
        activeBorder: json.user.activeBorder,
      });

      setFeedback({ type: "ok", msg: "Profil & Border berhasil diperbarui!" });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl px-4 py-6 sm:px-6 space-y-6">
      {/* Kartu Header Profil */}
      <div className="rounded-3xl border border-white/10 bg-[#18181B] p-6 flex flex-col sm:flex-row items-center gap-5">
        <div className="relative">
          <UserAvatar
            src={previewAvatar}
            name={name}
            borderId={selectedBorder}
            size="xl"
          />
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handlePickGallery}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            title="Ganti Foto dari Galeri"
            className="absolute bottom-0 right-0 flex h-8 w-8 items-center justify-center rounded-full bg-violet-600 text-white border-2 border-[#18181B] shadow-lg hover:bg-violet-500 transition"
          >
            <Camera className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 text-center sm:text-left space-y-1.5">
          <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
            <h1 className="text-xl font-extrabold text-white">
              {name || "Kultivator"}
            </h1>
            <UserBadge role={session.user.role} />
          </div>
          <p className="text-xs text-zinc-400">
            @{username || "user"} • {session.user.email}
          </p>
          <p className="text-[11px] text-violet-300">
            Klik ikon kamera untuk mengganti foto profil dari galeri (otomatis bulat 1:1).
          </p>
        </div>

        {/* Shortcut Cepat ke Admin Panel (Khusus Email Kamu) */}
        {isAdmin && (
          <Link
            href="/admin"
            className="inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-violet-600 to-indigo-600 px-4 py-2.5 text-xs font-bold text-white shadow-[0_0_20px_rgba(124,58,237,0.45)] hover:opacity-95 transition"
          >
            <ShieldAlert className="h-4 w-4" />
            Masuk Panel Admin
          </Link>
        )}
      </div>

      {/* Form Edit Nama, Username, & Koleksi Border Kultivasi */}
      <form
        onSubmit={handleSaveProfile}
        className="rounded-3xl border border-white/10 bg-[#18181B] p-6 space-y-6"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-zinc-300">
              Nama Tampilan
            </label>
            <input
              type="text"
              required
              minLength={2}
              maxLength={32}
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-xl border border-white/10 bg-[#09090B] px-3.5 py-2.5 text-sm text-white focus:border-violet-500 focus:outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-bold text-zinc-300">
              Username
            </label>
            <input
              type="text"
              required
              minLength={3}
              maxLength={20}
              value={username}
              onChange={(e) =>
                setUsername(e.target.value.replace(/[^a-zA-Z0-9_]/g, ""))
              }
              className="w-full rounded-xl border border-white/10 bg-[#09090B] px-3.5 py-2.5 text-sm text-white focus:border-violet-500 focus:outline-none"
            />
          </div>
        </div>

        {/* Pilihan Border Avatar Kultivasi */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-white flex items-center gap-1.5">
              <Sparkles className="h-4 w-4 text-violet-400" />
              Koleksi Border Avatar
            </h2>
            <span className="text-[11px] text-zinc-400">
              {isAdmin ? "Semua Terbuka (Admin)" : `${unlockedBorders.length} Terbuka`}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {AVATAR_BORDERS.map((border) => {
              const isUnlocked = unlockedBorders.includes(border.id);
              const isSelected = selectedBorder === border.id;

              return (
                <button
                  key={border.id}
                  type="button"
                  disabled={!isUnlocked}
                  onClick={() => setSelectedBorder(border.id)}
                  className={`flex items-center gap-3.5 rounded-2xl border p-3.5 text-left transition ${
                    isSelected
                      ? "border-violet-500 bg-violet-600/15"
                      : isUnlocked
                      ? "border-white/10 bg-[#09090B] hover:border-white/25"
                      : "border-white/5 bg-zinc-900/40 opacity-55 cursor-not-allowed"
                  }`}
                >
                  <UserAvatar
                    src={previewAvatar}
                    name={name}
                    borderId={border.id}
                    size="md"
                  />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="truncate text-xs font-bold text-white">
                        {border.name}
                      </span>
                      {border.tier === "ADMIN_EXCLUSIVE" && (
                        <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[9px] font-extrabold text-amber-300">
                          ADMIN
                        </span>
                      )}
                    </div>
                    <p className="line-clamp-1 text-[11px] text-zinc-400 mt-0.5">
                      {border.description}
                    </p>
                  </div>

                  <div className="shrink-0">
                    {isSelected ? (
                      <Check className="h-4 w-4 text-violet-400" />
                    ) : !isUnlocked ? (
                      <Lock className="h-4 w-4 text-zinc-500" />
                    ) : null}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {feedback && (
          <div
            className={`rounded-xl border p-3 text-xs font-medium ${
              feedback.type === "ok"
                ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                : "border-rose-500/30 bg-rose-500/10 text-rose-300"
            }`}
          >
            {feedback.msg}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          <button
            type="button"
            onClick={() => signOut({ callbackUrl: "/" })}
            className="inline-flex items-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-xs font-bold text-rose-300 hover:bg-rose-500/20 transition"
          >
            <LogOut className="h-4 w-4" /> Keluar Akun
          </button>

          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-xl bg-violet-600 px-6 py-2.5 text-xs font-bold text-white shadow-[0_0_18px_rgba(124,58,237,0.45)] hover:bg-violet-500 disabled:opacity-50 transition"
          >
            {saving ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Save className="h-4 w-4" />
            )}
            Simpan Perubahan
          </button>
        </div>
      </form>
    </div>
  );
}