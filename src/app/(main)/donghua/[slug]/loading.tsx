import React from "react";

export default function DonghuaDetailLoading() {
  return (
    <div className="pb-12 animate-pulse">
      <div className="h-64 sm:h-80 w-full bg-zinc-900" />
      <div className="mx-auto max-w-6xl px-4 sm:px-6 -mt-28 sm:-mt-36 relative z-10 space-y-8">
        <div className="flex flex-col sm:flex-row gap-6">
          <div className="mx-auto sm:mx-0 w-40 sm:w-52 aspect-[3/4] rounded-2xl bg-[#18181B] border border-white/10" />
          <div className="flex-1 space-y-4 pt-4">
            <div className="flex gap-2 justify-center sm:justify-start">
              <div className="h-6 w-20 rounded-md bg-white/10" />
              <div className="h-6 w-16 rounded-md bg-white/10" />
            </div>
            <div className="h-8 w-3/4 mx-auto sm:mx-0 rounded-lg bg-white/10" />
            <div className="h-11 w-40 mx-auto sm:mx-0 rounded-full bg-violet-600/40" />
            <div className="h-28 w-full rounded-2xl bg-[#18181B]" />
          </div>
        </div>
      </div>
    </div>
  );
}
