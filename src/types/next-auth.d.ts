import { DefaultSession } from "next-auth";

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      role: "USER" | "ADMIN";
      username: string | null;
      activeBorder: string;
      ownedBorders: string[];
    } & DefaultSession["user"];
  }

  interface User {
    role?: "USER" | "ADMIN";
    username?: string | null;
    activeBorder?: string;
    ownedBorders?: string[];
  }
}