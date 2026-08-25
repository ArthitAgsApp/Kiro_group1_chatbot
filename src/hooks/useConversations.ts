"use client";

import { useState, useEffect, useCallback } from "react";

interface Conversation {
  id: string;
  title: string;
  modelId: string;
  updatedAt: string;
  messageCount: number;
}

interface ConversationDetail extends Conversation {
  messages: Array<{
    id: string;
    role: "user" | "assistant";
    content: string;
    model?: string;
    tokenCount?: number;
    createdAt: string;
  }>;
}

export function useConversations() {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    try {
      const res = await fetch("/api/conversations");
      if (res.ok) {
        const data = await res.json();
        setConversations(data);
      }
    } catch {
      // Silently fail — will show empty list
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const loadConversation = useCallback(async (id: string): Promise<ConversationDetail | null> => {
    try {
      const res = await fetch(`/api/conversations/${id}`);
      if (res.ok) {
        return await res.json();
      }
    } catch {
      // Silently fail
    }
    return null;
  }, []);

  const deleteConversation = useCallback(async (id: string) => {
    try {
      const res = await fetch(`/api/conversations/${id}`, { method: "DELETE" });
      if (res.ok) {
        setConversations((prev) => prev.filter((c) => c.id !== id));
        return true;
      }
    } catch {
      // Silently fail
    }
    return false;
  }, []);

  return {
    conversations,
    loading,
    refresh,
    loadConversation,
    deleteConversation,
  };
}
