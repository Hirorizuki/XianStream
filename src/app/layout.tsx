import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { SessionProvider } from "next-auth/react";
import { auth } from "@/auth";
import { InstallAppPrompt } from "@/components/layout/InstallAppPrompt";

const inter = Inter({
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "XianStream - Nonton Donghua Sub Indo",
    template: "%s | XianStream",
  },
  description:
    "Platform streaming donghua subtitle Indonesia gratis, ringan, dan bebas iklan mengganggu.",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "XianStream",
  },
};

export const viewport: Viewport = {
  themeColor: "#09090B",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const session = await auth();

  return (
    <html lang="id" className="dark">
      <body
        className={`${inter.className} min-h-screen bg-[#09090B] text-zinc-100 antialiased selection:bg-violet-600 selection:text-white`}
      >
        <SessionProvider session={session}>
          {children}
          <InstallAppPrompt />
        </SessionProvider>
      </body>
    </html>
  );
}
