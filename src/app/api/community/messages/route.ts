import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";

const sendMessageSchema = z.object({
  channelId: z.string().min(1),
  content: z.string().max(1500).optional(),
  imageUrl: z.string().max(1500000).optional(),
  replyToId: z.string().optional().nullable(),
});

const editMessageSchema = z.object({
  messageId: z.string().min(1),
  content: z.string().min(1, "Pesan tidak boleh kosong").max(1500),
});

const MESSAGE_INCLUDE = {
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
  replyTo: {
    select: {
      id: true,
      content: true,
      imageUrl: true,
      isDeleted: true,
      user: {
        select: {
          name: true,
          username: true,
        },
      },
    },
  },
  reactions: {
    select: {
      userId: true,
      type: true,
    },
  },
} as const;

export async function GET(req: NextRequest) {
  const channelId = req.nextUrl.searchParams.get("channelId");
  if (!channelId) {
    return NextResponse.json({ success: false, error: "channelId wajib" }, { status: 400 });
  }

  const [messages, pinnedMessage] = await Promise.all([
    prisma.chatMessage.findMany({
      where: { channelId },
      orderBy: { createdAt: "asc" },
      take: 80,
      include: MESSAGE_INCLUDE,
    }),
    prisma.chatMessage.findFirst({
      where: { channelId, isPinned: true, isDeleted: false },
      orderBy: { updatedAt: "desc" },
      include: MESSAGE_INCLUDE,
    }),
  ]);

  return NextResponse.json({
    success: true,
    pinnedMessage,
    messages,
  });
}

export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json(
      { success: false, error: "Silakan login untuk mengirim pesan." },
      { status: 401 }
    );
  }

  const body = await req.json();
  const parsed = sendMessageSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { success: false, error: "Format pesan atau ukuran gambar terlalu besar." },
      { status: 400 }
    );
  }

  const content = parsed.data.content?.trim() || "";
  const imageUrl = parsed.data.imageUrl || null;
  if (!content && !imageUrl) {
    return NextResponse.json(
      { success: false, error: "Pesan atau gambar wajib diisi." },
      { status: 400 }
    );
  }

  const [user, channel, lockSetting, imageSetting] = await Promise.all([
    prisma.user.findUnique({ where: { id: session.user.id } }),
    prisma.chatChannel.findUnique({ where: { id: parsed.data.channelId } }),
    prisma.siteSetting.findUnique({ where: { key: "community_locked" } }),
    prisma.siteSetting.findUnique({ where: { key: "community_allow_images" } }),
  ]);

  if (!user || user.isSuspended || user.isChatMuted) {
    return NextResponse.json(
      { success: false, error: "Akses chat akun Anda sedang dibatasi." },
      { status: 403 }
    );
  }

  if (!channel) {
    return NextResponse.json({ success: false, error: "Channel tidak ditemukan" }, { status: 404 });
  }

  const isAdmin = user.role === "ADMIN";
  const isCommunityLocked = lockSetting?.value === "true";

  if (!isAdmin && (isCommunityLocked || channel.isLocked || channel.adminOnly)) {
    return NextResponse.json(
      { success: false, error: "Ruang chat ini sedang dikunci atau khusus Admin." },
      { status: 403 }
    );
  }

  if (!isAdmin && imageUrl && imageSetting?.value === "false") {
    return NextResponse.json(
      { success: false, error: "Pengiriman gambar sementara dinonaktifkan Admin." },
      { status: 403 }
    );
  }

  const created = await prisma.chatMessage.create({
    data: {
      channelId: channel.id,
      userId: user.id,
      content: content || null,
      imageUrl,
      replyToId: parsed.data.replyToId || null,
    },
    include: MESSAGE_INCLUDE,
  });

  // Kirim Notifikasi Otomatis (REPLY & MENTION @username)
  const recipientIds = new Set<string>();

  if (created.replyToId) {
    const parentMsg = await prisma.chatMessage.findUnique({
      where: { id: created.replyToId },
      select: { userId: true },
    });
    if (parentMsg && parentMsg.userId !== user.id) {
      recipientIds.add(parentMsg.userId);
      await prisma.notification.create({
        data: {
          recipientId: parentMsg.userId,
          actorId: user.id,
          type: "REPLY",
          channelId: channel.id,
          messageId: created.id,
        },
      });
    }
  }

  if (content) {
    const mentionMatches = Array.from(
      content.matchAll(/@([a-zA-Z0-9_]{3,20})/g)
    ).map((m) => m[1].toLowerCase());
    const uniqueUsernames = Array.from(new Set(mentionMatches));

    if (uniqueUsernames.length > 0) {
      const mentionedUsers = await prisma.user.findMany({
        where: {
          username: { in: uniqueUsernames },
          id: { not: user.id },
        },
        select: { id: true },
      });

      for (const targetUser of mentionedUsers) {
        if (!recipientIds.has(targetUser.id)) {
          recipientIds.add(targetUser.id);
          await prisma.notification.create({
            data: {
              recipientId: targetUser.id,
              actorId: user.id,
              type: "MENTION",
              channelId: channel.id,
              messageId: created.id,
            },
          });
        }
      }
    }
  }

  return NextResponse.json({ success: true, message: created }, { status: 201 });
}

