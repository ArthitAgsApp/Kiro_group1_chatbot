/**
 * POST /api/users/me/acknowledge-policy — record policy acknowledgement
 */

import { requireSession } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { writeAuditLog } from "@/lib/services/audit/logger";
import { normalizeError, errorResponse } from "@/lib/errors";

export async function POST() {
  try {
    const user = await requireSession();

    await db.user.update({
      where: { id: user.id },
      data: { policyAcknowledgedAt: new Date() },
    });

    await writeAuditLog({
      userId: user.id,
      action: "policy.acknowledge",
      result: "success",
    });

    return Response.json({ acknowledged: true });
  } catch (err) {
    return errorResponse(normalizeError(err));
  }
}
