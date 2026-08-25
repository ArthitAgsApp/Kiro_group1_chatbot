/**
 * POST /api/chat — SSE streaming endpoint
 * Route handler บาง เรียก orchestrator เท่านั้น (< 40 บรรทัด)
 */

import { requireSession } from "@/lib/auth/session";
import { orchestrateChat } from "@/lib/services/chat/orchestrator";
import { createSSEStream } from "@/lib/services/chat/sse";
import { normalizeError, errorResponse } from "@/lib/errors";

export async function POST(request: Request) {
  try {
    const user = await requireSession();
    const body = await request.json();

    const { message, conversationId, modelId, attachmentContent } = body;

    if (!message || typeof message !== "string" || message.trim().length === 0) {
      return Response.json(
        { error: { code: "VALIDATION_ERROR", message: "Message is required" } },
        { status: 422 }
      );
    }

    const result = await orchestrateChat({
      userId: user.id,
      conversationId,
      message: message.trim(),
      modelId,
      attachmentContent,
    });

    // Return SSE stream
    const stream = createSSEStream(result.stream, request.signal);

    return new Response(stream, {
      status: 200,
      headers: {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache",
        "Connection": "keep-alive",
        "X-Conversation-Id": result.conversationId,
      },
    });
  } catch (err) {
    const appErr = normalizeError(err);
    return errorResponse(appErr);
  }
}
