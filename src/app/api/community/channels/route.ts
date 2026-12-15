import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";

const DEFAULT_CHANNELS = [
  {
    slug: "komunitas",
    name: "komunitas",
    description: "Aula diskusi umum para kultivator XianStream.",
    order: 1,
    isLocked: false,
    adminOnly: false,
  },
  {
    slug: "pengumuman",
    name: "pengumuman",
    description: "Informasi resmi dan pembaruan terbaru dari Admin.",
    order: 2,
    isLocked: false,
    adminOnly: true,
  },
  {
    slug: "rekomendasi",
    name: "rekomendasi",
    description: "Berbagi rekomendasi donghua kultivasi terbaik.",
    order: 3,
    isLocked: false,
    adminOnly: false,
  },
];

export async function GET() {
  let channels = await prisma.chatChannel.findMany({
    orderBy: { order: "asc" },
  });

  // Auto-seed channel bawaan jika tabel ChatChannel di database masih kosong
  if (channels.length === 0) {
    await prisma.chatChannel.createMany({
      data: DEFAULT_CHANNELS,
      skipDuplicates: true,
    });
    channels = await prisma.chatChannel.findMany({
      orderBy: { order: "asc" },
    });
  }

  const [lockSetting, imageSetting] = await Promise.all([
    prisma.siteSetting.findUnique({ where: { key: "community_locked" } }),
    prisma.siteSetting.findUnique({ where: { key: "community_allow_images" } }),
  ]);

  return NextResponse.json({
    success: true,
    isCommunityLocked: lockSetting?.value === "true",
    allowImages: imageSetting?.value !== "false",
    channels,
  });
}

export async function PATCH(req: NextRequest) {
  const session = await auth();
  if (session?.user?.role !== "ADMIN") {
    return NextResponse.json({ success: false, error: "Forbidden" }, { status: 403 });
  }

  const body = await req.json();

  if (typeof body.isCommunityLocked === "boolean") {
    await prisma.siteSetting.upsert({
      where: { key: "community_locked" },
      update: { value: String(body.isCommunityLocked) },
      create: { key: "community_locked", value: String(body.isCommunityLocked) },
    });
  }

  if (typeof body.allowImages === "boolean") {
    await prisma.siteSetting.upsert({
      where: { key: "community_allow_images" },
      update: { value: String(body.allowImages) },
      create: { key: "community_allow_images", value: String(body.allowImages) },
    });
  }

  if (body.channelId && typeof body.isLocked === "boolean") {
    await prisma.chatChannel.update({
      where: { id: body.channelId },
      data: { isLocked: body.isLocked },
    });
  }

  return NextResponse.json({ success: true });
}
