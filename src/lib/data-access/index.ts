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
  taskType?: string;
  wasFallback?: boolean;
  provider?: string;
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
  // Return models based on active provider
  const provider = typeof window === "undefined"
    ? process.env.LLM_PROVIDER?.toLowerCase()
    : "litellm"; // client-side assumes litellm for now

  if (provider === "litellm") {
    return [
      { id: "deepseek-v4-cloud", name: "DeepSeek V4", contextLength: 128000, isEnabled: true, isDefault: true, pricing: 0, category: "general" },
      { id: "kimi-k2.7-code", name: "Kimi K2.7 Code", contextLength: 128000, isEnabled: true, isDefault: false, pricing: 0, category: "code" },
      { id: "qwen3.5:cloud", name: "Qwen 3.5", contextLength: 128000, isEnabled: true, isDefault: false, pricing: 0, category: "general" },
      { id: "minimax-m3", name: "MiniMax M3", contextLength: 1000000, isEnabled: true, isDefault: false, pricing: 0, category: "general" },
      { id: "glm5-cloud", name: "GLM 5 Cloud", contextLength: 128000, isEnabled: true, isDefault: false, pricing: 0, category: "code" },
      { id: "openrouter/google/gemini-3.1-flash-lite", name: "Gemini 3.1 Flash Lite", contextLength: 1000000, isEnabled: true, isDefault: false, pricing: 0, category: "general" },
    ];
  }

  return mockData.models.filter((m) => m.isEnabled);
}

export function getDefaultModel(): ModelConfig | undefined {
  const models = listModels();
  return models.find((m) => m.isDefault) || models[0];
}
