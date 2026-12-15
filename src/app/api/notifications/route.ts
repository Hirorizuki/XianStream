import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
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
          return {
            id: `wl-${d.slug}-${ep.slug}`,
            category: "WATCHLIST" as const,
            title: `Update Watchlist: ${d.title}`,
            description: `Episode ${ep.episodeNumber} sudah rilis dan siap ditonton!`,
            href: `/watch/${d.slug}/${ep.slug}`,
            isRead: false,
            createdAt: ep.createdAt.toISOString(),
          };
        });

      accountNotifications = [...formattedWatchlist, ...formattedChat].sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
    }

    // 3. Seksi Bawah: Rilis Episode Terbaru (1 episode tertinggi per judul donghua agar tidak numpuk)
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
      latestReleases: latestEpisodes.map((ep) => ({
        id: ep.id,
        donghuaTitle: ep.donghua.title,
        episodeNumber: ep.episodeNumber,
        posterUrl: ep.donghua.posterUrl,
        href: `/watch/${ep.donghua.slug}/${ep.slug}`,
        createdAt: ep.createdAt.toISOString(),
      })),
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
