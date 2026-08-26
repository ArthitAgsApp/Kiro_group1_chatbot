/**
 * GET /api/usage — usage statistics (ADMIN only)
 * Aggregates from AuditLog: total requests, tokens, per-model breakdown
 */

import { requireSession } from "@/lib/auth/session";
import { requireRole } from "@/lib/auth/guards";
import { db } from "@/lib/db";
import { normalizeError, errorResponse } from "@/lib/errors";

export async function GET(request: Request) {
  try {
    const user = await requireSession();
    requireRole(user, "ADMIN");

    const url = new URL(request.url);
    const days = parseInt(url.searchParams.get("days") || "30");

    const since = new Date();
    since.setDate(since.getDate() - days);

    // Total requests + tokens
    const totals = await db.auditLog.aggregate({
      where: {
        action: "chat.send",
        result: "success",
        createdAt: { gte: since },
      },
      _count: true,
      _sum: { tokenCount: true },
    });

    // Per-model breakdown
    const byModel = await db.auditLog.groupBy({
      by: ["model"],
      where: {
        action: "chat.send",
        result: "success",
        createdAt: { gte: since },
        model: { not: null },
      },
      _count: true,
      _sum: { tokenCount: true },
    });

    // Per-day trend (last N days)
    const dailyRaw = await db.auditLog.findMany({
      where: {
        action: "chat.send",
        result: "success",
        createdAt: { gte: since },
      },
      select: { createdAt: true, tokenCount: true },
      orderBy: { createdAt: "asc" },
    });

    // Aggregate by date
    const daily: Record<string, { requests: number; tokens: number }> = {};
    for (const row of dailyRaw) {
      const date = row.createdAt.toISOString().split("T")[0];
      if (!daily[date]) daily[date] = { requests: 0, tokens: 0 };
      daily[date].requests++;
      daily[date].tokens += row.tokenCount || 0;
    }

    // Blocked/rate-limited counts
    const blocked = await db.auditLog.count({
      where: { action: "chat.send", result: "blocked", createdAt: { gte: since } },
    });
    const rateLimited = await db.auditLog.count({
      where: { action: "chat.send", result: "rate_limited", createdAt: { gte: since } },
    });

    // Unique users
    const uniqueUsers = await db.auditLog.findMany({
      where: { action: "chat.send", createdAt: { gte: since }, userId: { not: null } },
      distinct: ["userId"],
      select: { userId: true },
    });

    return Response.json({
      period: { days, since: since.toISOString() },
      totals: {
        requests: totals._count,
        tokens: totals._sum.tokenCount || 0,
        blocked,
        rateLimited,
        uniqueUsers: uniqueUsers.length,
      },
      byModel: byModel.map((m) => ({
        model: m.model,
        requests: m._count,
        tokens: m._sum.tokenCount || 0,
      })),
      daily: Object.entries(daily).map(([date, data]) => ({
        date,
        ...data,
      })),
    });
  } catch (err) {
    return errorResponse(normalizeError(err));
  }
}
