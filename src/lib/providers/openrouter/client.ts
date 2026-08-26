/**
 * C6 — LLM Client (multi-provider)
 *
 * Supports 2 providers via LLM_PROVIDER env:
 * - "openrouter" (default) — OpenRouter free tier
 * - "litellm" — LiteLLM proxy (e.g. Bedrock via subaru-ai.net)
 *
 * Both use OpenAI-compatible API, so we just switch baseURL + apiKey.
 *
 * บรรทัดแรก: import 'server-only' — กัน API key ไม่ถึง browser (I13)
 */
import "server-only";

import OpenAI from "openai";

type LLMProvider = "openrouter" | "litellm";

function getProvider(): LLMProvider {
  const p = process.env.LLM_PROVIDER?.toLowerCase();
  if (p === "litellm") return "litellm";
  return "openrouter";
}

function createClient(): OpenAI {
  const provider = getProvider();

  if (provider === "litellm") {
    const baseURL = process.env.LITELLM_BASE_URL;
    const apiKey = process.env.LITELLM_API_KEY;
    if (!baseURL || !apiKey) {
      throw new Error("[LLMClient] LLM_PROVIDER=litellm but LITELLM_BASE_URL or LITELLM_API_KEY is not set");
    }
    return new OpenAI({
      baseURL,
      apiKey,
    });
  }

  // Default: OpenRouter
  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) {
    throw new Error("[LLMClient] OPENROUTER_API_KEY is not set");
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
let currentProvider: LLMProvider | null = null;

export function getOpenRouterClient(): OpenAI {
  const provider = getProvider();
  // Recreate if provider changed (supports hot-reload in dev)
  if (!client || currentProvider !== provider) {
    client = createClient();
    currentProvider = provider;
  }
  return client;
}

/**
 * Get current provider name (for display in UI / audit)
 */
export function getCurrentProviderName(): string {
  return getProvider();
}

/**
 * List available models from the active provider
 */
export async function listProviderModels(): Promise<Array<{ id: string; name: string }>> {
  const client = getOpenRouterClient();
  try {
    const response = await client.models.list();
    const models: Array<{ id: string; name: string }> = [];
    for await (const model of response) {
      models.push({ id: model.id, name: model.id });
    }
    return models;
  } catch {
    return [];
  }
}
