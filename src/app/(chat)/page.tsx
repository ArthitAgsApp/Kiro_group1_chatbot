"use client";

import { useState, useCallback } from "react";
import { AppShell } from "@/components/chat/AppShell";
import { ConversationList } from "@/components/chat/ConversationList";
import { MessageThread } from "@/components/chat/MessageThread";
import { ModelSelector } from "@/components/chat/ModelSelector";
import { Composer } from "@/components/chat/Composer";
import { useChatStream } from "@/hooks/useChatStream";
import {
  listConversations,
  getConversation,
  listModels,
  getDefaultModel,
  createConversation,
  type Conversation,
  type Message,
} from "@/lib/data-access";

export default function ChatPage() {
  // State
  const [conversations, setConversations] = useState<Conversation[]>(listConversations());
  const [activeConvId, setActiveConvId] = useState<string | undefined>(conversations[0]?.id);
  const [messages, setMessages] = useState<Message[]>(
    activeConvId ? getConversation(activeConvId)?.messages ?? [] : []
  );
  const [selectedModelId, setSelectedModelId] = useState(
    getDefaultModel()?.id ?? "auto"
  );
  const [chatError, setChatError] = useState<string | null>(null);

  const models = listModels();

  // Chat stream hook — real SSE or mock based on env
  const { send, stop, streaming, streamingContent, error } = useChatStream({
    onComplete: (assistantMsg) => {
      setMessages((prev) => [...prev, assistantMsg]);
    },
    onError: (errMsg) => {
      setChatError(errMsg);
    },
  });

  // Handlers
  const selectConversation = useCallback((id: string) => {
    setActiveConvId(id);
    const data = getConversation(id);
    setMessages(data?.messages ?? []);
    setChatError(null);
  }, []);

  const handleNew = useCallback(() => {
    const conv = createConversation("New chat", selectedModelId);
    setConversations((prev) => [conv, ...prev]);
    setActiveConvId(conv.id);
    setMessages([]);
    setChatError(null);
  }, [selectedModelId]);

  const handleDelete = useCallback((id: string) => {
    setConversations((prev) => prev.filter((c) => c.id !== id));
    if (activeConvId === id) {
      setActiveConvId(undefined);
      setMessages([]);
    }
  }, [activeConvId]);

  const handleSend = useCallback((content: string, files: File[]) => {
    setChatError(null);

    // Add user message immediately
    const userMsg: Message = {
      id: `msg-${Date.now()}`,
      role: "user",
      content,
      createdAt: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, userMsg]);

    // Read file content if any (simple text read)
    let attachmentContent: string | undefined;
    if (files.length > 0) {
      // For now, we'll send file names as context
      // Full implementation would read file content
      attachmentContent = files.map((f) => `[Attached: ${f.name}]`).join("\n");
    }

    // Send via SSE
    send(content, activeConvId, selectedModelId, attachmentContent);
  }, [activeConvId, selectedModelId, send]);

  return (
    <AppShell
      sidebarContent={
        <ConversationList
          conversations={conversations}
          activeId={activeConvId}
          onSelect={selectConversation}
          onDelete={handleDelete}
          onNew={handleNew}
        />
      }
    >
      {/* Model selector bar */}
      <div className="flex items-center gap-[var(--space-3)] px-[var(--space-4)] py-[var(--space-2)] border-b border-[var(--color-border)] bg-[var(--color-surface)]">
        <ModelSelector
          models={models}
          selectedModelId={selectedModelId}
          onSelect={setSelectedModelId}
        />
      </div>

      {/* Error banner */}
      {(chatError || error) && (
        <div className="px-[var(--space-4)] py-[var(--space-2)] bg-red-50 border-b border-[var(--color-danger)]/20 text-[var(--fs-sm)] text-[var(--color-danger)] flex items-center gap-[var(--space-2)]">
          <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
            <path d="M8 1a7 7 0 100 14A7 7 0 008 1zm0 3a.75.75 0 01.75.75v3.5a.75.75 0 01-1.5 0v-3.5A.75.75 0 018 4zm0 8a1 1 0 110-2 1 1 0 010 2z" />
          </svg>
          {chatError || error}
          <button
            type="button"
            onClick={() => setChatError(null)}
            className="ml-auto text-[var(--color-danger)] hover:opacity-70"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Messages */}
      <MessageThread
        messages={messages}
        streaming={streaming}
        streamingContent={streamingContent}
      />

      {/* Composer */}
      <Composer
        onSend={handleSend}
        disabled={!activeConvId}
        streaming={streaming}
        onStop={stop}
      />
    </AppShell>
  );
}
