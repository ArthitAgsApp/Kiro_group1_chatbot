/**
 * POST /api/audit/purge — delete audit logs older than retention period (ADMIN only)
 */

import { requireSession } from "@/lib/auth/session";
import { requireRole } from "@/lib/auth/guards";
import { db } from "@/lib/db";
import { writeAuditLog } from "@/lib/services/audit/logger";
import { normalizeError, errorResponse } from "@/lib/errors";

export async function POST() {
  try {
    const user = await requireSession();
    requireRole(user, "ADMIN");

    const retentionDays = parseInt(process.env.AUDIT_RETENTION_DAYS || "90");
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - retentionDays);

    const result = await db.auditLog.deleteMany({
      where: { createdAt: { lt: cutoff } },
    });

    // The purge itself is an auditable action
    await writeAuditLog({
      userId: user.id,
      action: "audit.purge",
      result: "success",
      metadata: { deletedCount: result.count, retentionDays },
    });

    return Response.json({
      purged: result.count,
      retentionDays,
      cutoffDate: cutoff.toISOString(),
    });
  } catch (err) {
    return errorResponse(normalizeError(err));
  }
}
