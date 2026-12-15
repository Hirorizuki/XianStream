"use client";

import React, { useState, useEffect, useRef, useCallback } from "react";
import Hls from "hls.js";
import {
  Server,
  Download,
  AlertTriangle,
  CheckCircle,
  ExternalLink,
  Loader2,
  RefreshCw,
} from "lucide-react";
import { ScrapedDownloadGroup, ScrapedStreamSource } from "@/scrapers/types";

interface DualVideoPlayerProps {
  donghuaSlug: string;
  episodeId: string;
  episodeSlug: string;
  streams: ScrapedStreamSource[];
  downloads: ScrapedDownloadGroup[];
}

// Domain host yang sudah tutup/mati permanen agar langsung dilewati
const DEAD_HOST_PATTERNS = /streamsb|sbembed|sbplay|sbfull|fembed|femax20|vanfem/i;

function isKnownDeadStream(stream?: ScrapedStreamSource): boolean {
  if (!stream?.url) return true;
  return DEAD_HOST_PATTERNS.test(stream.url) || DEAD_HOST_PATTERNS.test(stream.label);
}

export function DualVideoPlayer({
  donghuaSlug,
  episodeId,
  episodeSlug,
  streams,
  downloads,
}: DualVideoPlayerProps) {
  // Cari index server pertama yang valid (tidak termasuk domain mati permanen)
  const initialIndex = Math.max(
    0,
    streams.findIndex((s) => !isKnownDeadStream(s))
  );

  const [activeIndex, setActiveIndex] = useState(initialIndex);
  const [isLoadingFrame, setIsLoadingFrame] = useState(true);
  const [failedIndices, setFailedIndices] = useState<number[]>(() =>
    streams
      .map((s, idx) => (isKnownDeadStream(s) ? idx : -1))
      .filter((idx) => idx !== -1)
  );
  const [fallbackNotice, setFallbackNotice] = useState<string | null>(null);
  const [reported, setReported] = useState(false);
  const [reporting, setReporting] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const activeStream = streams[activeIndex] || null;

  // Fungsi pindah ke server sehat berikutnya
  const switchToNextHealthyServer = useCallback(
    (failedIdx: number, reason: string) => {
      setFailedIndices((prev) => (prev.includes(failedIdx) ? prev : [...prev, failedIdx]));

      if (streams.length <= 1) {
        setIsLoadingFrame(false);
        return;
      }

      const failedSet = new Set([...failedIndices, failedIdx]);

      // Cari server berikutnya mulai dari setelah failedIdx, lalu putar dari 0 jika perlu
      let nextIdx = -1;
      for (let offset = 1; offset < streams.length; offset++) {
        const candidate = (failedIdx + offset) % streams.length;
        if (!failedSet.has(candidate) && !isKnownDeadStream(streams[candidate])) {
          nextIdx = candidate;
          break;
        }
      }

      if (nextIdx !== -1 && nextIdx !== failedIdx) {
        const fromLabel = streams[failedIdx]?.label || "Server sebelumnya";
        const toLabel = streams[nextIdx]?.label || "Server berikutnya";
        setFallbackNotice(`${fromLabel} ${reason}, otomatis beralih ke ${toLabel}...`);
        setActiveIndex(nextIdx);
        setReported(false);
      } else {
        setIsLoadingFrame(false);
        setFallbackNotice("Semua server telah dicoba. Silakan pilih manual atau gunakan link download.");
      }
    },
    [failedIndices, streams]
  );

  // Tandai episode sebagai "Sudah Ditonton" di localStorage
  useEffect(() => {
    try {
      const key = `xianstream_watched_${donghuaSlug}`;
      const existing: string[] = JSON.parse(localStorage.getItem(key) || "[]");
      if (!existing.includes(episodeSlug)) {
        localStorage.setItem(key, JSON.stringify([...existing, episodeSlug]));
      }
    } catch {
      // Abaikan error storage
    }
  }, [donghuaSlug, episodeSlug]);

  // Timeout 8 detik untuk iframe: jika tidak kunjung onLoad, otomatis pindah server
  useEffect(() => {
    setIsLoadingFrame(true);
    if (!activeStream || activeStream.isHls) return;

    const timer = setTimeout(() => {
      switchToNextHealthyServer(activeIndex, "lambat/tidak merespons");
    }, 8000);

    return () => clearTimeout(timer);
  }, [activeIndex, activeStream, switchToNextHealthyServer]);

  // Inisialisasi HLS.js jika server aktif berformat .m3u8 + deteksi error fatal
  useEffect(() => {
    if (!activeStream?.isHls || !videoRef.current) return;

    const video = videoRef.current;
    let hls: Hls | null = null;

    if (Hls.isSupported()) {
      hls = new Hls();
      hls.loadSource(activeStream.url);
      hls.attachMedia(video);
      hls.on(Hls.Events.MANIFEST_PARSED, () => {
        setIsLoadingFrame(false);
      });
      hls.on(Hls.Events.ERROR, (_, data) => {
        if (data.fatal) {
          switchToNextHealthyServer(activeIndex, "gagal diputar");
        }
      });
    } else if (video.canPlayType("application/vnd.apple.mpegurl")) {
      video.src = activeStream.url;
      setIsLoadingFrame(false);
    }

    return () => {
      if (hls) hls.destroy();
    };
  }, [activeIndex, activeStream, switchToNextHealthyServer]);

  const handleReportBroken = async () => {
    if (reported || reporting || !activeStream) return;
    setReporting(true);
    try {
      await fetch("/api/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          episodeId,
          serverName: activeStream.label,
        }),
      });
      setReported(true);
    } finally {
      setReporting(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Banner Notifikasi Auto-Fallback */}
      {fallbackNotice && (
        <div className="flex items-center justify-between gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-200">
          <span>{fallbackNotice}</span>
          <button
            type="button"
            onClick={() => setFallbackNotice(null)}
            className="text-[11px] font-bold text-amber-400 hover:underline shrink-0"
          >
            Tutup
          </button>
        </div>
      )}

      {/* Container Layar Video 16:9 */}
      <div className="relative aspect-video w-full overflow-hidden rounded-2xl border border-white/10 bg-black shadow-2xl">
        {activeStream ? (
          activeStream.isHls ? (
            <video
              ref={videoRef}
              controls
              playsInline
              onError={() => switchToNextHealthyServer(activeIndex, "gagal diputar")}
              className="h-full w-full bg-black"
            />
          ) : (
            <>
              {isLoadingFrame && (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-[#09090B] text-zinc-400 pointer-events-none">
                  <Loader2 className="h-7 w-7 animate-spin text-violet-500" />
                  <span className="text-xs">Memuat server {activeStream.label}...</span>
                </div>
              )}
              <iframe
                key={`${activeStream.url}-${activeIndex}`}
                src={activeStream.url}
                title={activeStream.label}
                allowFullScreen
                allow="autoplay; fullscreen; picture-in-picture"
                referrerPolicy="no-referrer"
                onLoad={() => setIsLoadingFrame(false)}
                onError={() => switchToNextHealthyServer(activeIndex, "gagal dimuat")}
                className="h-full w-full border-0"
              />
            </>
          )
        ) : (
          <div className="flex h-full w-full items-center justify-center p-6 text-center text-sm text-zinc-400">
            Stream video belum tersedia untuk episode ini. Silakan cek link download di bawah.
          </div>
        )}
      </div>

      {/* Bar Pemilihan Server Mirror & Lapor Rusak */}
      <div className="rounded-2xl border border-white/[0.08] bg-[#18181B] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-bold text-zinc-200">
            <Server className="h-4 w-4 text-violet-400" />
            Pilih Server Streaming
          </div>

          <div className="flex items-center gap-2">
            {streams.length > 1 && (
              <button
                type="button"
                onClick={() => switchToNextHealthyServer(activeIndex, "dilewati manual")}
                className="inline-flex items-center gap-1.5 rounded-lg bg-violet-500/15 text-violet-300 border border-violet-500/30 hover:bg-violet-500/25 px-2.5 py-1 text-[11px] font-semibold transition"
              >
                <RefreshCw className="h-3 w-3" /> Server Berikutnya
              </button>
            )}

            <button
              type="button"
              onClick={handleReportBroken}
              disabled={reported || reporting}
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                reported
                  ? "bg-emerald-500/15 text-emerald-400 border border-emerald-500/30"
                  : "bg-rose-500/10 text-rose-300 border border-rose-500/20 hover:bg-rose-500/20"
              }`}
            >
              {reported ? (
                <>
                  <CheckCircle className="h-3.5 w-3.5" /> Laporan Terkirim ke Admin
                </>
              ) : (
                <>
                  <AlertTriangle className="h-3.5 w-3.5" /> Lapor Server Rusak
                </>
              )}
            </button>
          </div>
        </div>

        {streams.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {streams.map((stream, idx) => {
              const isFailed = failedIndices.includes(idx);
              const isActive = activeIndex === idx;

              return (
                <button
                  key={`${stream.label}-${idx}`}
                  type="button"
                  onClick={() => {
                    setActiveIndex(idx);
                    setFallbackNotice(null);
                    setReported(false);
                  }}
                  className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                    isActive
                      ? "bg-violet-600 text-white shadow-[0_0_12px_rgba(124,58,237,0.5)]"
                      : isFailed
                      ? "bg-[#09090B]/60 text-zinc-500 border border-rose-500/20 line-through hover:text-zinc-300"
                      : "bg-[#09090B] text-zinc-300 border border-white/10 hover:border-violet-500/40"
                  }`}
                >
                  {stream.label}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Panel Direct Download Links */}
      {downloads.length > 0 && (
        <div className="rounded-2xl border border-white/[0.08] bg-[#18181B] p-4 space-y-3">
          <div className="flex items-center gap-2 text-xs font-bold text-zinc-200">
            <Download className="h-4 w-4 text-violet-400" />
            Download Episode
          </div>

          <div className="space-y-2.5">
            {downloads.map((group, idx) => (
              <div
                key={idx}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-xl bg-[#09090B] border border-white/[0.06] p-3"
              >
                <span className="text-xs font-bold text-violet-300">
                  {group.quality || "Download"}
                </span>
                <div className="flex flex-wrap gap-2">
                  {group.links.map((link, lIdx) => (
                    <a
                      key={lIdx}
                      href={link.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded-lg bg-white/5 border border-white/10 px-3 py-1 text-xs font-medium text-zinc-200 hover:border-violet-500 hover:text-violet-300 transition"
                    >
                      {link.host}
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
