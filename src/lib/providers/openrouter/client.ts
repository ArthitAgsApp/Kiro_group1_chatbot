/**
 * C6 — OpenRouterClient
 *
 * บรรทัดแรกต้องเป็น import 'server-only' — ถ้ามีใคร import จาก client component
 * build จะพังทันที นี่คือกลไกที่บังคับว่า API key ไม่ถึง browser (invariant I13)
 */
import "server-only";

import OpenAI from "openai";

/**
 * Create OpenAI-compatible client pointing to OpenRouter
 */
function createOpenRouterClient(): OpenAI {
  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) {
    throw new Error("[OpenRouterClient] OPENROUTER_API_KEY is not set");
  }

  return new OpenAI({
    baseURL: "https://openrouter.ai/api/v1",
    apiKey,
    defaultHeaders: {
      "HTTP-Referer": process.env.APP_URL || "http://localhost:3000",
      "X-Title": "AGS AI Chat",
    },
  });
}

// Singleton
let client: OpenAI | null = null;

export function getOpenRouterClient(): OpenAI {
  if (!client) {
    client = createOpenRouterClient();
  }
  return client;
}
