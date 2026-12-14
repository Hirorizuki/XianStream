import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";

const reactSchema = z.object({
  messageId: z.string().min(1),
  type: z.enum(["LIKE", "DISLIKE"]),
});

export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json(
      { success: false, error: "Login untuk memberi reaksi." },
      { status: 401 }
    );
  }

  const body = await req.json();
  const parsed = reactSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ success: false, error: "Input tidak valid" }, { status: 400 });
  }

  const { messageId, type } = parsed.data;
  const userId = session.user.id;

  const existing = await prisma.chatReaction.findUnique({
    where: {
      messageId_userId: { messageId, userId },
    },
  });

  if (existing) {
    if (existing.type === type) {
      await prisma.chatReaction.delete({ where: { id: existing.id } });
    } else {
      await prisma.chatReaction.update({
        where: { id: existing.id },
        data: { type },
      });
    }
  } else {
    await prisma.chatReaction.create({
      data: { messageId, userId, type },
    });
  }

  // Kelola notifikasi Like / Dislike
  const targetMessage = await prisma.chatMessage.findUnique({
    where: { id: messageId },
    select: { userId: true, channelId: true },
  });

  if (targetMessage && targetMessage.userId !== userId) {
    await prisma.notification.deleteMany({
      where: {
        messageId,
        actorId: userId,
        type: { in: ["LIKE", "DISLIKE"] },
      },
    });

    if (!existing || existing.type !== type) {
      await prisma.notification.create({
        data: {
          recipientId: targetMessage.userId,
          actorId: userId,
          type,
          channelId: targetMessage.channelId,
          messageId,
        },
      });
    }
  }

  const reactions = await prisma.chatReaction.findMany({
    where: { messageId },
    select: { userId: true, type: true },
  });

  return NextResponse.json({ success: true, reactions });
}