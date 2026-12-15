"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import type { PendingSyncItem } from "@/lib/card-enrichment";

interface CardAutoSyncProps {
  items: PendingSyncItem[];
}

export function CardAutoSync({ items }: CardAutoSyncProps) {
  const router = useRouter();
  const hasSyncedRef = useRef(false);

  useEffect(() => {
    if (hasSyncedRef.current || !items || items.length === 0) return;
    hasSyncedRef.current = true;

    let cancelled = false;

    async function syncRemainingCards() {
      try {
        const response = await fetch("/api/donghua/sync-counts", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ items: items.slice(0, 10) }),
        });

        if (!response.ok || cancelled) return;

        const data = (await response.json()) as {
          updated?: Record<string, number>;
        };

        if (
          !cancelled &&
          data?.updated &&
          Object.keys(data.updated).length > 0
        ) {
          router.refresh();
        }
      } catch {
        // Abaikan jika request dibatalkan saat berpindah halaman
      }
    }

    syncRemainingCards();

    return () => {
      cancelled = true;
    };
  }, [items, router]);

  return null;
}