export async function PATCH(req: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json();

  if (typeof body.isPinned === "boolean" && body.messageId) {
    if (session.user.role !== "ADMIN") {
      return NextResponse.json({ success: false, error: "Forbidden" }, { status: 403 });
    }
    const target = await prisma.chatMessage.findUnique({ where: { id: body.messageId } });
    if (!target) {
      return NextResponse.json({ success: false, error: "Pesan tidak ditemukan" }, { status: 404 });
    }

    if (body.isPinned) {
      await prisma.chatMessage.updateMany({
        where: { channelId: target.channelId, isPinned: true },
        data: { isPinned: false },
      });
    }

    const updated = await prisma.chatMessage.update({
      where: { id: body.messageId },
      data: { isPinned: body.isPinned },
      include: MESSAGE_INCLUDE,
    });
    return NextResponse.json({ success: true, message: updated });
  }

  const parsed = editMessageSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { success: false, error: parsed.error.issues[0]?.message || "Input tidak valid" },
      { status: 400 }
    );
  }

  const existing = await prisma.chatMessage.findUnique({
    where: { id: parsed.data.messageId },
  });
  if (!existing || existing.isDeleted) {
    return NextResponse.json({ success: false, error: "Pesan tidak ditemukan" }, { status: 404 });
  }

  if (existing.userId !== session.user.id) {
    return NextResponse.json(
      { success: false, error: "Anda hanya dapat mengedit pesan sendiri." },
      { status: 403 }
    );
  }

  const edited = await prisma.chatMessage.update({
    where: { id: existing.id },
    data: {
      content: parsed.data.content.trim(),
      isEdited: true,
    },
    include: MESSAGE_INCLUDE,
  });

  return NextResponse.json({ success: true, message: edited });
}

export async function DELETE(req: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
  }

  const messageId = req.nextUrl.searchParams.get("id");
  if (!messageId) {
    return NextResponse.json({ success: false, error: "ID pesan wajib" }, { status: 400 });
  }

  const target = await prisma.chatMessage.findUnique({ where: { id: messageId } });
  if (!target) {
    return NextResponse.json({ success: false, error: "Pesan tidak ditemukan" }, { status: 404 });
  }

  if (target.userId !== session.user.id && session.user.role !== "ADMIN") {
    return NextResponse.json({ success: false, error: "Forbidden" }, { status: 403 });
  }

  await prisma.chatMessage.update({
    where: { id: messageId },
    data: {
      isDeleted: true,
      isPinned: false,
      content: null,
      imageUrl: null,
    },
  });

  return NextResponse.json({ success: true });
}