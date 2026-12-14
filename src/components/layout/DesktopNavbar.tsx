"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { Search, Flame, ShieldAlert, Bookmark } from "lucide-react";
import { UserAvatar } from "@/components/profile/UserAvatar";
import { UserBadge } from "@/components/profile/UserBadge";
import { NotificationBell } from "@/components/layout/NotificationBell";

const NAV_LINKS = [
  { href: "/", label: "Home" },
  { href: "/explore", label: "Explore & Jadwal" },
  { href: "/community", label: "Komunitas" },
  { href: "/library", label: "Library" },
];

export function DesktopNavbar() {
  const pathname = usePathname();
  const router = useRouter();
  const { data: session } = useSession();
  const [searchQuery, setSearchQuery] = useState("");

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    router.push(`/explore?q=${encodeURIComponent(searchQuery.trim())}`);
  };

  return (
    <header className="sticky top-0 z-40 w-full border-b border-white/[0.06] bg-[#09090B]/85 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
        {/* Brand Logo */}
        <Link href="/" className="flex items-center gap-2.5 shrink-0">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-violet-600 to-indigo-600 shadow-[0_0_16px_rgba(124,58,237,0.5)]">
            <Flame className="h-5 w-5 text-white" />
          </div>
          <span className="text-lg font-extrabold tracking-tight text-white">
            XIAN<span className="text-violet-400">STREAM</span>
          </span>
        </Link>

        {/* Desktop Menu Links */}
        <nav className="hidden md:flex items-center gap-1">
          {NAV_LINKS.map((link) => {
            const active =
              link.href === "/"
                ? pathname === "/"
                : pathname.startsWith(link.href);
            return (
              <Link
                key={link.href}
                href={link.href}
                className={`px-3.5 py-2 rounded-lg text-sm font-medium transition-colors ${
                  active
                    ? "bg-violet-600/15 text-violet-300 border border-violet-500/30"
                    : "text-zinc-400 hover:text-white hover:bg-white/[0.04]"
                }`}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>

        {/* Search, Notifikasi, & User Controls */}
        <div className="flex items-center gap-2.5">
          <form onSubmit={handleSearch} className="relative hidden sm:block">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari donghua..."
              className="w-48 lg:w-64 rounded-full border border-white/10 bg-[#18181B] py-1.5 pl-9 pr-4 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-violet-500 focus:outline-none"
            />
          </form>

          {/* Lonceng Notifikasi (Muncul di HP & Desktop saat Login) */}
          <NotificationBell />

          {/* Shortcut Search Icon di Mobile */}
          <Link
            href="/explore"
            aria-label="Cari Donghua"
            className="flex md:hidden h-9 w-9 items-center justify-center rounded-full bg-[#18181B] border border-white/10 text-zinc-300"
          >
            <Search className="h-4 w-4" />
          </Link>

          {session?.user ? (
            <div className="flex items-center gap-2.5">
              {session.user.role === "ADMIN" && (
                <Link
                  href="/admin"
                  className="hidden sm:inline-flex items-center gap-1.5 rounded-full bg-violet-600/20 border border-violet-500/40 px-3 py-1.5 text-xs font-semibold text-violet-300 hover:bg-violet-600/30 transition"
                >
                  <ShieldAlert className="h-3.5 w-3.5" />
                  Admin
                </Link>
              )}

              <Link
                href="/profile"
                className="flex items-center gap-2 rounded-full border border-white/10 bg-[#18181B] py-1 pl-1 pr-3 hover:border-violet-500/40 transition"
              >
                <UserAvatar
                  src={session.user.image}
                  name={session.user.name}
                  borderId={session.user.activeBorder}
                  size="sm"
                />
                <span className="hidden lg:inline text-xs font-semibold text-zinc-200 max-w-[100px] truncate">
                  {session.user.name || session.user.username}
                </span>
                <div className="hidden lg:block">
                  <UserBadge role={session.user.role} />
                </div>
              </Link>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <Link
                href="/library"
                aria-label="Library"
                className="hidden sm:flex h-9 w-9 items-center justify-center rounded-full border border-white/10 bg-[#18181B] text-zinc-400 hover:text-white"
              >
                <Bookmark className="h-4 w-4" />
              </Link>
              <Link
                href="/login"
                className="rounded-full bg-violet-600 px-4 py-1.5 text-xs sm:text-sm font-semibold text-white shadow-[0_0_15px_rgba(124,58,237,0.4)] hover:bg-violet-500 transition"
              >
                Login
              </Link>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}