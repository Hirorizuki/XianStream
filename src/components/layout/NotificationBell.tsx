"use client";

import { Bell } from "lucide-react";

export function NotificationBell() {
  return (
    <button
      type="button"
      aria-label="Notifikasi"
      className="relative rounded-full p-2 text-zinc-400 transition hover:bg-white/5 hover:text-white"
    >
      <Bell className="h-5 w-5" />
    </button>
  );
}

export default NotificationBell;
