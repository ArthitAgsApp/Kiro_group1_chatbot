/**
 * C3 — ChatOrchestrator
 *
 * ลำดับ: rate limit → scan sensitive data → route model → build message → stream → persist → audit
 * ทุกเส้นทาง (success / 429 / error / blocked) ต้องสร้าง audit row (invariant I10)
 */

import { getTokenBucket, getConcurrencyLimiter } from "@/lib/services/rate-limit";
import { scanText } from "@/lib/services/sensitive-data/scanner";
import { routeMessage } from "@/lib/services/model-router/router";
import { buildMessages } from "./message-builder";
import { streamChatCompletion } from "@/lib/providers/openrouter/stream";
import { getCurrentProviderName } from "@/lib/providers/openrouter/client";
import { writeAuditLog } from "@/lib/services/audit/logger";
import { AppError } from "@/lib/errors";
import { db } from "@/lib/db";
import type { StreamEvent } from "@/lib/providers/openrouter/types";

interface ChatRequest {
  userId: string;
  conversationId?: string;
  message: string;
  modelId?: string; // "auto" or specific model id
  attachmentContent?: string;
}

interface ChatStreamResult {
  stream: AsyncGenerator<StreamEvent>;
  conversationId: string;
}

// Default system prompt (will be read from DB in full implementation)
const DEFAULT_SYSTEM_PROMPT = `You are AGS AI Developer Assistant. You help software developers with coding questions, architecture decisions, debugging, and best practices. Be concise and direct. Provide code examples when helpful. Use markdown formatting.`;

/**
 * Orchestrate a chat request: validate → rate limit → scan → route → stream
 */
export async function orchestrateChat(request: ChatRequest): Promise<ChatStreamResult> {
  const { userId, message, modelId, attachmentContent } = request;

  // 1. Rate limit (P7)
  const bucket = getTokenBucket();
  const rateResult = bucket.consume(userId);
  if (!rateResult.allowed) {
    await writeAuditLog({
      userId,
      action: "chat.send",
      result: "rate_limited",
      metadata: { retryAfterMs: rateResult.retryAfterMs },
    });
    throw new AppError("RATE_LIMITED", "Too many requests", {
      retryAfterMs: rateResult.retryAfterMs,
    });
  }

  // 2. Scan sensitive data (P1 — return categories only)
  const fullText = attachmentContent ? `${message}\n${attachmentContent}` : message;
  const scanResult = scanText(fullText);
  if (scanResult.detected) {
    await writeAuditLog({
      userId,
      action: "chat.send",
      result: "blocked",
      metadata: { categories: scanResult.categories, matchCount: scanResult.matchCount },
    });
    throw new AppError("CONTENT_BLOCKED", "Message contains sensitive data", {
      categories: scanResult.categories,
    });
  }

  // 3. Route model (P5 — always returns model in allowlist)
  const route = modelId && modelId !== "auto"
    ? { modelId, taskType: "general_qa" as const, category: "general", wasFallback: false, reason: "user-selected" }
    : routeMessage(message);

  // 4. Acquire concurrency slot
  const concurrency = getConcurrencyLimiter();
  const maybeRelease = concurrency.tryAcquire();
  if (!maybeRelease) {
    await writeAuditLog({
      userId,
      action: "chat.send",
      result: "rate_limited",
      model: route.modelId,
      metadata: { reason: "concurrency_full" },
    });
    throw new AppError("RATE_LIMITED", "Service busy, please try again");
  }
  // After the null check, TS narrows this to () => void but closure loses it
  // so we re-assign to a const that TS knows is non-null inside the async generator
  const releaseConcurrency: () => void = maybeRelease;

  // 5. Get or create conversation
  let conversationId = request.conversationId;
  if (!conversationId) {
    const conv = await db.conversation.create({
      data: {
        title: message.slice(0, 60),
        modelId: route.modelId,
        userId,
      },
    });
    conversationId = conv.id;
  }

  // 6. Persist user message
  await db.message.create({
    data: {
      role: "user",
      content: message,
      conversationId,
    },
  });

  // 7. Get system prompt from DB (or default)
  let systemPrompt = DEFAULT_SYSTEM_PROMPT;
  const activePrompts = await db.systemPrompt.findMany({
    where: { isActive: true },
    orderBy: { updatedAt: "desc" },
    take: 1,
  });
  if (activePrompts.length > 0) {
    systemPrompt = activePrompts[0].content;
  }

  // 8. Get conversation history
  const history = await db.message.findMany({
    where: { conversationId },
    orderBy: { createdAt: "asc" },
    select: { role: true, content: true },
  });

  // 9. Build messages (P9 — order preserved, injection guard)
  const messages = buildMessages({
    systemPrompt,
    history: history.slice(0, -1).map((m) => ({
      role: m.role as "user" | "assistant",
      content: m.content,
    })),
    userMessage: message,
    maxContextTokens: 100_000, // Will be dynamic based on model in full implementation
    attachmentContent,
  });

  // 10. Create streaming generator with persist + audit on complete
  async function* orchestratedStream(): AsyncGenerator<StreamEvent> {
    let totalTokens = 0;
    let fullContent = "";

    try {
      const innerStream = streamChatCompletion({
        model: route.modelId,
        messages: messages.map((m) => ({ role: m.role, content: m.content })),
      });

      for await (const event of innerStream) {
        if (event.type === "token") {
          totalTokens++;
          fullContent += event.content || "";
        }

        if (event.type === "done") {
          // Persist assistant message
          await db.message.create({
            data: {
              role: "assistant",
              content: fullContent,
              model: route.modelId,
              tokenCount: totalTokens,
              conversationId: conversationId!,
            },
          });

          // Update conversation timestamp
          await db.conversation.update({
            where: { id: conversationId! },
            data: { updatedAt: new Date() },
          });

          // Audit success (I10)
          await writeAuditLog({
            userId,
            action: "chat.send",
            resource: conversationId,
            result: "success",
            model: route.modelId,
            tokenCount: totalTokens,
          });

          // Yield enhanced done event with routing info
          yield {
            type: "done",
            model: route.modelId,
            tokenCount: totalTokens,
            taskType: route.taskType,
            wasFallback: route.wasFallback,
            provider: getCurrentProviderName(),
          } as StreamEvent;
          return;
        }

        if (event.type === "error") {
          await writeAuditLog({
            userId,
            action: "chat.send",
            resource: conversationId,
            result: "error",
            model: route.modelId,
            metadata: { error: event.error },
          });
        }

        yield event;
      }
    } finally {
      releaseConcurrency();
    }
  }

  return {
    stream: orchestratedStream(),
    conversationId: conversationId!,
  };
}
