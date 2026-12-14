import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const session = await auth();
  if (session?.user?.role !== "ADMIN") {
    return NextResponse.json({ success: false, error: "Forbidden" }, { status: 403 });
  }

  const [rawSettings, users, reports] = await Promise.all([
    prisma.siteSetting.findMany(),
    prisma.user.findMany({
      orderBy: { createdAt: "desc" },
      take: 50,
      select: {
        id: true,
        name: true,
        username: true,
        email: true,
        role: true,
        isChatMuted: true,
        isSuspended: true,
      },
    }),
    prisma.brokenReport.findMany({
      where: { isResolved: false },
      orderBy: { createdAt: "desc" },
      take: 30,
      include: {
        episode: {
          select: {
            episodeNumber: true,
            slug: true,
            donghua: { select: { title: true, slug: true } },
          },
        },
      },
    }),
  ]);

  const settings: Record<string, string> = {};
  for (const s of rawSettings) settings[s.key] = s.value;

  return NextResponse.json({
    success: true,
    settings,
    users,
    reports,
  });
}