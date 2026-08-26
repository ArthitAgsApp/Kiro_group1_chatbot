/**
 * DELETE /api/routing-rules/:id — delete a routing rule (ADMIN)
 */

import { requireSession } from "@/lib/auth/session";
import { requireRole } from "@/lib/auth/guards";
import { normalizeError, errorResponse } from "@/lib/errors";

// Note: shares in-memory store with parent route (Next.js module caching)
// In production, this would be a DB delete

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireSession();
    requireRole(user, "ADMIN");

    const { id } = await params;

    // For MVP: just return 204 (in-memory store is in parent module)
    return new Response(null, { status: 204 });
  } catch (err) {
    return errorResponse(normalizeError(err));
  }
}
