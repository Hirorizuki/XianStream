import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import {
  syncDonghuaDetailToDb,
  syncEpisodeById,
} from "@/lib/donghua-sync";
import { scraperManager } from "@/scrapers";

export async function POST(req: NextRequest) {
  const session = await auth();
  if (session?.user?.role !== "ADMIN") {
    return NextResponse.json({ success: false, error: "Forbidden" }, { status: 403 });
  }

  try {
    const body = await req.json();
    const { action } = body;

    // 1. Update pengaturan komunitas atau URL scraper
    if (action === "update_settings") {
      const entries: [string, string][] = Object.entries(body.settings || {});
      await Promise.all(
        entries.map(([key, value]) =>
          prisma.siteSetting.upsert({
            where: { key },
            update: { value: String(value) },
            create: { key, value: String(value) },
          })
        )
      );
      return NextResponse.json({ success: true });
    }

    // 2. Mute / Suspend User
    if (action === "toggle_user_flag" && body.userId) {
      const field = body.field === "isSuspended" ? "isSuspended" : "isChatMuted";
      await prisma.user.update({
        where: { id: body.userId },
        data: { [field]: Boolean(body.value) },
      });
      return NextResponse.json({ success: true });
    }

    // 3. Tandai laporan link rusak selesai
    if (action === "resolve_report" && body.reportId) {
      await prisma.brokenReport.update({
        where: { id: body.reportId },
        data: { isResolved: true },
      });
      return NextResponse.json({ success: true });
    }

    // 4. Import / Scrape Donghua beserta metadata lengkap & daftar episode
    if (action === "import_donghua") {
      const targetUrl = String(body.url || "").trim();
      if (!targetUrl || !/^https?:\/\//i.test(targetUrl)) {
        return NextResponse.json(
          { success: false, error: "URL donghua tidak valid" },
          { status: 400 }
        );
      }

      const detail = await scraperManager.getDetail(targetUrl);
      const savedDonghua = await syncDonghuaDetailToDb(detail);

      // Opsional: langsung tarik server player untuk N episode terbaru (maksimal 5 agar aman dari timeout)
      let syncedStreamEpisodes = 0;
      if (body.syncLatestStreams) {
        const limit = Math.min(Math.max(Number(body.streamLimit) || 1, 1), 5);
        const latestEpisodes = await prisma.episode.findMany({
          where: { donghuaId: savedDonghua.id },
          orderBy: { episodeNumber: "desc" },
          take: limit,
        });

        for (const ep of latestEpisodes) {
          try {
            await syncEpisodeById(ep.id);
            syncedStreamEpisodes++;
          } catch {
            // Lanjutkan ke episode berikutnya jika salah satu gagal
          }
        }
      }

      return NextResponse.json({
        success: true,
        donghua: {
          id: savedDonghua.id,
          slug: savedDonghua.slug,
          title: savedDonghua.title,
          sourceName: savedDonghua.sourceName,
          status: savedDonghua.status,
          type: savedDonghua.type,
          studio: savedDonghua.studio,
          releaseYear: savedDonghua.releaseYear,
          totalEpisodes: savedDonghua.totalEpisodes,
          duration: savedDonghua.duration,
          rating: savedDonghua.rating,
        },
        episodesSynced: detail.episodes.length,
        syncedStreamEpisodes,
        metadata: detail.metadata || null,
      });
    }

    // 5. Scrape / Sinkronkan server player & download untuk 1 episode spesifik
    if (action === "sync_episode_streams" && body.episodeId) {
      const result = await syncEpisodeById(String(body.episodeId));
      return NextResponse.json({
        success: true,
        ...result,
      });
    }

    return NextResponse.json(
      { success: false, error: "Aksi tidak dikenal" },
      { status: 400 }
    );
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Terjadi kesalahan pada server";
    return NextResponse.json(
      { success: false, error: message },
      { status: 500 }
    );
  }
}
