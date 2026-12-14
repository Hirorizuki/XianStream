import React from "react";
import { BadgeCheck } from "lucide-react";

interface UserBadgeProps {
  role?: "USER" | "ADMIN" | string;
}

export function UserBadge({ role }: UserBadgeProps) {
  if (role === "ADMIN") {
    return (
      <span className="inline-flex items-center gap-1 shrink-0">
        {/* Centang Biru Verified */}
        <BadgeCheck
          className="w-4 h-4 text-sky-400 fill-sky-400/20 shrink-0"
          aria-label="Verified Admin"
        />
        {/* Badge Admin */}
        <span className="px-1.5 py-0.5 text-[10px] font-bold tracking-wider uppercase rounded bg-gradient-to-r from-violet-600 to-indigo-600 text-white border border-violet-400/40 shadow-[0_0_8px_rgba(124,58,237,0.4)]">
          ADMIN
        </span>
      </span>
    );
  }

  return (
    <span className="inline-flex items-center px-1.5 py-0.5 text-[10px] font-medium tracking-wide uppercase rounded bg-zinc-800/90 text-zinc-400 border border-white/10 shrink-0">
      MEMBER
    </span>
  );
}