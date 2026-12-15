import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { scraperManager } from "@/scrapers";
import { generateSlug } from "@/scrapers/utils";

// Cooldown in-memory 3 menit agar sinkronisasi katalog ke DB tetap cepat & ringan
let lastCatalogSyncAt = 0;
const SYNC_COOLDOWN_MS = 1000 * 60 * 3;

async function syncLatestReleasesToDb() {
  const now = Date.now();
  if (now - lastCatalogSyncAt < SYNC_COOLDOWN_MS) return;
  lastCatalogSyncAt = now;

  try {
    const ongoingList = await scraperManager.getCatalog("ongoing", 1);
    const topItems = ongoingList.slice(0, 8);
    if (topItems.length === 0) return;

    await Promise.allSettled(
      topItems.map(async (item) => {
        const isMovie =
          /^movie$/i.test(item.type || "") ||
          /^movie$/i.test(item.epBadge || "") ||
          /\bmovie\b/i.test(item.title);

        const epMatch = (item.epBadge || "").match(/(\d+(?:\.\d+)?)/);
        const epNum = isMovie ? 1 : epMatch ? parseFloat(epMatch[1]) : 0;
        if (!epNum || !Number.isFinite(epNum) || epNum > 5000) return;

        const epSlug = `episode-${String(epNum).replace(".", "-")}`;

        const donghua = await prisma.donghua.upsert({
          where: { slug: item.slug },
          update: {
            sourceUrl: item.url,
            sourceName: item.source,
            posterUrl: item.cover || undefined,
            ...(isMovie ? { type: "Movie" } : {}),
          },
          create: {
            slug: item.slug,
            title: item.title,
            sourceUrl: item.url,
            sourceName: item.source,
            posterUrl: item.cover || null,
            type: isMovie ? "Movie" : item.type || "ONA",
          },
          select: { id: true, title: true },
        });

        // Simpan episode terbaru langsung jika belum ada di tabel Episode
        await prisma.episode.upsert({
          where: {
            donghuaId_slug: {
              donghuaId: donghua.id,
              slug: epSlug,
            },
          },
          update: {},
          create: {
            donghuaId: donghua.id,
            episodeNumber: epNum,
            slug: epSlug,
            title: isMovie
              ? `${donghua.title} (Movie)`
              : `${donghua.title} Episode ${epNum}`,
            sourceUrl: item.url,
          },
        });
      })
    );
  } catch (err) {
    console.warn("[syncLatestReleasesToDb] Gagal sinkronisasi cepat:", err);
  }
}

