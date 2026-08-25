"use client";

import { useState, useCallback } from "react";
import { AppShell } from "@/components/chat/AppShell";
import { ConversationList } from "@/components/chat/ConversationList";
import { MessageThread } from "@/components/chat/MessageThread";
import { ModelSelector } from "@/components/chat/ModelSelector";
import { Composer } from "@/components/chat/Composer";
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
  const [streaming, setStreaming] = useState(false);
  const [streamingContent, setStreamingContent] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);

  const models = listModels();

  // Handlers
  const selectConversation = useCallback((id: string) => {
    setActiveConvId(id);
    const data = getConversation(id);
    setMessages(data?.messages ?? []);
  }, []);

  const handleNew = useCallback(() => {
    const conv = createConversation("New chat", selectedModelId);
    setConversations((prev) => [conv, ...prev]);
    setActiveConvId(conv.id);
    setMessages([]);
  }, [selectedModelId]);

  const handleDelete = useCallback((id: string) => {
    setDeleteTarget(id);
    // Simulate deletion
    setConversations((prev) => prev.filter((c) => c.id !== id));
    if (activeConvId === id) {
      setActiveConvId(undefined);
      setMessages([]);
    }
    setDeleteTarget(null);
  }, [activeConvId]);

  const handleSend = useCallback((content: string, _files: File[]) => {
    // Add user message
    const userMsg: Message = {
      id: `msg-${Date.now()}`,
      role: "user",
      content,
      createdAt: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, userMsg]);

    // Simulate streaming response
    setStreaming(true);
    setStreamingContent("");
    const mockResponse = "This is a simulated response from the AI model. In the real implementation, this will be streamed from OpenRouter via SSE.\n\nThe mock response demonstrates that the UI handles streaming state, typing indicators, and token rendering correctly.";
    let i = 0;
    const interval = setInterval(() => {
      if (i < mockResponse.length) {
        setStreamingContent((prev) => prev + mockResponse[i]);
        i++;
      } else {
        clearInterval(interval);
        // Finalize
        const assistantMsg: Message = {
          id: `msg-${Date.now() + 1}`,
          role: "assistant",
          content: mockResponse,
          createdAt: new Date().toISOString(),
          model: selectedModelId === "auto" ? "minimax/minimax-m3:free" : selectedModelId,
          tokenCount: Math.floor(mockResponse.length / 4),
        };
        setMessages((prev) => [...prev, assistantMsg]);
        setStreaming(false);
        setStreamingContent("");
      }
    }, 15);
  }, [selectedModelId]);

  const handleStop = useCallback(() => {
    setStreaming(false);
    if (streamingContent) {
      const partialMsg: Message = {
        id: `msg-${Date.now()}`,
        role: "assistant",
        content: streamingContent + " [stopped]",
        createdAt: new Date().toISOString(),
        model: selectedModelId === "auto" ? "minimax/minimax-m3:free" : selectedModelId,
      };
      setMessages((prev) => [...prev, partialMsg]);
      setStreamingContent("");
    }
  }, [streamingContent, selectedModelId]);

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
      {/* Header extension: model selector */}
      <div className="flex items-center gap-[var(--space-3)] px-[var(--space-4)] py-[var(--space-2)] border-b border-[var(--color-border)] bg-[var(--color-surface)]">
        <ModelSelector
          models={models}
          selectedModelId={selectedModelId}
          onSelect={setSelectedModelId}
        />
      </div>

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
        onStop={handleStop}
      />
    </AppShell>
  );
}
