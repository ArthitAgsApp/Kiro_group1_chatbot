/**
 * PATCH /api/users/:id — update user role/isActive (ADMIN only)
 */

import { requireSession } from "@/lib/auth/session";
import { requireRole } from "@/lib/auth/guards";
import { db } from "@/lib/db";
import { AppError, normalizeError, errorResponse } from "@/lib/errors";

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireSession();
    requireRole(user, "ADMIN");

    const { id } = await params;
    const body = await request.json();

    // Only allow updating role and isActive
    const updateData: Record<string, unknown> = {};
    if (body.role && ["ADMIN", "TECH_LEAD", "DEVELOPER"].includes(body.role)) {
      updateData.role = body.role;
    }
    if (typeof body.isActive === "boolean") {
      updateData.isActive = body.isActive;
    }

    if (Object.keys(updateData).length === 0) {
      throw new AppError("VALIDATION_ERROR", "No valid fields to update");
    }

    await db.user.update({ where: { id }, data: updateData });

    return Response.json({ success: true });
  } catch (err) {
    return errorResponse(normalizeError(err));
  }
}
