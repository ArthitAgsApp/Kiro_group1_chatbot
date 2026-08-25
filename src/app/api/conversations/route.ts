/**
 * GET /api/conversations — list user's conversations
 * POST /api/conversations — create new conversation
 */

import { requireSession } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { normalizeError, errorResponse } from "@/lib/errors";

export async function GET() {
  try {
    const user = await requireSession();

    const conversations = await db.conversation.findMany({
      where: { userId: user.id },
      orderBy: { updatedAt: "desc" },
      select: {
        id: true,
        title: true,
        modelId: true,
        updatedAt: true,
        _count: { select: { messages: true } },
      },
    });

    const result = conversations.map((c) => ({
      id: c.id,
      title: c.title,
      modelId: c.modelId,
      updatedAt: c.updatedAt.toISOString(),
      messageCount: c._count.messages,
    }));

    return Response.json(result);
  } catch (err) {
    return errorResponse(normalizeError(err));
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireSession();
    const body = await request.json();
    const { title, modelId } = body;

    const conversation = await db.conversation.create({
      data: {
        title: title || "New chat",
        modelId: modelId || "minimax/minimax-m3:free",
        userId: user.id,
      },
    });

    return Response.json({
      id: conversation.id,
      title: conversation.title,
      modelId: conversation.modelId,
      updatedAt: conversation.updatedAt.toISOString(),
      messageCount: 0,
    }, { status: 201 });
  } catch (err) {
    return errorResponse(normalizeError(err));
  }
}
