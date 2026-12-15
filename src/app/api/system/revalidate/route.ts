import { NextRequest, NextResponse } from "next/server";
import { purgeStaleCaches } from "@/lib/cache-manager";

export const dynamic = "force-dynamic";

function isAuthorizedRequest(request: NextRequest): boolean {
  const configuredSecret = process.env.REVALIDATE_SECRET;
  if (!configuredSecret) {
    return true;
  }

  const headerSecret = request.headers.get("x-revalidate-secret");
  const querySecret = request.nextUrl.searchParams.get("secret");
  return headerSecret === configuredSecret || querySecret === configuredSecret;
}

export async function POST(request: NextRequest) {
  if (!isAuthorizedRequest(request)) {
    return NextResponse.json(
      { ok: false, error: "Unauthorized" },
      { status: 401 }
    );
  }

  try {
    let body: { slug?: string; forceAll?: boolean } = {};
    try {
      body = (await request.json()) as { slug?: string; forceAll?: boolean };
    } catch {
      body = {};
    }

    const slug =
      typeof body.slug === "string" && body.slug.trim()
        ? body.slug.trim()
        : request.nextUrl.searchParams.get("slug") || undefined;

    const forceAll =
      typeof body.forceAll === "boolean" ? body.forceAll : !slug;

    const result = await purgeStaleCaches({ forceAll, slug });

    return NextResponse.json(
      {
        ok: true,
        ...result,
      },
      {
        status: 200,
        headers: {
          "Cache-Control": "no-store, max-age=0",
        },
      }
    );
  } catch (error) {
    console.error("[API revalidate] Gagal memperbarui cache:", error);
    return NextResponse.json(
      { ok: false, error: "Gagal membersihkan cache" },
      { status: 500 }
    );
  }
}

export async function GET(request: NextRequest) {
  return POST(request);
}
