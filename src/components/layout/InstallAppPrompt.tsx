"use client";

import React, { useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Download, Flame, Share, X } from "lucide-react";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

const DISMISS_KEY = "xianstream_install_dismissed_until";
// Refresh otomatis jika tab ditinggal lebih dari 3 menit (180.000 ms)
const STALE_THRESHOLD_MS = 3 * 60 * 1000;

export function InstallAppPrompt() {
  const router = useRouter();
  const pathname = usePathname();
  const hiddenAtRef = useRef<number | null>(null);

  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [showBanner, setShowBanner] = useState(false);
  const [isIos, setIsIos] = useState(false);

  // ==========================================================
  // 1. AUTO-REFRESH PINTAR SAAT KEMBALI DARI TAB / RECENT APPS
  // ==========================================================
  useEffect(() => {
    // Jangan auto-reload saat sedang menonton video agar playback tidak terpotong
    const isWatchPage = pathname?.startsWith("/watch/");

    // A. Jika browser memulihkan halaman lama dari bfcache (back/forward cache)
    const handlePageShow = (e: PageTransitionEvent) => {
      if (e.persisted && !isWatchPage) {
        window.location.reload();
      }
    };

    // B. Jika user pindah tab / buka aplikasi lain di HP lalu kembali lagi
    const handleVisibilityChange = () => {
      if (document.visibilityState === "hidden") {
        hiddenAtRef.current = Date.now();
      } else if (document.visibilityState === "visible") {
        const leftDuration = hiddenAtRef.current
          ? Date.now() - hiddenAtRef.current
          : 0;
        hiddenAtRef.current = null;

        if (!isWatchPage && leftDuration >= STALE_THRESHOLD_MS) {
          // Segarkan data server Next.js (session login, notif, episode baru) secara halus
          router.refresh();
        }
      }
    };

    window.addEventListener("pageshow", handlePageShow);
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      window.removeEventListener("pageshow", handlePageShow);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [pathname, router]);

  // ==========================================================
  // 2. LOGIKA PWA INSTALL PROMPT & SERVICE WORKER
  // ==========================================================
  useEffect(() => {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }

    const isStandalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      // @ts-expect-error Safari iOS property
      window.navigator.standalone === true;
    if (isStandalone) return;

    const dismissedUntil = Number(localStorage.getItem(DISMISS_KEY) || "0");
    if (Date.now() < dismissedUntil) return;

    const ua = window.navigator.userAgent.toLowerCase();
    const iosDevice = /iphone|ipad|ipod/.test(ua);
    if (iosDevice) {
      setIsIos(true);
      setShowBanner(true);
      return;
    }

    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
      setShowBanner(true);
    };

    const handleAppInstalled = () => {
      setShowBanner(false);
      setDeferredPrompt(null);
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstall);
    window.addEventListener("appinstalled", handleAppInstalled);

    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstall);
      window.removeEventListener("appinstalled", handleAppInstalled);
    };
  }, []);

  const handleInstallClick = async () => {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    const choice = await deferredPrompt.userChoice;
    if (choice.outcome === "accepted") {
      setShowBanner(false);
    }
    setDeferredPrompt(null);
  };

  const handleDismiss = () => {
    setShowBanner(false);
    localStorage.setItem(
      DISMISS_KEY,
      String(Date.now() + 1000 * 60 * 60 * 24 * 7)
    );
  };

  if (!showBanner) return null;

  return (
    <div className="fixed bottom-20 left-3 right-3 z-40 mx-auto max-w-md md:bottom-5 md:left-auto md:right-5">
      <div className="flex items-center gap-3 rounded-2xl border border-violet-500/30 bg-[#121216]/95 p-3.5 shadow-[0_10px_35px_rgba(0,0,0,0.75)] backdrop-blur-md">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-violet-600 to-purple-600 text-white shadow-[0_0_15px_rgba(124,58,237,0.5)]">
          <Flame className="h-6 w-6" />
        </div>

        <div className="min-w-0 flex-1">
          <p className="text-xs font-extrabold text-white">
            Install Aplikasi XianStream
          </p>
          {isIos ? (
            <p className="mt-0.5 text-[11px] leading-snug text-zinc-400">
              Tap <Share className="inline h-3 w-3 text-violet-400" /> lalu pilih{" "}
              <span className="font-semibold text-zinc-200">
                Add to Home Screen
              </span>
            </p>
          ) : (
            <p className="mt-0.5 text-[11px] text-zinc-400">
              Akses cepat layar penuh & update otomatis.
            </p>
          )}
        </div>

        {!isIos && deferredPrompt && (
          <button
            type="button"
            onClick={handleInstallClick}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-violet-600 px-3.5 py-2 text-xs font-bold text-white shadow-[0_0_12px_rgba(124,58,237,0.45)] transition hover:bg-violet-500"
          >
            <Download className="h-3.5 w-3.5" /> Install
          </button>
        )}

        <button
          type="button"
          onClick={handleDismiss}
          aria-label="Tutup banner install"
          className="shrink-0 rounded-lg p-1.5 text-zinc-400 transition hover:bg-white/10 hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}

export default InstallAppPrompt;
