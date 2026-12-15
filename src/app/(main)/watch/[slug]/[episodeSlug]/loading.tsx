import React from "react";

export default function WatchLoading() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 space-y-6 animate-pulse">
      <div className="h-8 w-36 rounded-full bg-white/10" />

      <div className="relative aspect-video w-full overflow-hidden rounded-2xl border border-white/10 bg-[#18181B] flex flex-col items-center justify-center gap-3">
        <div className="h-12 w-12 rounded-full border-4 border-violet-500 border-t-transparent animate-spin" />
        <p className="text-xs font-semibold text-zinc-400">
          Menyiapkan server pemutar video...
        </p>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-2">
          <div className="h-9 w-28 rounded-xl bg-white/10" />
          <div className="h-9 w-28 rounded-xl bg-white/10" />
          <div className="h-9 w-28 rounded-xl bg-white/10" />
        </div>
        <div className="flex gap-2">
          <div className="h-9 w-24 rounded-xl bg-white/10" />
          <div className="h-9 w-24 rounded-xl bg-white/10" />
        </div>
      </div>

      <div className="space-y-3 rounded-2xl border border-white/[0.06] bg-[#18181B]/60 p-5">
        <div className="h-6 w-2/3 rounded-lg bg-white/10" />
        <div className="h-4 w-1/3 rounded-lg bg-white/5" />
      </div>
    </div>
  );
}
