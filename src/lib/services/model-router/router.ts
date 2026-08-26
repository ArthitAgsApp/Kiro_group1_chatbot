/**
 * C5 — ModelRouter (enhanced)
 *
 * Properties:
 * - P5: คืน model ที่อยู่ใน allowlist เสมอ
 * - P6: fallback chain ไม่มีตัวซ้ำและไม่มี primary ปน
 */

import { classifyQuestion, taskTypeToCategory, type TaskType } from "./classifier";

export interface ModelRoute {
  modelId: string;
  taskType: TaskType;
  category: string;
  wasFallback: boolean;
  reason: string;
}

interface ModelEntry {
  modelId: string;
  category: string;
  isEnabled: boolean;
}

// Default config (overridden from DB when available)
const DEFAULT_MODELS: ModelEntry[] = [
  { modelId: "minimax/minimax-m3:free", category: "general", isEnabled: true },
  { modelId: "z-ai/glm-5.2:free", category: "code", isEnabled: true },
  { modelId: "thinkingmachines/inkling:free", category: "general", isEnabled: true },
];

// LiteLLM model mapping (proxy uses different naming)
const LITELLM_MODELS: ModelEntry[] = [
  { modelId: "deepseek-v4-cloud", category: "general", isEnabled: true },
  { modelId: "kimi-k2.7-code", category: "code", isEnabled: true },
  { modelId: "qwen3.5:cloud", category: "general", isEnabled: true },
  { modelId: "minimax-m3", category: "general", isEnabled: true },
  { modelId: "glm5-cloud", category: "code", isEnabled: true },
  { modelId: "openrouter/google/gemini-3.1-flash-lite", category: "general", isEnabled: true },
];

function getDefaultModels(): ModelEntry[] {
  const provider = process.env.LLM_PROVIDER?.toLowerCase();
  return provider === "litellm" ? LITELLM_MODELS : DEFAULT_MODELS;
}

/**
 * Route a message to the appropriate model
 *
 * @param message - User message to classify
 * @param allowlist - Enabled models (from DB or default)
 * @returns ModelRoute — always returns a model in the allowlist (P5)
 */
export function routeMessage(
  message: string,
  allowlist?: ModelEntry[]
): ModelRoute {
  const models = allowlist ?? getDefaultModels();
  const enabledModels = models.filter((m) => m.isEnabled);

  // Classify into 7 task types
  const taskType = classifyQuestion(message);
  const category = taskTypeToCategory(taskType);

  // Safety: if no models enabled, return first from full list (P5 — never empty)
  if (enabledModels.length === 0) {
    return {
      modelId: models[0]?.modelId ?? "minimax/minimax-m3:free",
      taskType,
      category,
      wasFallback: true,
      reason: "fallback — no enabled models",
    };
  }

  // Try to find model matching category
  const primary = enabledModels.find((m) => m.category === category);
  if (primary) {
    return {
      modelId: primary.modelId,
      taskType,
      category,
      wasFallback: false,
      reason: `matched category: ${category} (task: ${taskType})`,
    };
  }

  // Fallback: first enabled general model
  const fallback = enabledModels.find((m) => m.category === "general");
  if (fallback) {
    return {
      modelId: fallback.modelId,
      taskType,
      category,
      wasFallback: true,
      reason: `fallback — no model for category '${category}'`,
    };
  }

  // Last resort: first enabled (P5)
  return {
    modelId: enabledModels[0].modelId,
    taskType,
    category,
    wasFallback: true,
    reason: "fallback — first available",
  };
}

/**
 * Build fallback chain (P6: no duplicates, excludes primary)
 */
export function buildFallbackChain(
  primaryModelId: string,
  allowlist?: ModelEntry[]
): string[] {
  const models = allowlist ?? getDefaultModels();
  const chain = models
    .filter((m) => m.isEnabled && m.modelId !== primaryModelId)
    .map((m) => m.modelId);
  return [...new Set(chain)];
}
