"use client";

import { useEffect, useRef } from "react";
import { type Message } from "@/lib/data-access";
import { MessageBubble } from "./MessageBubble";
import { Skeleton } from "@/components/ui";

interface MessageThreadProps {
  messages: Message[];
  streaming?: boolean;
  streamingContent?: string;
}

function MessageThread({ messages, streaming, streamingContent }: MessageThreadProps) {
  const bottomRef = useRef<HTMLDivElement>(null);

  // Auto-scroll to bottom on new messages or streaming content
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length, streamingContent]);

  if (messages.length === 0 && !streaming) {
    return (
      <div className="flex-1 flex items-center justify-center p-[var(--space-8)]">
        <div className="text-center max-w-md">
          <div className="w-16 h-16 mx-auto mb-[var(--space-4)] rounded-[var(--radius-full)] bg-[var(--color-accent-light)] flex items-center justify-center">
            <svg width="32" height="32" viewBox="0 0 32 32" fill="none" stroke="var(--color-accent)" strokeWidth="1.5">
              <path d="M16 6v20M6 16h20M11 11l10 10M21 11l-10 10" strokeLinecap="round" />
            </svg>
          </div>
          <h2 className="text-[var(--fs-xl)] font-[var(--fw-semibold)] text-[var(--color-text)] mb-[var(--space-2)]">
            Start a conversation
          </h2>
          <p className="text-[var(--fs-base)] text-[var(--color-text-secondary)]">
            Ask anything about code, architecture, or development. The AI will respond using the selected model.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 overflow-y-auto p-[var(--space-4)]">
      <div className="flex flex-col gap-[var(--space-6)] max-w-[900px] mx-auto">
        {messages.map((msg) => (
          <MessageBubble key={msg.id} message={msg} />
        ))}

        {/* Streaming indicator */}
        {streaming && (
          <div className="flex gap-[var(--space-3)] self-start max-w-[800px]">
            <div className="w-8 h-8 rounded-[var(--radius-full)] bg-[var(--color-accent-light)] flex items-center justify-center text-[var(--fs-xs)] font-[var(--fw-semibold)] text-[var(--color-accent)] ring-2 ring-[var(--color-accent)]/20">
              AI
            </div>
            <div className="px-[var(--space-4)] py-[var(--space-3)] rounded-[var(--radius-lg)] bg-[var(--color-accent-light)]">
              {streamingContent ? (
                <p className="text-[var(--fs-base)] text-[var(--color-text)] whitespace-pre-wrap">
                  {streamingContent}
                  <span className="inline-block w-2 h-4 bg-[var(--color-accent)] ml-0.5 animate-pulse rounded-sm" />
                </p>
              ) : (
                <div className="flex gap-[var(--space-2)]">
                  <Skeleton width="60px" height="16px" />
                  <Skeleton width="100px" height="16px" />
                  <Skeleton width="40px" height="16px" />
                </div>
              )}
            </div>
          </div>
        )}

        <div ref={bottomRef} />
      </div>
    </div>
  );
}

export { MessageThread };
