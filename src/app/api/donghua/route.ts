import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { scraperManager } from "@/scrapers";
import { CatalogMode } from "@/scrapers/types";

export async function GET(req: NextRequest) {
  const { searchParams } = req.nextUrl;
  const rawMode = searchParams.get("mode") || "ongoing";
  const mode: CatalogMode =
    rawMode === "popular" || rawMode === "movie" || rawMode === "completed"
      ? rawMode
      : "ongoing";
  const sourceParam = searchParams.get("source");
  const source: "donghive" | "animexin" =
    sourceParam === "animexin" ? "animexin" : "donghive";
  const query = searchParams.get("q")?.trim() || "";
  const page = Math.max(1, Number(searchParams.get("page") || 1));

  try {
    const items = query
      ? await scraperManager.search(query, source)
      : await scraperManager.getCatalog(mode, page, source);

    if (items.length > 0) {
      await Promise.allSettled(
        items.map((item) => {
          const isMovie =
            mode === "movie" ||
            /^movie$/i.test(item.type || "") ||
            /^movie$/i.test(item.epBadge || "");

          return prisma.donghua.upsert({
            where: { slug: item.slug },
            update: {
              sourceUrl: item.url,
              sourceName: item.source,
              posterUrl: item.cover || undefined,
              type: isMovie ? "Movie" : item.type || "ONA",
              ...(mode === "completed" ? { status: "COMPLETED" } : {}),
            },
            create: {
              slug: item.slug,
              title: item.title,
              sourceUrl: item.url,
              sourceName: item.source,
              posterUrl: item.cover || null,
              type: isMovie ? "Movie" : item.type || "ONA",
              status: mode === "completed" ? "COMPLETED" : "ONGOING",
            },
          });
        })
      );
    }

    return NextResponse.json({
      success: true,
      providers: scraperManager.getActiveProviders(),
      page,
      count: items.length,
      data: items,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Terjadi kesalahan server";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
