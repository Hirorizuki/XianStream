import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import {
  enrichCatalogBatch,
  PendingSyncItem,
} from "@/lib/card-enrichment";
import { ScrapedCatalogItem } from "@/scrapers/types";

export const maxDuration = 30;

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as { items?: PendingSyncItem[] };
    const rawItems = Array.isArray(body?.items) ? body.items.slice(0, 10) : [];

    if (rawItems.length === 0) {
      return NextResponse.json({ updated: {} }, { status: 200 });
    }

    const catalogItems: ScrapedCatalogItem[] = rawItems
      .filter((item) => Boolean(item?.slug) && Boolean(item?.url))
      .map((item) => ({
        title: String(item.title || item.slug),
        slug: String(item.slug),
        url: String(item.url),
        cover: String(item.cover || ""),
        type: String(item.type || "ONA"),
        epBadge: "",
        source: String(item.source || "Donghive"),
      }));

    if (catalogItems.length === 0) {
      return NextResponse.json({ updated: {} }, { status: 200 });
    }

    const { items: enriched } = await enrichCatalogBatch(catalogItems, {
      fetchMissing: true,
      maxFetch: 10,
      timeoutMs: 12000,
      forceRefresh: true,
    });

    const previousMap = new Map<string, number | null>(
      rawItems.map((item) => [item.slug, item.currentCount ?? null])
    );

    const updated: Record<string, number> = {};
    for (const item of enriched) {
      if (
        typeof item.episodeListCount === "number" &&
        item.episodeListCount > 0 &&
        item.episodeListCount !== previousMap.get(item.slug)
      ) {
        updated[item.slug] = item.episodeListCount;
      }
    }

    // Jika ada jumlah episode baru yang tersimpan, ganti cache halaman dengan data terbaru
    if (Object.keys(updated).length > 0) {
      try {
        revalidatePath("/", "page");
        revalidatePath("/explore", "page");
      } catch {
        // Abaikan jika dipanggil di luar konteks revalidasi
      }
    }

    return NextResponse.json(
      { updated },
      {
        status: 200,
        headers: {
          "Cache-Control": "no-store, max-age=0",
        },
      }
    );
  } catch (error) {
    console.warn("[API sync-counts] Gagal menyinkronkan jumlah episode:", error);
    return NextResponse.json({ updated: {} }, { status: 200 });
  }
}
