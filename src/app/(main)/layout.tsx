import React from "react";
import { DesktopNavbar } from "@/components/layout/DesktopNavbar";
import { MobileBottomNav } from "@/components/layout/MobileBottomNav";

export default function MainLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen flex-col bg-[#09090B] pb-20 md:pb-0">
      <DesktopNavbar />
      <main className="flex-1">{children}</main>
      <footer className="hidden md:block border-t border-white/[0.06] bg-[#09090B] py-8 mt-16">
        <div className="mx-auto max-w-7xl px-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-zinc-500">
          <p>© {new Date().getFullYear()} XianStream. Platform Streaming & Komunitas Donghua.</p>
          <p>Terima kasih sudah datang.</p>
        </div>
      </footer>
      <MobileBottomNav />
    </div>
  );
}