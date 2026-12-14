import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { PrismaAdapter } from "@auth/prisma-adapter";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { authConfig } from "./auth.config";
import { ALL_BORDER_IDS } from "@/lib/borders";

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
});

function isAdminEmail(email?: string | null): boolean {
  if (!email || !process.env.ADMIN_EMAIL) return false;
  return email.trim().toLowerCase() === process.env.ADMIN_EMAIL.trim().toLowerCase();
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  adapter: PrismaAdapter(prisma),
  providers: [
    ...authConfig.providers,
    Credentials({
      name: "Credentials",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        const parsed = loginSchema.safeParse(credentials);
        if (!parsed.success) return null;

        const email = parsed.data.email.toLowerCase().trim();
        const user = await prisma.user.findUnique({ where: { email } });

        if (!user || !user.passwordHash || user.isSuspended) {
          return null;
        }

        const isPasswordValid = await bcrypt.compare(parsed.data.password, user.passwordHash);
        if (!isPasswordValid) return null;

        // Pastikan status ADMIN & seluruh border selalu aktif jika cocok dengan ADMIN_EMAIL
        const adminMatch = isAdminEmail(user.email);
        if (adminMatch && user.role !== "ADMIN") {
          const updated = await prisma.user.update({
            where: { id: user.id },
            data: {
              role: "ADMIN",
              ownedBorders: ALL_BORDER_IDS,
            },
          });
          return {
            id: updated.id,
            email: updated.email,
            name: updated.name,
            image: updated.image,
            role: updated.role,
            username: updated.username,
            activeBorder: updated.activeBorder,
            ownedBorders: updated.ownedBorders,
          };
        }

        return {
          id: user.id,
          email: user.email,
          name: user.name,
          image: user.image,
          role: user.role,
          username: user.username,
          activeBorder: user.activeBorder,
          ownedBorders: user.ownedBorders,
        };
      },
    }),
  ],
  events: {
    // Dijalankan otomatis saat user baru pertama kali mendaftar lewat Google OAuth
    async createUser({ user }) {
      const adminMatch = isAdminEmail(user.email);
      const baseSlug = (user.name || user.email?.split("@")[0] || "cultivator")
        .toLowerCase()
        .replace(/[^a-z0-9]/g, "")
        .slice(0, 12);
      const randomSuffix = Math.floor(100 + Math.random() * 900);

      await prisma.user.update({
        where: { id: user.id },
        data: {
          username: `${baseSlug}_${randomSuffix}`,
          role: adminMatch ? "ADMIN" : "USER",
          activeBorder: adminMatch ? "heavenly-sovereign" : "qi-condensation",
          ownedBorders: adminMatch ? ALL_BORDER_IDS : ["qi-condensation"],
        },
      });
    },
    // Pastikan setiap kali Admin login via Google, hak ADMIN & semua border sinkron
    async signIn({ user }) {
      if (user.id && isAdminEmail(user.email)) {
        await prisma.user.update({
          where: { id: user.id },
          data: {
            role: "ADMIN",
            ownedBorders: ALL_BORDER_IDS,
          },
        });
      }
    },
  },
});