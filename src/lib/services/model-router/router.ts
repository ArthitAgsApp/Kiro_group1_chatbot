/**
 * C5 — ModelRouter
 *
 * Properties:
 * - P5: คืน model ที่อยู่ใน allowlist เสมอ
 * - P6: fallback chain ไม่มีตัวซ้ำและไม่มี primary ปน
 */

import { classifyQuestion, type QuestionCategory } from "./classifier";

export interface ModelRoute {
  modelId: string;
  reason: string;
}

interface ModelEntry {
  modelId: string;
  category: string;
  isEnabled: boolean;
}

// Default config (จะถูก override จาก DB ใน Wave 5)
const DEFAULT_MODELS: ModelEntry[] = [
  { modelId: "minimax/minimax-m3:free", category: "general", isEnabled: true },
  { modelId: "z-ai/glm-5.2:free", category: "code", isEnabled: true },
  { modelId: "thinkingmachines/inkling:free", category: "general", isEnabled: true },
];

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
  const models = allowlist ?? DEFAULT_MODELS;
  const enabledModels = models.filter((m) => m.isEnabled);

  // Safety: if no models enabled, return first from full list (P5 — never empty)
  if (enabledModels.length === 0) {
    return {
      modelId: models[0]?.modelId ?? "minimax/minimax-m3:free",
      reason: "fallback — no enabled models",
    };
  }

  const category = classifyQuestion(message);

  // Try to find model matching category
  const primary = enabledModels.find((m) => m.category === category);
  if (primary) {
    return { modelId: primary.modelId, reason: `matched category: ${category}` };
  }

  // Fallback: first enabled general model
  const fallback = enabledModels.find((m) => m.category === "general");
  if (fallback) {
    return { modelId: fallback.modelId, reason: "fallback — no model for category" };
  }

  // Last resort: first enabled (P5 — always return something in allowlist)
  return { modelId: enabledModels[0].modelId, reason: "fallback — first available" };
}

/**
 * Build fallback chain for a given primary model
 * P6: ไม่มีตัวซ้ำและไม่มี primary ปน
 */
export function buildFallbackChain(
  primaryModelId: string,
  allowlist?: ModelEntry[]
): string[] {
  const models = allowlist ?? DEFAULT_MODELS;
  const chain = models
    .filter((m) => m.isEnabled && m.modelId !== primaryModelId)
    .map((m) => m.modelId);

  // Deduplicate (P6)
  return [...new Set(chain)];
}
