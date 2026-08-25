/**
 * C11 — AuditLogger
 *
 * บันทึก: actor, action, resource, ผลลัพธ์, model, token count, timestamp
 * ห้ามบันทึกเนื้อหา prompt/response (invariant I9)
 */

import { db } from "@/lib/db";
import { Prisma, type AuditLog } from "@prisma/client";
import { logger as appLogger } from "@/lib/logger";

interface AuditEntry {
  userId: string | null;
  action: string;
  resource?: string;
  result: "success" | "blocked" | "error" | "rate_limited";
  model?: string;
  tokenCount?: number;
  metadata?: Record<string, unknown>;
}

/**
 * Write audit log entry
 * ⚠️ metadata ต้องไม่มี prompt/response content (I9)
 */
export async function writeAuditLog(entry: AuditEntry): Promise<void> {
  try {
    await db.auditLog.create({
      data: {
        userId: entry.userId,
        action: entry.action,
        resource: entry.resource ?? null,
        result: entry.result,
        model: entry.model ?? null,
        tokenCount: entry.tokenCount ?? null,
        metadata: entry.metadata
          ? (entry.metadata as Prisma.InputJsonValue)
          : Prisma.JsonNull,
      },
    });
  } catch (err) {
    // Audit must not break the main flow — log and continue
    appLogger.error({ err, action: entry.action }, "[AuditLogger] Failed to write audit log");
  }
}
