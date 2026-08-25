/**
 * C2 — Route-level RBAC middleware (ชั้นที่ 1 ของ defense in depth)
 *
 * map role → route ตาม api-spec:
 * - /api/auth/*       → public
 * - /api/health       → public
 * - /api/chat         → DEVELOPER+
 * - /api/conversations → DEVELOPER+
 * - /api/models GET   → DEVELOPER+
 * - /api/models PATCH → ADMIN
 * - /api/system-prompts → ADMIN, TECH_LEAD
 * - /api/users        → ADMIN
 * - /api/audit        → ADMIN
 * - /login            → public
 * - everything else   → require session
 */

import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { getToken } from "next-auth/jwt";

// Routes that don't require authentication
const PUBLIC_PATHS = [
  "/api/auth",
  "/api/health",
  "/login",
];

// Admin-only API routes (prefix match)
const ADMIN_PATHS = [
  "/api/users",
  "/api/audit",
];

// ADMIN + TECH_LEAD routes
const LEAD_PATHS = [
  "/api/system-prompts",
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

  // Get session token
  const token = await getToken({
    req: request,
    secret: process.env.NEXTAUTH_SECRET,
  });

  // No session → redirect to login (pages) or 401 (API)
  if (!token) {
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

  // Check isActive (invariant I5 — first line of defense, service layer also checks)
  if (token.isActive === false) {
    if (pathname.startsWith("/api/")) {
      return NextResponse.json(
        { error: { code: "FORBIDDEN", message: "Account is deactivated" } },
        { status: 403 }
      );
    }
    return NextResponse.redirect(new URL("/login", request.url));
  }

  const role = (token.role as string) || "DEVELOPER";

  // Admin-only routes
  if (ADMIN_PATHS.some((p) => pathname.startsWith(p))) {
    if (role !== "ADMIN") {
      if (pathname.startsWith("/api/")) {
        return NextResponse.json(
          { error: { code: "FORBIDDEN", message: "Insufficient permissions" } },
          { status: 403 }
        );
      }
      return NextResponse.redirect(new URL("/", request.url));
    }
  }

  // PATCH /api/models → ADMIN only
  if (pathname.startsWith("/api/models") && request.method === "PATCH") {
    if (role !== "ADMIN") {
      return NextResponse.json(
        { error: { code: "FORBIDDEN", message: "Insufficient permissions" } },
        { status: 403 }
      );
    }
  }

  // ADMIN + TECH_LEAD routes
  if (LEAD_PATHS.some((p) => pathname.startsWith(p))) {
    if (role !== "ADMIN" && role !== "TECH_LEAD") {
      if (pathname.startsWith("/api/")) {
        return NextResponse.json(
          { error: { code: "FORBIDDEN", message: "Insufficient permissions" } },
          { status: 403 }
        );
      }
      return NextResponse.redirect(new URL("/", request.url));
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    // Match all paths except static files and _next
    "/((?!_next/static|_next/image|favicon.ico).*)",
  ],
};
