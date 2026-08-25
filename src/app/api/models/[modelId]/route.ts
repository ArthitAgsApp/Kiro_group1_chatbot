/**
 * PATCH /api/models/:modelId — update model config (ADMIN only)
 * Invariants: I7 (single default), I8 (free models only)
 */

import { requireSession } from "@/lib/auth/session";
import { requireRole } from "@/lib/auth/guards";
import { db } from "@/lib/db";
import { AppError, normalizeError, errorResponse } from "@/lib/errors";

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ modelId: string }> }
) {
  try {
    const user = await requireSession();
    requireRole(user, "ADMIN");

    const { modelId } = await params;
    const body = await request.json();

    const model = await db.modelConfig.findUnique({
      where: { modelId: decodeURIComponent(modelId) },
    });

    if (!model) {
      throw new AppError("NOT_FOUND", "Model not found");
    }

    // I8: cannot enable model with pricing > 0
    if (body.isEnabled === true && model.pricing > 0) {
      throw new AppError("VALIDATION_ERROR", "Cannot enable a paid model (free tier only)", {
        pricing: model.pricing,
      });
    }

    // I7: only one default model
    if (body.isDefault === true) {
      // Unset all other defaults in a transaction
      await db.$transaction([
        db.modelConfig.updateMany({
          where: { isDefault: true },
          data: { isDefault: false },
        }),
        db.modelConfig.update({
          where: { modelId: decodeURIComponent(modelId) },
          data: { ...body, isDefault: true },
        }),
      ]);
    } else {
      await db.modelConfig.update({
        where: { modelId: decodeURIComponent(modelId) },
        data: body,
      });
    }

    return Response.json({ success: true });
  } catch (err) {
    return errorResponse(normalizeError(err));
  }
}
