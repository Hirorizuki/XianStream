import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";

export async function POST(req: NextRequest) {
  const session = await auth();
  if (session?.user?.role !== "ADMIN") {
    return NextResponse.json({ success: false, error: "Forbidden" }, { status: 403 });
  }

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

  return NextResponse.json({ success: false, error: "Aksi tidak dikenal" }, { status: 400 });
}