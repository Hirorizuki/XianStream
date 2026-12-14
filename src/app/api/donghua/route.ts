import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { scraperManager } from "@/scrapers";

export async function GET(req: NextRequest) {
  const { searchParams } = req.nextUrl;
  const mode = (searchParams.get("mode") as "ongoing" | "popular") || "ongoing";
  const query = searchParams.get("q")?.trim() || "";
  const page = Math.max(1, Number(searchParams.get("page") || 1));

  try {
    const items = query
      ? await scraperManager.search(query)
      : await scraperManager.getCatalog(mode, page);

    // Simpan mapping slug <-> sourceUrl secara otomatis ke Neon PostgreSQL
    if (items.length > 0) {
      await Promise.allSettled(
        items.map((item) =>
          prisma.donghua.upsert({
            where: { slug: item.slug },
            update: {
              sourceUrl: item.url,
              sourceName: item.source,
              posterUrl: item.cover || undefined,
              type: item.type || "ONA",
            },
            create: {
              slug: item.slug,
              title: item.title,
              sourceUrl: item.url,
              sourceName: item.source,
              posterUrl: item.cover || null,
              type: item.type || "ONA",
              status: mode === "ongoing" ? "ONGOING" : "ONGOING",
            },
          })
        )
      );
    }

    return NextResponse.json({
      success: true,
      providers: scraperManager.getActiveProviders(),
      count: items.length,
      data: items,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Terjadi kesalahan server";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}