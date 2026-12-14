import Link from "next/link";

export function Footer() {
  return (
    <footer className="mt-16 border-t border-[#232334]/60 bg-[#09090F] pb-24 pt-10 md:pb-10">
      <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-6 px-4 text-center sm:flex-row sm:text-left sm:px-6 lg:px-8">
        <div>
          <div className="flex items-center justify-center gap-2 sm:justify-start">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-yume-gradient text-sm font-bold text-white">
              夢
            </span>
            <span className="font-display text-base font-extrabold tracking-wider text-white">
              YUME ANIME
            </span>
          </div>
          <p className="mt-2 max-w-md text-xs leading-relaxed text-[#9292A5]">
            YUME ANIME tidak menyimpan file video di server internal.
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-5 text-xs text-[#9292A5]">
          <Link href="/explore" className="hover:text-white">
            Explore
          </Link>
          <Link href="/explore?status=UPCOMING" className="hover:text-white">
            Coming Soon
          </Link>
          <Link href="/library" className="hover:text-white">
            My Library
          </Link>
          <Link href="/profile" className="hover:text-white">
            Community
          </Link>
        </div>
      </div>
    </footer>
  );
}