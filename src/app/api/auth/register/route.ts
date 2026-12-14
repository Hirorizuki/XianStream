import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { ALL_BORDER_IDS } from "@/lib/borders";

const registerSchema = z.object({
  name: z.string().min(2, "Nama minimal 2 karakter").max(32, "Nama maksimal 32 karakter"),
  username: z
    .string()
    .min(3, "Username minimal 3 karakter")
    .max(20, "Username maksimal 20 karakter")
    .regex(/^[a-zA-Z0-9_]+$/, "Username hanya boleh huruf, angka, dan underscore"),
  email: z.string().email("Format email tidak valid"),
  password: z.string().min(6, "Password minimal 6 karakter"),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = registerSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: parsed.error.issues[0]?.message || "Input tidak valid" },
        { status: 400 }
      );
    }

    const email = parsed.data.email.toLowerCase().trim();
    const username = parsed.data.username.toLowerCase().trim();

    const existingEmail = await prisma.user.findUnique({ where: { email } });
    if (existingEmail) {
      return NextResponse.json(
        { success: false, error: "Email sudah terdaftar. Silakan login." },
        { status: 409 }
      );
    }

    const existingUsername = await prisma.user.findUnique({ where: { username } });
    if (existingUsername) {
      return NextResponse.json(
        { success: false, error: "Username sudah dipakai pengguna lain." },
        { status: 409 }
      );
    }

    const passwordHash = await bcrypt.hash(parsed.data.password, 12);
    const isAdmin =
      !!process.env.ADMIN_EMAIL &&
      email === process.env.ADMIN_EMAIL.trim().toLowerCase();

    const user = await prisma.user.create({
      data: {
        name: parsed.data.name.trim(),
        username,
        email,
        passwordHash,
        role: isAdmin ? "ADMIN" : "USER",
        activeBorder: isAdmin ? "heavenly-sovereign" : "qi-condensation",
        ownedBorders: isAdmin ? ALL_BORDER_IDS : ["qi-condensation"],
      },
      select: {
        id: true,
        name: true,
        username: true,
        email: true,
        role: true,
      },
    });

    return NextResponse.json({ success: true, user }, { status: 201 });
  } catch (err) {
    console.error("[Register Error]:", err);
    return NextResponse.json(
      { success: false, error: "Gagal mendaftarkan akun." },
      { status: 500 }
    );
  }
}