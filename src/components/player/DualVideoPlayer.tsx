"use client";

import React, { useState, useEffect, useRef, useMemo } from "react";
import Hls from "hls.js";
import {
  Server,
  Download,
  AlertTriangle,
  CheckCircle,
  ExternalLink,
  Loader2,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";
import { ScrapedDownloadGroup, ScrapedStreamSource } from "@/scrapers/types";

interface DualVideoPlayerProps {
  donghuaSlug: string;
  episodeId: string;
  episodeSlug: string;
  streams: ScrapedStreamSource[];
  downloads: ScrapedDownloadGroup[];
}

// Prioritaskan server Sub Indo dan yang paling minim iklan pop-up (Ok.ru, Dailymotion, JW)
function sortCleanestServers(list: ScrapedStreamSource[]): ScrapedStreamSource[] {
  const getScore = (label: string) => {
    const isIndo = /indo/i.test(label) ? 0 : 10;
    if (/ok\.ru|okru/i.test(label)) return isIndo + 1;
    if (/dailymotion|jw|main/i.test(label)) return isIndo + 2;
    if (/streamhide|mp4upload|gdrive/i.test(label)) return isIndo + 3;
    if (/dood|streamsb/i.test(label)) return isIndo + 5;
    return isIndo + 4;
  };
  return [...list].sort((a, b) => getScore(a.label) - getScore(b.label));
}

export function DualVideoPlayer({
  donghuaSlug,
  episodeId,
  episodeSlug,
  streams,
  downloads,
}: DualVideoPlayerProps) {
  const orderedStreams = useMemo(() => sortCleanestServers(streams), [streams]);

  const [activeIndex, setActiveIndex] = useState(0);
  const [isLoadingFrame, setIsLoadingFrame] = useState(true);
  const [blockAdsPopup, setBlockAdsPopup] = useState(true);
  const [reported, setReported] = useState(false);
  const [reporting, setReporting] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const activeStream = orderedStreams[activeIndex] || null;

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

  // Inisialisasi HLS.js jika server aktif berformat .m3u8
  useEffect(() => {
    setIsLoadingFrame(true);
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
    } else if (video.canPlayType("application/vnd.apple.mpegurl")) {
      video.src = activeStream.url;
      setIsLoadingFrame(false);
    }

    return () => {
      if (hls) hls.destroy();
    };
  }, [activeStream]);

  const handleNextServer = () => {
    if (orderedStreams.length <= 1) return;
    setActiveIndex((prev) => (prev + 1) % orderedStreams.length);
    setReported(false);
  };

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
      {/* Container Layar Video 16:9 */}
      <div className="relative aspect-video w-full overflow-hidden rounded-2xl border border-white/10 bg-black shadow-2xl">
        {activeStream ? (
          activeStream.isHls ? (
            <video
              ref={videoRef}
              controls
              playsInline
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
                key={`${activeStream.url}-${activeIndex}-${blockAdsPopup}`}
                src={activeStream.url}
                title={activeStream.label}
                allowFullScreen
                allow="autoplay; fullscreen; picture-in-picture"
                referrerPolicy="no-referrer"
                // Sandbox tanpa allow-popups memblokir redirect paksa ke Shopee / tab iklan baru
                sandbox={
                  blockAdsPopup
                    ? "allow-scripts allow-same-origin allow-forms allow-presentation"
                    : undefined
                }
                onLoad={() => setIsLoadingFrame(false)}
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

          <div className="flex flex-wrap items-center gap-2">
            {!activeStream?.isHls && (
              <button
                type="button"
                onClick={() => setBlockAdsPopup((prev) => !prev)}
                title="Matikan hanya jika player menolak memutar video"
                className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[11px] font-semibold border transition ${
                  blockAdsPopup
                    ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/30"
                    : "bg-zinc-800 text-zinc-400 border-white/10"
                }`}
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                {blockAdsPopup ? "Blokir Pop-up: ON" : "Blokir Pop-up: OFF"}
              </button>
            )}

            {orderedStreams.length > 1 && (
              <button
                type="button"
                onClick={handleNextServer}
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

        {orderedStreams.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {orderedStreams.map((stream, idx) => (
              <button
                key={`${stream.label}-${idx}`}
                type="button"
                onClick={() => {
                  setActiveIndex(idx);
                  setReported(false);
                }}
                className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                  activeIndex === idx
                    ? "bg-violet-600 text-white shadow-[0_0_12px_rgba(124,58,237,0.5)]"
                    : "bg-[#09090B] text-zinc-300 border border-white/10 hover:border-violet-500/40"
                }`}
              >
                {stream.label}
              </button>
            ))}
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
