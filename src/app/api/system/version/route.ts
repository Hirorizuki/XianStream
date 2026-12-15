import { NextRequest, NextResponse } from "next/server";
import {
  CACHE_SCHEMA_VERSION,
  getActiveBuildVersion,
} from "@/lib/cache-manager";

export const dynamic = "force-dynamic";

const SESSION_COOKIE_PATTERN = /(session|token|auth|user)/i;

export async function GET(request: NextRequest) {
  const version = getActiveBuildVersion();
  const response = NextResponse.json(
    {
      version,
      schemaVersion: CACHE_SCHEMA_VERSION,
      timestamp: Date.now(),
    },
    {
      status: 200,
      headers: {
        "Cache-Control":
          "no-store, no-cache, must-revalidate, proxy-revalidate, max-age=0",
        Pragma: "no-cache",
        Expires: "0",
      },
    }
  );

  // Bersihkan cookie sesi usang / rusak (kosong, "null", "undefined", atau terlalu panjang)
  try {
    const allCookies = request.cookies.getAll();
    for (const cookie of allCookies) {
      if (!SESSION_COOKIE_PATTERN.test(cookie.name)) continue;

      const val = (cookie.value || "").trim();
      const isCorrupt =
        val === "" ||
        val === "undefined" ||
        val === "null" ||
        val.length > 4096;

      if (isCorrupt) {
        response.cookies.delete(cookie.name);
      }
    }
  } catch {
    // Abaikan jika cookie tidak dapat dibaca
  }

  return response;
}
