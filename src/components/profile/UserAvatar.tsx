"use client";

import React from "react";
import { getBorderById } from "@/lib/borders";

interface UserAvatarProps {
  src?: string | null;
  name?: string | null;
  borderId?: string | null;
  size?: "sm" | "md" | "lg" | "xl";
  showBorder?: boolean;
}

const SIZE_MAP = {
  sm: "w-8 h-8 text-xs",
  md: "w-10 h-10 text-sm",
  lg: "w-16 h-16 text-lg",
  xl: "w-24 h-24 text-2xl",
};

export function UserAvatar({
  src,
  name,
  borderId,
  size = "md",
  showBorder = true,
}: UserAvatarProps) {
  const border = showBorder && borderId ? getBorderById(borderId) : null;
  const initials = (name || "XS")
    .trim()
    .slice(0, 2)
    .toUpperCase();

  const ringThickness = border?.id === "heavenly-sovereign" ? 3 : 2.5;

  return (
    <div
      style={
        border
          ? {
              padding: `${ringThickness}px`,
              ...border.glowStyle,
            }
          : undefined
      }
      className={`relative inline-flex items-center justify-center aspect-square rounded-full shrink-0 select-none ${SIZE_MAP[size]}`}
    >
      {/* Lapisan Cincin Gradien Border (berputar khusus untuk Supreme Heavenly Sovereign) */}
      {border && (
        <span
          aria-hidden="true"
          style={border.ringStyle}
          className={`absolute inset-0 rounded-full ${
            border.isSpinning ? "animate-spin" : ""
          }`}
        />
      )}

      {/* Lingkaran Dalam & Foto Profil Bulat Sempurna 1:1 */}
      <div
        className={`relative z-10 w-full h-full aspect-square rounded-full overflow-hidden bg-[#18181B] flex items-center justify-center ${
          border ? "border-2 border-[#09090B]" : "border border-white/10"
        }`}
      >
        {src ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={src}
            alt={name || "Avatar"}
            className="w-full h-full aspect-square rounded-full object-cover"
          />
        ) : (
          <span className="font-bold tracking-wider text-violet-300 bg-gradient-to-br from-violet-900/60 to-indigo-900/60 w-full h-full flex items-center justify-center">
            {initials}
          </span>
        )}
      </div>
    </div>
  );
}
