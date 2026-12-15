import { NextRequest, NextResponse } from "next/server";

export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  const hasSessionCookie = req.cookies
    .getAll()
    .some(
      (cookie) =>
        cookie.name.startsWith("__Secure-authjs.session-token") ||
        cookie.name.startsWith("authjs.session-token")
    );

  if (!hasSessionCookie) {
    const loginUrl = new URL("/login", req.url);
    loginUrl.searchParams.set("callbackUrl", pathname);
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/admin/:path*", "/profile/:path*"],
};
