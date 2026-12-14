"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Search, Bell, ShieldCheck, Compass, Bookmark, Home } from "lucide-react";
import { cn } from "@/lib/utils";

interface NavbarProps {
  user?: {
    id: string;
    name?: string | null;
    image?: string | null;
    role?: string;
  } | null;
  unreadNotifications?: number;
}

export function Navbar({ user, unreadNotifications = 0 }: NavbarProps) {
  const pathname = usePathname();

  // Sembunyikan top navbar di halaman watch agar fokus ke player
  if (pathname.startsWith("/watch/")) return null;

  const navLinks = [
    { href: "/", label: "Home", icon: Home },
    { href: "/explore", label: "Explore", icon: Compass },
    { href: "/library", label: "My Library", icon: Bookmark },
  ];

  return (
    <header className="glass-nav sticky top-0 z-40 border-b border-[#232334]/60">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        {/* Brand Logo */}
        <Link href="/" className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-yume-gradient shadow-[0_0_20px_rgba(155,92,255,0.45)]">
            <span className="text-lg font-extrabold text-white">夢</span>
          </div>
          <span className="font-display text-lg font-extrabold tracking-wider text-white">
            YUME <span className="text-[#9B5CFF]">ANIME</span>
          </span>
        </Link>

        {/* Desktop Menu Links */}
        <nav className="hidden items-center gap-1 md:flex">
          {navLinks.map((item) => {
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "rounded-xl px-4 py-2 text-sm font-medium transition-all",
                  active
                    ? "bg-[#9B5CFF]/15 text-[#9B5CFF]"
                    : "text-[#9292A5] hover:bg-[#12121B] hover:text-white"
                )}
              >
                {item.label}
              </Link>
            );
          })}
          {(user?.role === "ADMIN" || user?.role === "MODERATOR") && (
            <Link
              href="/admin"
              className="ml-2 inline-flex items-center gap-1.5 rounded-xl border border-[#9B5CFF]/40 bg-[#9B5CFF]/10 px-3.5 py-2 text-xs font-semibold text-[#9B5CFF] transition hover:bg-[#9B5CFF] hover:text-white"
            >
              <ShieldCheck className="h-4 w-4" />
              Admin Panel
            </Link>
          )}
        </nav>

        {/* Right Quick Actions (Search, Notifications, Avatar/Login) */}
        <div className="flex items-center gap-2 sm:gap-3">
          <Link
            href="/explore"
            aria-label="Cari Anime"
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#232334] bg-[#12121B] text-[#9292A5] transition hover:border-[#9B5CFF]/50 hover:text-white"
          >
            <Search className="h-4 w-4" />
          </Link>

          {user ? (
            <>
              <Link
                href="/notifications"
                aria-label="Notifikasi"
                className="relative flex h-10 w-10 items-center justify-center rounded-xl border border-[#232334] bg-[#12121B] text-[#9292A5] transition hover:border-[#9B5CFF]/50 hover:text-white"
              >
                <Bell className="h-4 w-4" />
                {unreadNotifications > 0 && (
                  <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-[#9B5CFF] ring-2 ring-[#12121B]" />
                )}
              </Link>

              <Link
                href="/profile"
                className="hidden items-center gap-2.5 rounded-xl border border-[#232334] bg-[#12121B] py-1.5 pl-2 pr-3 transition hover:border-[#9B5CFF]/50 md:flex"
              >
                <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-yume-gradient text-xs font-bold text-white">
                  {user.name?.[0]?.toUpperCase() || "Y"}
                </div>
                <span className="max-w-[100px] truncate text-xs font-semibold text-white">
                  {user.name || "Member"}
                </span>
              </Link>
            </>
          ) : (
            <Link
              href="/login"
              className="rounded-xl bg-yume-gradient px-4 py-2 text-xs font-semibold text-white shadow-[0_0_20px_rgba(155,92,255,0.35)] transition hover:opacity-90 sm:text-sm"
            >
              Sign In
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}