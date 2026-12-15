import { NextRequest, NextResponse } from "next/server";

const BLOCKED_HOSTS = /^(localhost|127\.0\.0\.1|0\.0\.0\.0|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|172\.(1[6-9]|2\d|3[0-1])\.\d+\.\d+|169\.254\.\d+\.\d+)$/i;

export async function GET(req: NextRequest) {
  const rawUrl = req.nextUrl.searchParams.get("url");

  if (!rawUrl) {
    return NextResponse.json(
      { error: "Parameter url wajib diisi" },
      { status: 400 }
    );
  }

  let targetUrl: URL;
  try {
    targetUrl = new URL(rawUrl);
  } catch {
    return NextResponse.json(
      { error: "Format URL tidak valid" },
      { status: 400 }
    );
  }

  if (
    !["http:", "https:"].includes(targetUrl.protocol) ||
    BLOCKED_HOSTS.test(targetUrl.hostname)
  ) {
    return NextResponse.json(
      { error: "Host gambar tidak diizinkan" },
      { status: 403 }
    );
  }

  try {
    const upstream = await fetch(targetUrl.toString(), {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36",
        Accept:
          "image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8",
        "Accept-Language": "id-ID,id;q=0.9,en-US;q=0.8,en;q=0.7",
        Referer: `${targetUrl.origin}/`,
      },
      redirect: "follow",
      signal: AbortSignal.timeout(12000),
    });

    if (!upstream.ok) {
      return new NextResponse(`Upstream image error: ${upstream.status}`, {
        status: upstream.status,
      });
    }

    const contentType =
      upstream.headers.get("content-type") || "image/jpeg";

    if (!contentType.startsWith("image/")) {
      return NextResponse.json(
        { error: "Respons bukan file gambar" },
        { status: 415 }
      );
    }

    const buffer = await upstream.arrayBuffer();

    return new NextResponse(buffer, {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Cache-Control":
          "public, max-age=86400, s-maxage=604800, stale-while-revalidate=86400",
      },
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Gagal memuat gambar";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
