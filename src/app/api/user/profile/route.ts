import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { ALL_BORDER_IDS } from "@/lib/borders";

const updateProfileSchema = z.object({
  name: z.string().min(2).max(32).optional(),
  username: z
    .string()
    .min(3)
    .max(20)
    .regex(/^[a-zA-Z0-9_]+$/)
    .optional(),
  bio: z.string().max(160).optional(),
  image: z.string().max(350000).optional(), // Data URL WebP 256x256 atau URL HTTPS
  activeBorder: z.string().optional(),
});

export async function PATCH(req: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json();
    const parsed = updateProfileSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: "Data profil tidak valid." },
        { status: 400 }
      );
    }

    const currentUser = await prisma.user.findUnique({
      where: { id: session.user.id },
    });
    if (!currentUser) {
      return NextResponse.json({ success: false, error: "User tidak ditemukan" }, { status: 404 });
    }

    // Cek ketersediaan username jika diubah
    if (parsed.data.username) {
      const normalizedUsername = parsed.data.username.toLowerCase().trim();
      if (normalizedUsername !== currentUser.username) {
        const taken = await prisma.user.findUnique({
          where: { username: normalizedUsername },
        });
        if (taken) {
          return NextResponse.json(
            { success: false, error: "Username sudah digunakan akun lain." },
            { status: 409 }
          );
        }
      }
    }

    // Validasi kepemilikan border (Admin boleh pakai semua)
    let nextBorder = currentUser.activeBorder;
    if (parsed.data.activeBorder) {
      const allowedBorders =
        currentUser.role === "ADMIN" ? ALL_BORDER_IDS : currentUser.ownedBorders;
      if (!allowedBorders.includes(parsed.data.activeBorder)) {
        return NextResponse.json(
          { success: false, error: "Border ini terkunci untuk akun Anda." },
          { status: 403 }
        );
      }
      nextBorder = parsed.data.activeBorder;
    }

    const updated = await prisma.user.update({
      where: { id: currentUser.id },
      data: {
        name: parsed.data.name?.trim() ?? currentUser.name,
        username: parsed.data.username?.toLowerCase().trim() ?? currentUser.username,
        bio: parsed.data.bio !== undefined ? parsed.data.bio.trim() : currentUser.bio,
        image: parsed.data.image ?? currentUser.image,
        activeBorder: nextBorder,
      },
      select: {
        id: true,
        name: true,
        username: true,
        image: true,
        bio: true,
        role: true,
        activeBorder: true,
        ownedBorders: true,
      },
    });

    return NextResponse.json({ success: true, user: updated });
  } catch (err) {
    console.error("[Update Profile Error]:", err);
    return NextResponse.json(
      { success: false, error: "Gagal memperbarui profil." },
      { status: 500 }
    );
  }
}