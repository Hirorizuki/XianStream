import { NextRequest, NextResponse } from "next/server";
import {
  syncDonghuaCatalogItemToDb,
  syncDonghuaDetailToDb,
} from "@/lib/donghua-sync";
import { scraperManager } from "@/scrapers";

const BATCH_CONCURRENCY = 3;

export async function GET(req: NextRequest) {
  const authHeader = req.headers.get("authorization");
  if (
    process.env.CRON_SECRET &&
    authHeader !== `Bearer ${process.env.CRON_SECRET}`
  ) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const sourceParam = searchParams.get("source");
  const source: "donghive" | "animexin" =
    sourceParam === "animexin" ? "animexin" : "donghive";
  const deepSync = searchParams.get("deep") !== "false";

  const latest = await scraperManager.getCatalog("ongoing", 1, source);

  if (latest.length === 0) {
    return NextResponse.json({
      success: true,
      source,
      synced: 0,
      enriched: 0,
    });
  }

  let syncedCount = 0;
  let enrichedCount = 0;

  for (let i = 0; i < latest.length; i += BATCH_CONCURRENCY) {
    const batch = latest.slice(i, i + BATCH_CONCURRENCY);

    await Promise.allSettled(
      batch.map(async (item) => {
        if (deepSync && item.url) {
          try {
            const detail = await scraperManager.getDetail(item.url);
            await syncDonghuaDetailToDb(detail);
            syncedCount++;
            enrichedCount++;
            return;
          } catch {
            // Fallback ke upsert katalog dasar jika scraping halaman detail gagal
          }
        }

        await syncDonghuaCatalogItemToDb(item);
        syncedCount++;
      })
    );
  }

  return NextResponse.json({
    success: true,
    source,
    totalFetched: latest.length,
    synced: syncedCount,
    enriched: enrichedCount,
  });
}
