/**
 * GET /api/system-prompts — list all prompts (ADMIN + TECH_LEAD)
 * POST /api/system-prompts — create new prompt
 * Invariant I6: active prompts <= 5
 */

import { requireSession } from "@/lib/auth/session";
import { requireRole } from "@/lib/auth/guards";
import { db } from "@/lib/db";
import { AppError, normalizeError, errorResponse } from "@/lib/errors";

export async function GET() {
  try {
    const user = await requireSession();
    requireRole(user, "TECH_LEAD");

    const prompts = await db.systemPrompt.findMany({
      orderBy: { updatedAt: "desc" },
    });

    return Response.json(prompts.map((p) => ({
      id: p.id,
      name: p.name,
      content: p.content,
      isActive: p.isActive,
      createdAt: p.createdAt.toISOString(),
      updatedAt: p.updatedAt.toISOString(),
    })));
  } catch (err) {
    return errorResponse(normalizeError(err));
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireSession();
    requireRole(user, "TECH_LEAD");

    const body = await request.json();
    const { name, content, isActive } = body;

    if (!name || !content) {
      throw new AppError("VALIDATION_ERROR", "Name and content are required");
    }

    // I6: active prompts <= 5
    if (isActive) {
      const activeCount = await db.systemPrompt.count({ where: { isActive: true } });
      if (activeCount >= 5) {
        throw new AppError("VALIDATION_ERROR", "Maximum 5 active prompts allowed");
      }
    }

    const prompt = await db.systemPrompt.create({
      data: { name, content, isActive: isActive ?? false },
    });

    return Response.json({
      id: prompt.id,
      name: prompt.name,
      content: prompt.content,
      isActive: prompt.isActive,
      createdAt: prompt.createdAt.toISOString(),
      updatedAt: prompt.updatedAt.toISOString(),
    }, { status: 201 });
  } catch (err) {
    return errorResponse(normalizeError(err));
  }
}
