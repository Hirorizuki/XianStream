"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";

const BUILD_VERSION_KEY = "lyonstream_active_build_version";
const RELOAD_GUARD_KEY = "lyonstream_reloaded_for_version";
const CHECK_THROTTLE_MS = 30_000; // Cek maksimal setiap 30 detik saat tab aktif

function purgeStaleClientStorage(newVersion: string) {
  try {
    const keysToRemove: string[] = [];

    for (let i = 0; i < localStorage.length; i += 1) {
      const key = localStorage.key(i);
      if (!key) continue;

      // Pertahankan riwayat episode yang sudah ditonton user
      if (key.startsWith("xianstream_watched_")) continue;

      // Hapus cache sementara versi lama
      if (
        key.startsWith("lyonstream_cache_") ||
        key.startsWith("xianstream_cache_") ||
        key === "xianstream_build_version"
      ) {
        keysToRemove.push(key);
      }
    }

    for (const key of keysToRemove) {
      localStorage.removeItem(key);
    }

    localStorage.setItem(BUILD_VERSION_KEY, newVersion);
  } catch {
    // Abaikan jika localStorage diblokir mode private
  }

  try {
    const sessionKeysToRemove: string[] = [];
    for (let i = 0; i < sessionStorage.length; i += 1) {
      const key = sessionStorage.key(i);
      if (key && key !== RELOAD_GUARD_KEY) {
        sessionKeysToRemove.push(key);
      }
    }
    for (const key of sessionKeysToRemove) {
      sessionStorage.removeItem(key);
    }
  } catch {
    // Abaikan jika sessionStorage tidak tersedia
  }
}

async function purgeBrowserCacheStorage() {
  try {
    if (typeof window !== "undefined" && "caches" in window) {
      const cacheNames = await window.caches.keys();
      await Promise.all(
        cacheNames.map((cacheName) => window.caches.delete(cacheName))
      );
    }
  } catch {
    // Abaikan jika Cache Storage API tidak didukung
  }
}

export function CacheVersionGuard() {
  const router = useRouter();
  const lastCheckAtRef = useRef<number>(0);
  const isCheckingRef = useRef<boolean>(false);

  useEffect(() => {
    let cancelled = false;

    async function verifyAndRefreshCache(forceCheck = false) {
      const now = Date.now();
      if (isCheckingRef.current) return;
      if (!forceCheck && now - lastCheckAtRef.current < CHECK_THROTTLE_MS) {
        return;
      }

      isCheckingRef.current = true;
      lastCheckAtRef.current = now;

      try {
        const res = await fetch(`/api/system/version?t=${now}`, {
          method: "GET",
          cache: "no-store",
          headers: {
            "Cache-Control": "no-cache",
          },
        });

        if (!res.ok || cancelled) return;

        const data = (await res.json()) as { version?: string };
        const serverVersion = data?.version?.trim();
        if (!serverVersion || cancelled) return;

        let localVersion: string | null = null;
        try {
          localVersion = localStorage.getItem(BUILD_VERSION_KEY);
        } catch {
          localVersion = null;
        }

        // Kunjungan pertama kali: simpan versi aktif saat ini
        if (!localVersion) {
          try {
            localStorage.setItem(BUILD_VERSION_KEY, serverVersion);
          } catch {
            // Abaikan
          }
          return;
        }

        // Terdeteksi update file / deployment baru di server!
        if (localVersion !== serverVersion) {
          purgeStaleClientStorage(serverVersion);
          await purgeBrowserCacheStorage();

          if (cancelled) return;

          router.refresh();

          // Muat ulang aset JS & halaman baru maksimal 1x per versi agar tidak infinite loop
          let alreadyReloadedFor: string | null = null;
          try {
            alreadyReloadedFor = sessionStorage.getItem(RELOAD_GUARD_KEY);
          } catch {
            alreadyReloadedFor = null;
          }

          if (alreadyReloadedFor !== serverVersion) {
            try {
              sessionStorage.setItem(RELOAD_GUARD_KEY, serverVersion);
            } catch {
              // Abaikan
            }
            window.location.reload();
          }
        }
      } catch {
        // Abaikan jika jaringan offline sementara
      } finally {
        isCheckingRef.current = false;
      }
    }

    // Cek segera saat halaman pertama dibuka
    verifyAndRefreshCache(true);

    // Cek ulang secara otomatis setiap kali user kembali ke tab aplikasi
    function handleVisibilityChange() {
      if (document.visibilityState === "visible") {
        verifyAndRefreshCache(false);
      }
    }

    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [router]);

  return null;
}
