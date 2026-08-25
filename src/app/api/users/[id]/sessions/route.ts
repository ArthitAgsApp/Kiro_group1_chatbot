/**
 * DELETE /api/users/:id/sessions — revoke all sessions (ADMIN only)
 * Invariant I4: next request will be unauthenticated
 */

import { requireSession } from "@/lib/auth/session";
import { requireRole } from "@/lib/auth/guards";
import { db } from "@/lib/db";
import { normalizeError, errorResponse } from "@/lib/errors";

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireSession();
    requireRole(user, "ADMIN");

    const { id } = await params;

    await db.session.deleteMany({ where: { userId: id } });

    return new Response(null, { status: 204 });
  } catch (err) {
    return errorResponse(normalizeError(err));
  }
}
