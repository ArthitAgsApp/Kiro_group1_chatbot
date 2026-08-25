/**
 * GET /api/users — list all users (ADMIN only)
 */

import { requireSession } from "@/lib/auth/session";
import { requireRole } from "@/lib/auth/guards";
import { db } from "@/lib/db";
import { normalizeError, errorResponse } from "@/lib/errors";

export async function GET() {
  try {
    const user = await requireSession();
    requireRole(user, "ADMIN");

    const users = await db.user.findMany({
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        isActive: true,
        createdAt: true,
        _count: { select: { sessions: true } },
      },
    });

    return Response.json(users.map((u) => ({
      id: u.id,
      name: u.name,
      email: u.email,
      role: u.role,
      isActive: u.isActive,
      createdAt: u.createdAt.toISOString(),
      activeSessions: u._count.sessions,
    })));
  } catch (err) {
    return errorResponse(normalizeError(err));
  }
}
