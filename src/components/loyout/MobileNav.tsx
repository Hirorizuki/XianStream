"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, Search, Bookmark, User } from "lucide-react";
import { cn } from "@/lib/utils";

export function MobileNav() {
  const pathname = usePathname();

  // Sembunyikan saat menonton full-screen di halaman watch
  if (pathname.startsWith("/watch/")) return null;

  const tabs = [
    { href: "/", label: "Home", icon: Home },
    { href: "/explore", label: "Search", icon: Search },
    { href: "/library", label: "Library", icon: Bookmark },
    { href: "/profile", label: "Profile", icon: User },
  ];

  return (
    <nav className="glass-nav fixed bottom-0 left-0 right-0 z-40 border-t border-[#232334]/80 pb-safe md:hidden">
      <div className="grid h-16 grid-cols-4 items-center px-2">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive =
            tab.href === "/" ? pathname === "/" : pathname.startsWith(tab.href);

          return (
            <Link
              key={tab.href}
              href={tab.href}
              className={cn(
                "flex flex-col items-center justify-center gap-1 py-1.5 text-[11px] font-medium transition-all",
                isActive ? "text-[#9B5CFF]" : "text-[#9292A5] hover:text-white"
              )}
            >
              <div
                className={cn(
                  "flex h-8 w-12 items-center justify-center rounded-full transition-all",
                  isActive && "bg-[#9B5CFF]/15"
                )}
              >
                <Icon className={cn("h-5 w-5", isActive && "stroke-[2.4px]")} />
              </div>
              <span>{tab.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}