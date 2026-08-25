/**
 * C3 — SSE encoder for chat streaming
 * Encodes StreamEvent → Server-Sent Events text format
 */

import type { StreamEvent } from "@/lib/providers/openrouter/types";

/**
 * Encode a StreamEvent as an SSE data line
 */
export function encodeSSE(event: StreamEvent): string {
  return `data: ${JSON.stringify(event)}\n\n`;
}

/**
 * Create a ReadableStream that yields SSE-encoded events
 * Handles client disconnect via AbortSignal
 */
export function createSSEStream(
  generator: AsyncGenerator<StreamEvent>,
  signal?: AbortSignal
): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder();

  return new ReadableStream({
    async start(controller) {
      try {
        for await (const event of generator) {
          if (signal?.aborted) {
            controller.close();
            return;
          }

          const encoded = encoder.encode(encodeSSE(event));
          controller.enqueue(encoded);

          if (event.type === "done" || event.type === "error") {
            controller.close();
            return;
          }
        }
        controller.close();
      } catch (err) {
        // Client disconnected or other error
        try {
          controller.close();
        } catch {
          // Already closed
        }
      }
    },
    cancel() {
      // Client disconnected — generator will be garbage collected
    },
  });
}
