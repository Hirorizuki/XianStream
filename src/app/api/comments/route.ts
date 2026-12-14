import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";

const createCommentSchema = z.object({
  episodeId: z.string().min(1),
  content: z.string().min(1, "Komentar tidak boleh kosong").max(1000, "Maksimal 1000 karakter"),
});

export async function GET(req: NextRequest) {
  const episodeId = req.nextUrl.searchParams.get("episodeId");
  if (!episodeId) {
    return NextResponse.json({ success: false, error: "episodeId wajib" }, { status: 400 });
  }

  const comments = await prisma.episodeComment.findMany({
    where: { episodeId },
    orderBy: { createdAt: "desc" },
    take: 50,
    include: {
      user: {
        select: {
          id: true,
          name: true,
          username: true,
          image: true,
          role: true,
          activeBorder: true,
        },
      },
    },
  });

  return NextResponse.json({ success: true, data: comments });
}

export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json(
      { success: false, error: "Silakan login untuk berkomentar." },
      { status: 401 }
    );
  }

  const body = await req.json();
  const parsed = createCommentSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { success: false, error: parsed.error.issues[0]?.message || "Input tidak valid" },
      { status: 400 }
    );
  }

  const user = await prisma.user.findUnique({ where: { id: session.user.id } });
  if (!user || user.isSuspended) {
    return NextResponse.json({ success: false, error: "Akun dibatasi." }, { status: 403 });
  }

  const comment = await prisma.episodeComment.create({
    data: {
      episodeId: parsed.data.episodeId,
      userId: user.id,
      content: parsed.data.content.trim(),
    },
    include: {
      user: {
        select: {
          id: true,
          name: true,
          username: true,
          image: true,
          role: true,
          activeBorder: true,
        },
      },
    },
  });

  return NextResponse.json({ success: true, data: comment }, { status: 201 });
}

export async function DELETE(req: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
  }

  const commentId = req.nextUrl.searchParams.get("id");
  if (!commentId) {
    return NextResponse.json({ success: false, error: "ID komentar wajib" }, { status: 400 });
  }

  const target = await prisma.episodeComment.findUnique({ where: { id: commentId } });
  if (!target) {
    return NextResponse.json({ success: false, error: "Komentar tidak ditemukan" }, { status: 404 });
  }

  if (target.userId !== session.user.id && session.user.role !== "ADMIN") {
    return NextResponse.json({ success: false, error: "Forbidden" }, { status: 403 });
  }

  await prisma.episodeComment.delete({ where: { id: commentId } });
  return NextResponse.json({ success: true });
}