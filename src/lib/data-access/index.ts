/**
 * Data Access Module
 *
 * ข้อตกลง (D4-4): interface ของ module นี้ต้อง **ตรงกับ** service จริงใน Wave 3-4
 * เมื่อถึง Wave 3 จะเปลี่ยนแค่ implementation ข้างใน — UI ไม่ต้องแก้
 *
 * ตอนนี้: อ่านจาก mock-data.json
 * Wave 3+: เรียก Prisma ผ่าน service layer
 */

import mockData from "./mock-data.json";

// ---- Types ----

export interface Conversation {
  id: string;
  title: string;
  modelId: string;
  updatedAt: string;
  messageCount: number;
}

export interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
  createdAt: string;
  model?: string;
  tokenCount?: number;
}

export interface ModelConfig {
  id: string;
  name: string;
  contextLength: number;
  isEnabled: boolean;
  isDefault: boolean;
  pricing: number;
  category: string;
}

// ---- Conversations ----

export function listConversations(_userId?: string): Conversation[] {
  return mockData.conversations.sort(
    (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
  );
}

export function getConversation(
  id: string,
  _userId?: string
): { conversation: Conversation; messages: Message[] } | null {
  const conversation = mockData.conversations.find((c) => c.id === id);
  if (!conversation) return null;

  const messages =
    (mockData.messages as Record<string, Message[]>)[id] ?? [];

  return { conversation, messages };
}

export function createConversation(title: string, modelId: string): Conversation {
  return {
    id: `conv-${Date.now()}`,
    title,
    modelId,
    updatedAt: new Date().toISOString(),
    messageCount: 0,
  };
}

export function deleteConversation(_id: string, _userId?: string): boolean {
  // mock: always succeed
  return true;
}

// ---- Models ----

export function listModels(): ModelConfig[] {
  return mockData.models.filter((m) => m.isEnabled);
}

export function getDefaultModel(): ModelConfig | undefined {
  return mockData.models.find((m) => m.isDefault && m.isEnabled);
}
