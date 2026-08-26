"use client";

import { useState, useCallback } from "react";
import { AppShell } from "@/components/chat/AppShell";
import { ConversationList } from "@/components/chat/ConversationList";
import { MessageThread } from "@/components/chat/MessageThread";
import { ModelSelector } from "@/components/chat/ModelSelector";
import { Composer } from "@/components/chat/Composer";
import { useChatStream } from "@/hooks/useChatStream";
import { useConversations } from "@/hooks/useConversations";
import { listModels, getDefaultModel, type Message } from "@/lib/data-access";

export default function ChatPage() {
  // Conversations from real API
  const { conversations, refresh, loadConversation, deleteConversation } = useConversations();

  const [activeConvId, setActiveConvId] = useState<string | undefined>(undefined);
  const [messages, setMessages] = useState<Message[]>([]);
  const [selectedModelId, setSelectedModelId] = useState(
    getDefaultModel()?.id ?? "auto"
  );
  const [chatError, setChatError] = useState<string | null>(null);

  const models = listModels();

  // Chat stream hook
  const { send, stop, streaming, streamingContent, error } = useChatStream({
    onComplete: (assistantMsg) => {
      setMessages((prev) => [...prev, assistantMsg]);
      // Refresh conversation list to show new/updated conversation
      refresh();
    },
    onError: (errMsg) => {
      setChatError(errMsg);
    },
  });

  // Handlers
  const selectConversation = useCallback(async (id: string) => {
    setActiveConvId(id);
    setChatError(null);
    const detail = await loadConversation(id);
    if (detail) {
      setMessages(detail.messages);
    }
  }, [loadConversation]);

  const handleNew = useCallback(() => {
    setActiveConvId(undefined);
    setMessages([]);
    setChatError(null);
  }, []);

  const handleDelete = useCallback(async (id: string) => {
    const success = await deleteConversation(id);
    if (success && activeConvId === id) {
      setActiveConvId(undefined);
      setMessages([]);
    }
  }, [activeConvId, deleteConversation]);

  const handleSend = useCallback(async (content: string, files: File[]) => {
    setChatError(null);

    // Add user message immediately (optimistic)
    const userMsg: Message = {
      id: `msg-${Date.now()}`,
      role: "user",
      content,
      createdAt: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, userMsg]);

    // Read file content (real content — server will scan for sensitive data)
    let attachmentContent: string | undefined;
    if (files.length > 0) {
      const contents: string[] = [];
      for (const file of files) {
        try {
          const text = await file.text();
          contents.push(`--- ${file.name} ---\n${text}`);
        } catch {
          contents.push(`[Could not read: ${file.name}]`);
        }
      }
      attachmentContent = contents.join("\n\n");
    }

    // Send via SSE
    send(content, activeConvId, selectedModelId, attachmentContent);
  }, [activeConvId, selectedModelId, send]);

  return (
    <AppShell
      sidebarContent={
        <ConversationList
          conversations={conversations.map((c) => ({
            id: c.id,
            title: c.title,
            modelId: c.modelId,
            updatedAt: c.updatedAt,
            messageCount: c.messageCount,
          }))}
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
        disabled={false}
        streaming={streaming}
        onStop={stop}
      />
    </AppShell>
  );
}