export async function GET() {
  try {
    // Sinkronkan rilisan episode terbaru sebelum membaca daftar notifikasi
    await Promise.race([
      syncLatestReleasesToDb(),
      new Promise((resolve) => setTimeout(resolve, 3500)),
    ]);

    const session = await auth();
    const userId = session?.user?.id || null;

    // 1. Seksi Atas: Pengumuman Khusus Admin (pesan komunitas yang di-pin)
    const pinnedAnnouncements = await prisma.chatMessage.findMany({
      where: { isPinned: true, isDeleted: false },
      orderBy: { createdAt: "desc" },
      take: 3,
      select: {
        id: true,
        content: true,
        createdAt: true,
        channel: { select: { slug: true, name: true } },
      },
    });

    // 2. Seksi Tengah: Notifikasi Khusus Akun (Komunitas + Update Watchlist/Favorite)
    let accountNotifications: {
      id: string;
      category: "COMMUNITY" | "WATCHLIST";
      title: string;
      description: string;
      href: string;
      isRead: boolean;
      createdAt: string;
    }[] = [];

    if (userId) {
      const [chatNotifs, savedDonghuas] = await Promise.all([
        prisma.notification.findMany({
          where: { recipientId: userId },
          orderBy: { createdAt: "desc" },
          take: 10,
          include: {
            actor: { select: { name: true, username: true } },
            message: {
              select: {
                content: true,
                channel: { select: { slug: true, name: true } },
              },
            },
          },
        }),
        prisma.donghua.findMany({
          where: {
            OR: [
              { watchlist: { some: { userId } } },
              { favorites: { some: { userId } } },
            ],
          },
          select: {
            slug: true,
            title: true,
            type: true,
            episodes: {
              orderBy: { episodeNumber: "desc" },
              take: 1,
              select: {
                episodeNumber: true,
                slug: true,
                createdAt: true,
              },
            },
          },
        }),
      ]);

      const formattedChat = chatNotifs.map((n) => {
        const actorName = n.actor.name || n.actor.username || "Kultivator";
        const actionLabel =
          n.type === "REPLY"
            ? "membalas pesanmu"
            : n.type === "MENTION"
            ? "menyebutmu"
            : n.type === "LIKE"
            ? "menyukai pesanmu"
            : "menanggapi pesanmu";

        return {
          id: n.id,
          category: "COMMUNITY" as const,
          title: `${actorName} ${actionLabel}`,
          description: n.message.content || `Di #${n.message.channel.name}`,
          href: `/komunitas?channel=${n.message.channel.slug}`,
          isRead: n.isRead,
          createdAt: n.createdAt.toISOString(),
        };
      });

      const threeDaysAgo = Date.now() - 1000 * 60 * 60 * 24 * 3;
      const formattedWatchlist = savedDonghuas
        .filter((d) => d.episodes[0] && d.episodes[0].createdAt.getTime() >= threeDaysAgo)
        .map((d) => {
          const ep = d.episodes[0];
          const isMovie = /^movie$/i.test(d.type || "");
          return {
            id: `wl-${d.slug}-${ep.slug}`,
            category: "WATCHLIST" as const,
            title: `Update Watchlist: ${d.title}`,
            description: isMovie
              ? "Movie sudah tersedia dan siap ditonton!"
              : `Episode ${ep.episodeNumber} sudah rilis dan siap ditonton!`,
            href: `/donghua/${d.slug}`,
            isRead: false,
            createdAt: ep.createdAt.toISOString(),
          };
        });

      accountNotifications = [...formattedWatchlist, ...formattedChat].sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
    }

    // 3. Seksi Bawah: Rilis Episode Terbaru (1 episode tertinggi per judul donghua)
    const latestEpisodes = await prisma.episode.findMany({
      distinct: ["donghuaId"],
      orderBy: [{ createdAt: "desc" }, { episodeNumber: "desc" }],
      take: 6,
      select: {
        id: true,
        episodeNumber: true,
        slug: true,
        createdAt: true,
        donghua: {
          select: {
            slug: true,
            title: true,
            posterUrl: true,
            type: true,
          },
        },
      },
    });

    const unreadCount = accountNotifications.filter((n) => !n.isRead).length;
    const latestActivityAt =
      latestEpisodes[0]?.createdAt.toISOString() ||
      pinnedAnnouncements[0]?.createdAt.toISOString() ||
      null;

    return NextResponse.json({
      isLoggedIn: Boolean(userId),
      unreadCount,
      latestActivityAt,
      announcements: pinnedAnnouncements.map((a) => ({
        id: a.id,
        content: a.content || "Pengumuman baru di komunitas",
        href: `/komunitas?channel=${a.channel.slug}`,
        createdAt: a.createdAt.toISOString(),
      })),
      accountNotifications,
      latestReleases: latestEpisodes.map((ep) => {
        const isMovie = /^movie$/i.test(ep.donghua.type || "");
        return {
          id: ep.id,
          donghuaTitle: ep.donghua.title,
          episodeNumber: ep.episodeNumber,
          isMovie,
          posterUrl: ep.donghua.posterUrl,
          href: `/donghua/${ep.donghua.slug || generateSlug(ep.donghua.title)}`,
          createdAt: ep.createdAt.toISOString(),
        };
      }),
    });
  } catch (error) {
    console.error("[GET /api/notifications]", error);
    return NextResponse.json(
      {
        isLoggedIn: false,
        unreadCount: 0,
        latestActivityAt: null,
        announcements: [],
        accountNotifications: [],
        latestReleases: [],
      },
      { status: 200 }
    );
  }
}

export async function PATCH() {
  try {
    const session = await auth();
    const userId = session?.user?.id;
    if (!userId) {
      return NextResponse.json({ ok: false }, { status: 401 });
    }

    await prisma.notification.updateMany({
      where: { recipientId: userId, isRead: false },
      data: { isRead: true },
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[PATCH /api/notifications]", error);
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}
