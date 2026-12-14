import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";

const reportSchema = z.object({
  episodeId: z.string().min(1),
  serverName: z.string().min(1).max(100),
  note: z.string().max(300).optional(),
});

export async function POST(req: NextRequest) {
  const body = await req.json();
  const parsed = reportSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ success: false, error: "Data laporan tidak valid" }, { status: 400 });
  }

  await prisma.brokenReport.create({
    data: {
      episodeId: parsed.data.episodeId,
      serverName: parsed.data.serverName,
      note: parsed.data.note || null,
    },
  });

  return NextResponse.json({ success: true });
}