/**
 * GET /api/conversations/:id — get conversation with messages
 * DELETE /api/conversations/:id — delete conversation (cascade messages I11)
 */

import { requireSession } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { AppError, normalizeError, errorResponse } from "@/lib/errors";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireSession();
    const { id } = await params;

    const conversation = await db.conversation.findUnique({
      where: { id, userId: user.id },
      include: {
        messages: {
          orderBy: { createdAt: "asc" },
          select: {
            id: true,
            role: true,
            content: true,
            model: true,
            tokenCount: true,
            createdAt: true,
          },
        },
      },
    });

    if (!conversation) {
      throw new AppError("FORBIDDEN", "Access denied");
    }

    return Response.json({
      id: conversation.id,
      title: conversation.title,
      modelId: conversation.modelId,
      updatedAt: conversation.updatedAt.toISOString(),
      messageCount: conversation.messages.length,
      messages: conversation.messages.map((m) => ({
        id: m.id,
        role: m.role,
        content: m.content,
        model: m.model,
        tokenCount: m.tokenCount,
        createdAt: m.createdAt.toISOString(),
      })),
    });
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
    const { id } = await params;

    // Check ownership (I1 — scope by userId)
    const conversation = await db.conversation.findUnique({
      where: { id, userId: user.id },
      select: { id: true },
    });

    if (!conversation) {
      throw new AppError("FORBIDDEN", "Access denied");
    }

    // Delete — messages cascade automatically (I11)
    await db.conversation.delete({ where: { id } });

    return new Response(null, { status: 204 });
  } catch (err) {
    return errorResponse(normalizeError(err));
  }
}
