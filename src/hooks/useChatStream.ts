"use client";

import { useState, useCallback, useRef } from "react";
import type { Message } from "@/lib/data-access";

interface StreamEvent {
  type: "token" | "done" | "error" | "blocked";
  content?: string;
  model?: string;
  tokenCount?: number;
  error?: string;
  categories?: string[];
  taskType?: string;
  wasFallback?: boolean;
  provider?: string;
}

interface UseChatStreamOptions {
  onComplete?: (msg: Message) => void;
  onError?: (error: string) => void;
}

const USE_MOCK = process.env.NEXT_PUBLIC_USE_MOCK_STREAM === "true";

export function useChatStream(options?: UseChatStreamOptions) {
  const [streaming, setStreaming] = useState(false);
  const [streamingContent, setStreamingContent] = useState("");
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const send = useCallback(
    async (message: string, conversationId?: string, modelId?: string, attachmentContent?: string) => {
      setStreaming(true);
      setStreamingContent("");
      setError(null);

      // Mock mode fallback (D4-5)
      if (USE_MOCK) {
        const mockResponse = "This is a mock response. Set NEXT_PUBLIC_USE_MOCK_STREAM=false to use real OpenRouter.";
        let i = 0;
        const interval = setInterval(() => {
          if (i < mockResponse.length) {
            setStreamingContent((prev) => prev + mockResponse[i]);
            i++;
          } else {
            clearInterval(interval);
            setStreaming(false);
            const msg: Message = {
              id: `msg-${Date.now()}`,
              role: "assistant",
              content: mockResponse,
              createdAt: new Date().toISOString(),
              model: "mock",
              tokenCount: Math.floor(mockResponse.length / 4),
            };
            setStreamingContent("");
            options?.onComplete?.(msg);
          }
        }, 15);
        return;
      }

      // Real SSE mode
      const controller = new AbortController();
      abortRef.current = controller;

      try {
        const res = await fetch("/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ message, conversationId, modelId, attachmentContent }),
          signal: controller.signal,
        });

        if (!res.ok) {
          const err = await res.json();
          const msg = err.error?.message || "Failed to send message";
          setError(msg);
          setStreaming(false);
          options?.onError?.(msg);
          return;
        }

        const reader = res.body?.getReader();
        if (!reader) {
          setError("No response stream");
          setStreaming(false);
          return;
        }

        const decoder = new TextDecoder();
        let fullContent = "";
        let model = "";
        let tokenCount = 0;
        let newConversationId = res.headers.get("X-Conversation-Id") || conversationId;

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          const text = decoder.decode(value, { stream: true });
          const lines = text.split("\n");

          for (const line of lines) {
            if (!line.startsWith("data: ")) continue;
            const json = line.slice(6);
            try {
              const event: StreamEvent = JSON.parse(json);

              if (event.type === "token" && event.content) {
                fullContent += event.content;
                model = event.model || model;
                tokenCount++;
                setStreamingContent(fullContent);
              }

              if (event.type === "done") {
                setStreaming(false);
                setStreamingContent("");
                const msg: Message = {
                  id: `msg-${Date.now()}`,
                  role: "assistant",
                  content: fullContent,
                  createdAt: new Date().toISOString(),
                  model: event.model || model,
                  tokenCount: event.tokenCount || tokenCount,
                  taskType: event.taskType,
                  wasFallback: event.wasFallback,
                  provider: event.provider,
                };
                options?.onComplete?.(msg);
                return;
              }

              if (event.type === "error") {
                setError(event.error || "Stream error");
                setStreaming(false);
                setStreamingContent("");
                options?.onError?.(event.error || "Stream error");
                return;
              }

              if (event.type === "blocked") {
                const msg = `Content blocked: ${event.categories?.join(", ") || "sensitive data detected"}`;
                setError(msg);
                setStreaming(false);
                setStreamingContent("");
                options?.onError?.(msg);
                return;
              }
            } catch {
              // Skip malformed JSON lines
            }
          }
        }

        // Stream ended without done event
        if (fullContent) {
          setStreaming(false);
          setStreamingContent("");
          const msg: Message = {
            id: `msg-${Date.now()}`,
            role: "assistant",
            content: fullContent,
            createdAt: new Date().toISOString(),
            model,
            tokenCount,
          };
          options?.onComplete?.(msg);
        }
      } catch (err: unknown) {
        if (err instanceof Error && err.name === "AbortError") {
          // User stopped — keep partial content
          setStreaming(false);
          return;
        }
        const msg = err instanceof Error ? err.message : "Network error";
        setError(msg);
        setStreaming(false);
        options?.onError?.(msg);
      }
    },
    [options]
  );

  const stop = useCallback(() => {
    abortRef.current?.abort();
    setStreaming(false);
  }, []);

  return {
    send,
    stop,
    streaming,
    streamingContent,
    error,
  };
}
