/**
 * OpenRouter-specific types
 */

export interface OpenRouterModel {
  id: string;
  name: string;
  context_length: number;
  pricing: {
    prompt: string; // cost per token as string
    completion: string;
  };
}

export interface OpenRouterModelsResponse {
  data: OpenRouterModel[];
}

export interface StreamEvent {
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
