import type { NextAuthConfig } from "next-auth";
import Google from "next-auth/providers/google";

export const authConfig = {
  pages: {
    signIn: "/login",
    error: "/login",
  },
  session: {
    strategy: "jwt",
  },
  providers: [
    Google({
      clientId: process.env.GOOGLE_CLIENT_ID!,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
      allowDangerousEmailAccountLinking: true, // Menghubungkan akun jika email Google sama dengan email terdaftar
    }),
  ],
  callbacks: {
    async jwt({ token, user, trigger, session }) {
      if (user) {
        token.id = user.id;
        token.role = user.role || "USER";
        token.username = user.username || null;
        token.activeBorder = user.activeBorder || "qi-condensation";
        token.ownedBorders = user.ownedBorders || ["qi-condensation"];
      }

      // Sinkronisasi langsung saat user mengedit nama, foto profil, atau border
      if (trigger === "update" && session) {
        if (session.name !== undefined) token.name = session.name;
        if (session.username !== undefined) token.username = session.username;
        if (session.image !== undefined) token.picture = session.image;
        if (session.activeBorder !== undefined) token.activeBorder = session.activeBorder;
        if (session.ownedBorders !== undefined) token.ownedBorders = session.ownedBorders;
      }

      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = token.id as string;
        session.user.role = (token.role as "USER" | "ADMIN") || "USER";
        session.user.username = (token.username as string | null) || null;
        session.user.activeBorder = (token.activeBorder as string) || "qi-condensation";
        session.user.ownedBorders = (token.ownedBorders as string[]) || ["qi-condensation"];
      }
      return session;
    },
  },
} satisfies NextAuthConfig;