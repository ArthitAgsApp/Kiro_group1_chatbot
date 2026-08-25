/**
 * C6 — OpenRouter streaming: read SSE chunks from OpenRouter
 * จัดการ [DONE], chunk ที่ไม่สมบูรณ์, timeout
 */
import "server-only";

import { getOpenRouterClient } from "./client";
import type { StreamEvent } from "./types";

interface StreamOptions {
  model: string;
  messages: Array<{ role: string; content: string }>;
  signal?: AbortSignal;
}

/**
 * Stream chat completion from OpenRouter
 * Yields StreamEvent for each chunk
 */
export async function* streamChatCompletion(
  options: StreamOptions
): AsyncGenerator<StreamEvent> {
  const client = getOpenRouterClient();

  try {
    const stream = await client.chat.completions.create(
      {
        model: options.model,
        messages: options.messages as OpenAI.Chat.ChatCompletionMessageParam[],
        stream: true,
      },
      { signal: options.signal }
    );

    let totalTokens = 0;

    for await (const chunk of stream) {
      // Check abort
      if (options.signal?.aborted) {
        break;
      }

      const delta = chunk.choices[0]?.delta;
      if (delta?.content) {
        totalTokens++;
        yield {
          type: "token",
          content: delta.content,
          model: options.model,
        };
      }

      // Check if done
      if (chunk.choices[0]?.finish_reason) {
        yield {
          type: "done",
          model: options.model,
          tokenCount: totalTokens,
        };
        return;
      }
    }

    // Stream ended without explicit finish_reason
    yield {
      type: "done",
      model: options.model,
      tokenCount: totalTokens,
    };
  } catch (err: unknown) {
    if (err instanceof Error && err.name === "AbortError") {
      yield { type: "done", model: options.model, tokenCount: 0 };
      return;
    }

    const message = err instanceof Error ? err.message : "Unknown upstream error";
    yield { type: "error", error: message, model: options.model };
  }
}

// Type import for OpenAI namespace
import type OpenAI from "openai";
