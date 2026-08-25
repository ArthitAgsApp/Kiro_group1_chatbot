/**
 * PATCH /api/system-prompts/:id — update prompt
 * DELETE /api/system-prompts/:id — delete prompt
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
    requireRole(user, "TECH_LEAD");

    const { id } = await params;
    const body = await request.json();

    // I6: check active count if activating
    if (body.isActive === true) {
      const activeCount = await db.systemPrompt.count({
        where: { isActive: true, id: { not: id } },
      });
      if (activeCount >= 5) {
        throw new AppError("VALIDATION_ERROR", "Maximum 5 active prompts allowed");
      }
    }

    await db.systemPrompt.update({
      where: { id },
      data: body,
    });

    return Response.json({ success: true });
  } catch (err) {
    return errorResponse(normalizeError(err));
  }
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireSession();
    requireRole(user, "TECH_LEAD");

    const { id } = await params;
    await db.systemPrompt.delete({ where: { id } });

    return new Response(null, { status: 204 });
  } catch (err) {
    return errorResponse(normalizeError(err));
  }
}
