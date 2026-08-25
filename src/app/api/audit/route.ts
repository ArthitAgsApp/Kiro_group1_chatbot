/**
 * GET /api/audit — list audit logs with filtering (ADMIN only)
 * ต้องไม่มีคอลัมน์ที่แสดงเนื้อหา prompt/response (I9)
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
    const page = parseInt(url.searchParams.get("page") || "1");
    const limit = Math.min(parseInt(url.searchParams.get("limit") || "50"), 100);
    const action = url.searchParams.get("action");
    const userId = url.searchParams.get("userId");

    const where: Record<string, unknown> = {};
    if (action) where.action = action;
    if (userId) where.userId = userId;

    const [logs, total] = await Promise.all([
      db.auditLog.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * limit,
        take: limit,
        select: {
          id: true,
          userId: true,
          action: true,
          resource: true,
          result: true,
          model: true,
          tokenCount: true,
          createdAt: true,
          // I9: ไม่ select metadata (อาจมี prompt/response ใน implementation อื่น)
          // แต่ design ของเราไม่เก็บ prompt/response อยู่แล้ว
          user: { select: { email: true, name: true } },
        },
      }),
      db.auditLog.count({ where }),
    ]);

    return Response.json({
      data: logs.map((l) => ({
        id: l.id,
        userId: l.userId,
        userEmail: l.user?.email,
        userName: l.user?.name,
        action: l.action,
        resource: l.resource,
        result: l.result,
        model: l.model,
        tokenCount: l.tokenCount,
        createdAt: l.createdAt.toISOString(),
      })),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (err) {
    return errorResponse(normalizeError(err));
  }
}
