/**
 * GET /api/routing-rules — list routing rules (ADMIN)
 * POST /api/routing-rules — create/update routing rule (ADMIN)
 *
 * Routing rules map task type → model with priority.
 * Stored in-memory for MVP (would be DB table in production).
 */

import { requireSession } from "@/lib/auth/session";
import { requireRole } from "@/lib/auth/guards";
import { normalizeError, errorResponse } from "@/lib/errors";

// In-memory store for MVP (production would use DB table)
interface RoutingRule {
  id: string;
  taskType: string;
  modelId: string;
  priority: number;
  isActive: boolean;
  updatedAt: string;
}

// Default rules based on current router logic
const rules: RoutingRule[] = [
  { id: "r1", taskType: "general_qa", modelId: "deepseek-v4-cloud", priority: 10, isActive: true, updatedAt: new Date().toISOString() },
  { id: "r2", taskType: "code_generation", modelId: "kimi-k2.7-code", priority: 10, isActive: true, updatedAt: new Date().toISOString() },
  { id: "r3", taskType: "code_review", modelId: "kimi-k2.7-code", priority: 10, isActive: true, updatedAt: new Date().toISOString() },
  { id: "r4", taskType: "unit_test_generation", modelId: "kimi-k2.7-code", priority: 10, isActive: true, updatedAt: new Date().toISOString() },
  { id: "r5", taskType: "refactor", modelId: "glm5-cloud", priority: 10, isActive: true, updatedAt: new Date().toISOString() },
  { id: "r6", taskType: "architecture_design", modelId: "deepseek-v4-cloud", priority: 10, isActive: true, updatedAt: new Date().toISOString() },
  { id: "r7", taskType: "quick_completion", modelId: "qwen3.5:cloud", priority: 10, isActive: true, updatedAt: new Date().toISOString() },
];

let nextId = 8;

export async function GET() {
  try {
    const user = await requireSession();
    requireRole(user, "ADMIN");
    return Response.json(rules);
  } catch (err) {
    return errorResponse(normalizeError(err));
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireSession();
    requireRole(user, "ADMIN");

    const body = await request.json();
    const { id, taskType, modelId, priority, isActive } = body;

    if (id) {
      // Update existing
      const idx = rules.findIndex((r) => r.id === id);
      if (idx >= 0) {
        rules[idx] = { ...rules[idx], taskType, modelId, priority: priority ?? 100, isActive: isActive ?? true, updatedAt: new Date().toISOString() };
        return Response.json(rules[idx]);
      }
    }

    // Create new
    const rule: RoutingRule = {
      id: `r${nextId++}`,
      taskType: taskType || "general_qa",
      modelId: modelId || "deepseek-v4-cloud",
      priority: priority ?? 100,
      isActive: isActive ?? true,
      updatedAt: new Date().toISOString(),
    };
    rules.push(rule);
    return Response.json(rule, { status: 201 });
  } catch (err) {
    return errorResponse(normalizeError(err));
  }
}
