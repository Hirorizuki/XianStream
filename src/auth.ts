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
  session: { strategy: "jwt" },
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
  callbacks: {
    ...authConfig.callbacks,
    async jwt({ token, user, trigger, session }) {
      const now = Date.now();
      let shouldSyncDb = false;

      if (user?.id) {
        token.id = user.id;
        shouldSyncDb = true;
      }

      if (trigger === "update" && session) {
        if (session.name !== undefined) token.name = session.name;
        if (session.username !== undefined) token.username = session.username;
        if (session.image !== undefined) token.picture = session.image;
        if (session.activeBorder !== undefined) token.activeBorder = session.activeBorder;
        if (session.ownedBorders !== undefined) token.ownedBorders = session.ownedBorders;
        token.lastDbSync = now;
      }

      // Sinkronkan DB hanya saat login pertama atau maksimal setiap 5 menit sekali
      const lastSync = (token.lastDbSync as number) || 0;
      if (token.id && (shouldSyncDb || now - lastSync > 5 * 60 * 1000)) {
        const dbUser = await prisma.user.findUnique({
          where: { id: token.id as string },
          select: {
            role: true,
            username: true,
            name: true,
            image: true,
            activeBorder: true,
            ownedBorders: true,
            email: true,
          },
        });

        if (dbUser) {
          const adminMatch = isAdminEmail(dbUser.email);
          if (adminMatch && dbUser.role !== "ADMIN") {
            const promoted = await prisma.user.update({
              where: { id: token.id as string },
              data: {
                role: "ADMIN",
                ownedBorders: ALL_BORDER_IDS,
              },
            });
            token.role = promoted.role;
            token.ownedBorders = promoted.ownedBorders;
          } else {
            token.role = dbUser.role;
            token.ownedBorders = adminMatch ? ALL_BORDER_IDS : dbUser.ownedBorders;
          }

          token.username = dbUser.username;
          token.name = dbUser.name;
          token.picture = dbUser.image;
          token.activeBorder = dbUser.activeBorder;
          token.lastDbSync = now;
        }
      }

      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        const rawBorder = token.activeBorder as string | undefined;
        const validBorder =
          rawBorder && ALL_BORDER_IDS.includes(rawBorder as (typeof ALL_BORDER_IDS)[number])
            ? rawBorder
            : "qi-condensation";

        session.user.id = (token.id as string) || "";
        session.user.role = (
          token.role === "ADMIN" ? "ADMIN" : "USER"
        ) as typeof session.user.role;
        session.user.username = (token.username as string) || null;
        session.user.activeBorder = validBorder as typeof session.user.activeBorder;
        session.user.ownedBorders = (
          Array.isArray(token.ownedBorders) ? token.ownedBorders : ["qi-condensation"]
        ) as typeof session.user.ownedBorders;
      }
      return session;
    },
  },
  events: {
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
