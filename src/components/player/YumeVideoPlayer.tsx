"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Hls from "hls.js";
import {
  Play,
  Pause,
  RotateCcw,
  RotateCw,
  Maximize,
  Lock,
  Unlock,
  SkipForward,
  Settings2,
} from "lucide-react";
import { formatTime } from "@/lib/utils";

export interface VideoSourceItem {
  id: string;
  serverName: string;
  quality: string;
  type: "HLS" | "MP4" | "EMBED";
  url: string;
  subtitles?: Array<{ lang: string; label: string; url: string }>;
}

interface YumeVideoPlayerProps {
  animeId: string;
  animeSlug: string;
  episodeId: string;
  sources: VideoSourceItem[];
  initialProgressSec?: number;
  nextEpisodeNumber?: number | null;
  isLoggedIn: boolean;
}

export function YumeVideoPlayer({
  animeId,
  animeSlug,
  episodeId,
  sources,
  initialProgressSec = 0,
  nextEpisodeNumber,
  isLoggedIn,
}: YumeVideoPlayerProps) {
  const router = useRouter();
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const [selectedSourceId, setSelectedSourceId] = useState<string>(sources[0]?.id ?? "");
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(initialProgressSec);
  const [duration, setDuration] = useState(0);
  const [playbackSpeed, setPlaybackSpeed] = useState(1);
  const [selectedSubtitle, setSelectedSubtitle] = useState("Indonesia");
  const [autoNext, setAutoNext] = useState(true);
  const [isLocked, setIsLocked] = useState(false);
  const [theaterMode, setTheaterMode] = useState(false);

  const activeSource = sources.find((s) => s.id === selectedSourceId) ?? sources[0];

  // Attach HLS or native MP4 source
  useEffect(() => {
    const video = videoRef.current;
    if (!video || !activeSource || activeSource.type === "EMBED") return;

    let hls: Hls | null = null;

    if (activeSource.type === "HLS" && Hls.isSupported()) {
      hls = new Hls({ startPosition: initialProgressSec > 5 ? initialProgressSec : -1 });
      hls.loadSource(activeSource.url);
      hls.attachMedia(video);
    } else {
      video.src = activeSource.url;
      if (initialProgressSec > 5) {
        video.currentTime = initialProgressSec;
      }
    }

    return () => {
      if (hls) hls.destroy();
    };
  }, [activeSource, initialProgressSec]);

  // Sinkronisasi progres tontonan setiap 10 detik
  useEffect(() => {
    if (!isLoggedIn || !isPlaying) return;

    const interval = setInterval(() => {
      const video = videoRef.current;
      if (!video) return;

      fetch("/api/watch/progress", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          animeId,
          episodeId,
          progressSec: Math.floor(video.currentTime),
          durationSec: Math.floor(video.duration || 0),
        }),
      }).catch(() => {});
    }, 10_000);

    return () => clearInterval(interval);
  }, [animeId, episodeId, isLoggedIn, isPlaying]);

  const togglePlay = () => {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) {
      video.play();
      setIsPlaying(true);
    } else {
      video.pause();
      setIsPlaying(false);
    }
  };

  const skipSeconds = (delta: number) => {
    const video = videoRef.current;
    if (!video) return;
    video.currentTime = Math.max(0, Math.min(video.duration || 0, video.currentTime + delta));
    setCurrentTime(video.currentTime);
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const video = videoRef.current;
    const val = Number(e.target.value);
    if (!video) return;
    video.currentTime = val;
    setCurrentTime(val);
  };

  const handleSpeedChange = (speed: number) => {
    setPlaybackSpeed(speed);
    if (videoRef.current) {
      videoRef.current.playbackRate = speed;
    }
  };

  const toggleFullscreen = () => {
    const el = containerRef.current;
    if (!el) return;
    if (!document.fullscreenElement) {
      el.requestFullscreen().catch(() => {});
    } else {
      document.exitFullscreen().catch(() => {});
    }
  };

  const handleVideoEnded = () => {
    setIsPlaying(false);
    if (autoNext && nextEpisodeNumber) {
      router.push(`/watch/${animeSlug}/${nextEpisodeNumber}`);
    }
  };

  if (!activeSource) {
    return (
      <div className="flex aspect-video w-full items-center justify-center rounded-2xl border border-[#232334] bg-[#12121B] text-sm text-[#9292A5]">
        Sumber video belum tersedia untuk episode ini.
      </div>
    );
  }

  return (
    <div className={theaterMode ? "mx-auto max-w-full" : "mx-auto max-w-5xl"}>
      {/* Video Container */}
      <div
        ref={containerRef}
        className="group relative aspect-video w-full overflow-hidden rounded-2xl border border-[#232334] bg-black shadow-2xl"
      >
        {activeSource.type === "EMBED" ? (
          <iframe
            src={activeSource.url}
            className="h-full w-full border-0"
            allowFullScreen
            allow="autoplay; fullscreen; encrypted-media"
          />
        ) : (
          <>
            <video
              ref={videoRef}
              playsInline
              onClick={isLocked ? undefined : togglePlay}
              onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
              onLoadedMetadata={(e) => setDuration(e.currentTarget.duration)}
              onEnded={handleVideoEnded}
              className="h-full w-full cursor-pointer object-contain"
            >
              {activeSource.subtitles?.map((sub) => (
                <track
                  key={sub.lang}
                  kind="subtitles"
                  srcLang={sub.lang}
                  label={sub.label}
                  src={sub.url}
                  default={sub.label === selectedSubtitle}
                />
              ))}
            </video>

            {/* Lock Screen Button */}
            {isLocked ? (
              <button
                type="button"
                onClick={() => setIsLocked(false)}
                className="absolute left-4 top-4 z-30 flex items-center gap-1.5 rounded-full bg-black/70 px-3 py-1.5 text-xs font-semibold text-[#9B5CFF] backdrop-blur-md"
              >
                <Lock className="h-4 w-4" /> Unlock
              </button>
            ) : (
              /* Custom Overlay Controls (Adaptasi Referensi Player Screen) */
              <div className="absolute inset-0 flex flex-col justify-between bg-gradient-to-t from-black/90 via-transparent to-black/50 p-4 opacity-0 transition-opacity duration-200 group-hover:opacity-100">
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => setIsLocked(true)}
                    aria-label="Kunci layar"
                    className="rounded-full bg-black/60 p-2 text-white/80 hover:text-white"
                  >
                    <Unlock className="h-4 w-4" />
                  </button>
                </div>

                {/* Center Controls: -10s | Play/Pause | +10s */}
                <div className="flex items-center justify-center gap-8">
                  <button
                    type="button"
                    onClick={() => skipSeconds(-10)}
                    aria-label="Mundur 10 detik"
                    className="flex h-11 w-11 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur-sm transition hover:bg-[#9B5CFF]"
                  >
                    <RotateCcw className="h-5 w-5" />
                  </button>

                  <button
                    type="button"
                    onClick={togglePlay}
                    aria-label={isPlaying ? "Pause" : "Play"}
                    className="flex h-14 w-14 items-center justify-center rounded-full bg-[#9B5CFF] text-white shadow-[0_0_25px_rgba(155,92,255,0.8)] transition active:scale-95"
                  >
                    {isPlaying ? (
                      <Pause className="h-6 w-6 fill-current" />
                    ) : (
                      <Play className="ml-0.5 h-6 w-6 fill-current" />
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => skipSeconds(10)}
                    aria-label="Maju 10 detik"
                    className="flex h-11 w-11 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur-sm transition hover:bg-[#9B5CFF]"
                  >
                    <RotateCw className="h-5 w-5" />
                  </button>
                </div>

                {/* Bottom Scrubber & Fullscreen */}
                <div className="space-y-2">
                  <input
                    type="range"
                    min={0}
                    max={duration || 100}
                    value={currentTime}
                    onChange={handleSeek}
                    className="h-1.5 w-full cursor-pointer accent-[#9B5CFF]"
                  />
                  <div className="flex items-center justify-between text-xs text-white/90">
                    <span>
                      {formatTime(currentTime)} / {formatTime(duration)}
                    </span>
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => setTheaterMode((prev) => !prev)}
                        className="hidden text-xs text-[#9292A5] hover:text-white md:inline"
                      >
                        {theaterMode ? "Default View" : "Theater"}
                      </button>
                      <button
                        type="button"
                        onClick={toggleFullscreen}
                        aria-label="Fullscreen"
                        className="text-white hover:text-[#9B5CFF]"
                      >
                        <Maximize className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* Player Control Card: Server/Quality, Subtitle, Speed, Auto Next (Persis Referensi) */}
      <div className="mt-4 rounded-2xl border border-[#232334] bg-[#12121B] p-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {/* Server / Quality */}
          <div className="flex items-center justify-between rounded-xl border border-[#232334] bg-[#09090F] px-3.5 py-2.5 text-xs">
            <span className="inline-flex items-center gap-1.5 text-[#9292A5]">
              <Settings2 className="h-3.5 w-3.5 text-[#9B5CFF]" />
              Server / Quality
            </span>
            <select
              value={selectedSourceId}
              onChange={(e) => setSelectedSourceId(e.target.value)}
              className="bg-transparent font-semibold text-white focus:outline-none"
            >
              {sources.map((src) => (
                <option key={src.id} value={src.id} className="bg-[#12121B]">
                  {src.serverName} ({src.quality})
                </option>
              ))}
            </select>
          </div>

          {/* Subtitle */}
          <div className="flex items-center justify-between rounded-xl border border-[#232334] bg-[#09090F] px-3.5 py-2.5 text-xs">
            <span className="text-[#9292A5]">Subtitle</span>
            <select
              value={selectedSubtitle}
              onChange={(e) => setSelectedSubtitle(e.target.value)}
              className="bg-transparent font-semibold text-white focus:outline-none"
            >
              <option value="Indonesia" className="bg-[#12121B]">
                Indonesia
              </option>
              <option value="English" className="bg-[#12121B]">
                English
              </option>
              <option value="Off" className="bg-[#12121B]">
                Off
              </option>
            </select>
          </div>

          {/* Playback Speed */}
          <div className="flex items-center justify-between rounded-xl border border-[#232334] bg-[#09090F] px-3.5 py-2.5 text-xs">
            <span className="text-[#9292A5]">Speed</span>
            <select
              value={playbackSpeed}
              onChange={(e) => handleSpeedChange(Number(e.target.value))}
              className="bg-transparent font-semibold text-white focus:outline-none"
            >
              {[0.5, 0.75, 1, 1.25, 1.5, 2].map((spd) => (
                <option key={spd} value={spd} className="bg-[#12121B]">
                  {spd.toFixed(1)}x
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Auto Next Toggle & Next Episode CTA */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-[#232334]/70 pt-3 text-xs">
          <label className="flex cursor-pointer items-center gap-2 text-[#9292A5]">
            <input
              type="checkbox"
              checked={autoNext}
              onChange={(e) => setAutoNext(e.target.checked)}
              className="h-4 w-4 accent-[#9B5CFF]"
            />
            Auto Next Episode
          </label>

          {nextEpisodeNumber && (
            <button
              type="button"
              onClick={() => router.push(`/watch/${animeSlug}/${nextEpisodeNumber}`)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#9B5CFF]/15 px-3.5 py-2 font-semibold text-[#D8BFFF] transition hover:bg-[#9B5CFF] hover:text-white"
            >
              Next: Episode {nextEpisodeNumber}
              <SkipForward className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}