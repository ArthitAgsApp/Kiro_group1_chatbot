/**
 * GET /api/health — liveness + readiness
 * ห้ามเปิดเผยรายละเอียดภายใน (version, connection string)
 */

import { db } from "@/lib/db";

export async function GET() {
  const checks: Record<string, string> = {};

  // PostgreSQL check
  try {
    await db.$queryRaw`SELECT 1`;
    checks.database = "ok";
  } catch {
    checks.database = "error";
  }

  const healthy = Object.values(checks).every((v) => v === "ok");

  return Response.json(
    {
      status: healthy ? "healthy" : "degraded",
      checks,
      timestamp: new Date().toISOString(),
    },
    { status: healthy ? 200 : 503 }
  );
}
