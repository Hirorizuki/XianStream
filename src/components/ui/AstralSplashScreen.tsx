"use client";

import { useEffect, useState } from "react";

export function AstralSplashScreen() {
  const [visible, setVisible] = useState(false);
  const [exiting, setExiting] = useState(false);

  useEffect(() => {
    const hasSeenSplash = sessionStorage.getItem("yume_astral_splash_seen");
    if (hasSeenSplash) return;

    setVisible(true);
    sessionStorage.setItem("yume_astral_splash_seen", "true");

    const exitTimer = setTimeout(() => {
      setExiting(true);
    }, 1500);

    const removeTimer = setTimeout(() => {
      setVisible(false);
    }, 2050);

    return () => {
      clearTimeout(exitTimer);
      clearTimeout(removeTimer);
    };
  }, []);

  if (!visible) return null;

  return (
    <div
      aria-hidden="true"
      className={`fixed inset-0 z-[100] flex flex-col items-center justify-center bg-[#09090F] transition-all duration-500 ease-out ${
        exiting ? "scale-125 opacity-0 pointer-events-none" : "scale-100 opacity-100"
      }`}
    >
      {/* Ambient Radial Aura */}
      <div className="absolute h-72 w-72 rounded-full bg-[#9B5CFF]/20 blur-[90px]" />
      <div className="absolute h-48 w-48 rounded-full bg-[#5865F2]/20 blur-[60px]" />

      {/* Astral Eclipse SVG Emblem */}
      <div className="relative flex h-36 w-36 items-center justify-center">
        {/* Outer Orbit Ring */}
        <svg
          className="absolute inset-0 h-full w-full animate-orbit-slow"
          viewBox="0 0 140 140"
          fill="none"
        >
          <defs>
            <linearGradient id="yumeOrbit1" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#9B5CFF" stopOpacity="1" />
              <stop offset="60%" stopColor="#5865F2" stopOpacity="0.4" />
              <stop offset="100%" stopColor="#09090F" stopOpacity="0" />
            </linearGradient>
          </defs>
          <circle
            cx="70"
            cy="70"
            r="62"
            stroke="url(#yumeOrbit1)"
            strokeWidth="2"
            strokeLinecap="round"
            strokeDasharray="240 150"
          />
        </svg>

        {/* Inner Counter-Orbit Crescent */}
        <svg
          className="absolute inset-3 h-[116px] w-[116px] animate-orbit-reverse"
          viewBox="0 0 120 120"
          fill="none"
        >
          <defs>
            <linearGradient id="yumeOrbit2" x1="100%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#5865F2" stopOpacity="0.95" />
              <stop offset="70%" stopColor="#9B5CFF" stopOpacity="0.3" />
              <stop offset="100%" stopColor="#09090F" stopOpacity="0" />
            </linearGradient>
          </defs>
          <circle
            cx="60"
            cy="60"
            r="50"
            stroke="url(#yumeOrbit2)"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeDasharray="170 140"
          />
        </svg>

        {/* Core Eclipse Seal + Kanji 夢 (Yume) */}
        <div className="relative flex h-20 w-20 animate-pulse-glow items-center justify-center rounded-full border border-[#9B5CFF]/30 bg-[#12121B]/90 shadow-[0_0_35px_rgba(155,92,255,0.45)]">
          <span className="select-none bg-gradient-to-br from-white via-[#E5D4FF] to-[#9B5CFF] bg-clip-text text-3xl font-bold text-transparent">
            夢
          </span>
        </div>
      </div>

      {/* Brand Wordmark & Tagline (Adaptasi Layout Splash Referensi) */}
      <div className="mt-7 flex flex-col items-center text-center">
        <h1 className="font-display text-2xl font-extrabold tracking-[0.28em] text-white">
          YUME ANIME
        </h1>
        <p className="mt-1.5 text-xs tracking-widest text-[#9292A5]">
          BEYOND REALITY STREAMING
        </p>

        {/* Minimalist Progress Line */}
        <div className="mt-6 h-1 w-28 overflow-hidden rounded-full bg-[#191926]">
          <div className="h-full w-full origin-left animate-[pulse_1.4s_ease-in-out_infinite] rounded-full bg-yume-gradient" />
        </div>
      </div>
    </div>
  );
}