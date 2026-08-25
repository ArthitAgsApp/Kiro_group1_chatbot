/**
 * GET /api/models — list enabled models (all authenticated users)
 */

import { requireSession } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { normalizeError, errorResponse } from "@/lib/errors";

export async function GET() {
  try {
    await requireSession();

    const models = await db.modelConfig.findMany({
      orderBy: { name: "asc" },
    });

    return Response.json(models.map((m) => ({
      id: m.modelId,
      name: m.name,
      contextLength: m.contextLength,
      isEnabled: m.isEnabled,
      isDefault: m.isDefault,
      pricing: m.pricing,
      category: m.category,
    })));
  } catch (err) {
    return errorResponse(normalizeError(err));
  }
}
