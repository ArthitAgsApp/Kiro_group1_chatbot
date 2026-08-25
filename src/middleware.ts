/**
 * C2 — Route-level protection middleware
 *
 * Note: เราใช้ database session (ไม่ใช่ JWT) ดังนั้น getToken() จะได้ null เสมอ
 * Middleware ทำได้แค่เช็คว่ามี session cookie หรือไม่ (first line of defense)
 * การตรวจ role/isActive จริง ๆ ทำที่ service layer (guards.ts) ผ่าน getServerSession
 *
 * RBAC map (enforced at service layer, not middleware — because middleware
 * can't read DB in Edge runtime):
 * - /api/models PATCH → ADMIN
 * - /api/system-prompts → ADMIN, TECH_LEAD
 * - /api/users → ADMIN
 * - /api/audit → ADMIN
 */

import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

// Routes that don't require authentication
const PUBLIC_PATHS = [
  "/api/auth",
  "/api/health",
  "/login",
  "/_next",
  "/favicon.ico",
];

function isPublic(pathname: string): boolean {
  return PUBLIC_PATHS.some((p) => pathname.startsWith(p));
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Public routes — no auth needed
  if (isPublic(pathname)) {
    return NextResponse.next();
  }

  // Check for session cookie (database session strategy)
  // Cookie name: "next-auth.session-token" (http) or "__Secure-next-auth.session-token" (https)
  const sessionCookie =
    request.cookies.get("next-auth.session-token") ||
    request.cookies.get("__Secure-next-auth.session-token");

  // No session cookie → redirect to login (pages) or 401 (API)
  if (!sessionCookie?.value) {
    if (pathname.startsWith("/api/")) {
      return NextResponse.json(
        { error: { code: "UNAUTHORIZED", message: "Authentication required" } },
        { status: 401 }
      );
    }
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("callbackUrl", request.url);
    return NextResponse.redirect(loginUrl);
  }

  // Session cookie exists → allow through
  // Role/isActive checks happen at the service layer via requireSession() + guards.ts
  return NextResponse.next();
}

export const config = {
  matcher: [
    // Match all paths except static files
    "/((?!_next/static|_next/image|favicon.ico).*)",
  ],
};
