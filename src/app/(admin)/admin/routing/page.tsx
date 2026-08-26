"use client";

import { useEffect, useState } from "react";
import { Button, Badge } from "@/components/ui";

const TASK_TYPES = [
  "general_qa", "code_generation", "code_review",
  "unit_test_generation", "refactor", "architecture_design", "quick_completion",
];

const AVAILABLE_MODELS = [
  "deepseek-v4-cloud", "kimi-k2.7-code", "qwen3.5:cloud",
  "minimax-m3", "glm5-cloud", "openrouter/google/gemini-3.1-flash-lite",
];

interface RoutingRule {
  id: string;
  taskType: string;
  modelId: string;
  priority: number;
  isActive: boolean;
  updatedAt: string;
}

export default function RoutingPage() {
  const [rules, setRules] = useState<RoutingRule[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editRule, setEditRule] = useState<Partial<RoutingRule>>({});

  const load = () => {
    setLoading(true);
    fetch("/api/routing-rules")
      .then((r) => r.ok ? r.json() : [])
      .then(setRules)
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, []);

  const save = async () => {
    const res = await fetch("/api/routing-rules", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(editRule),
    });
    if (res.ok) {
      setShowForm(false);
      setEditRule({});
      load();
    }
  };

  const remove = async (id: string) => {
    await fetch(`/api/routing-rules/${id}`, { method: "DELETE" });
    setRules((prev) => prev.filter((r) => r.id !== id));
  };

  if (loading) return <div className="flex justify-center py-12 text-[var(--color-text-muted)]">Loading...</div>;

  return (
    <div>
      <div className="flex items-center justify-between mb-[var(--space-6)]">
        <div>
          <h1 className="text-[var(--fs-2xl)] font-[var(--fw-bold)] text-[var(--color-text)]">Routing Rules</h1>
          <p className="text-[var(--fs-sm)] text-[var(--color-text-secondary)] mt-[var(--space-1)]">
            กำหนดว่าแต่ละ task type ควร route ไป model ไหน (priority ต่ำ = สำคัญกว่า)
          </p>
        </div>
        <Button variant="primary" size="sm" onClick={() => { setEditRule({}); setShowForm(true); }}>
          New Rule
        </Button>
      </div>

      {/* Form */}
      {showForm && (
        <div className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-[var(--radius-lg)] p-[var(--space-4)] mb-[var(--space-4)]">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-[var(--space-3)]">
            <div>
              <label className="block text-[var(--fs-xs)] font-[var(--fw-medium)] text-[var(--color-text-secondary)] mb-1">Task Type</label>
              <select
                value={editRule.taskType || ""}
                onChange={(e) => setEditRule({ ...editRule, taskType: e.target.value })}
                className="w-full h-9 px-[var(--space-2)] border border-[var(--color-border)] rounded-[var(--radius-md)] text-[var(--fs-sm)] bg-[var(--color-surface)]"
              >
                <option value="">Select...</option>
                {TASK_TYPES.map((t) => <option key={t} value={t}>{t.replace(/_/g, " ")}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-[var(--fs-xs)] font-[var(--fw-medium)] text-[var(--color-text-secondary)] mb-1">Model</label>
              <select
                value={editRule.modelId || ""}
                onChange={(e) => setEditRule({ ...editRule, modelId: e.target.value })}
                className="w-full h-9 px-[var(--space-2)] border border-[var(--color-border)] rounded-[var(--radius-md)] text-[var(--fs-sm)] bg-[var(--color-surface)]"
              >
                <option value="">Select...</option>
                {AVAILABLE_MODELS.map((m) => <option key={m} value={m}>{m}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-[var(--fs-xs)] font-[var(--fw-medium)] text-[var(--color-text-secondary)] mb-1">Priority (lower = higher)</label>
              <input
                type="number"
                value={editRule.priority ?? 100}
                onChange={(e) => setEditRule({ ...editRule, priority: parseInt(e.target.value) })}
                className="w-full h-9 px-[var(--space-2)] border border-[var(--color-border)] rounded-[var(--radius-md)] text-[var(--fs-sm)] bg-[var(--color-surface)]"
              />
            </div>
          </div>
          <div className="flex gap-[var(--space-2)] mt-[var(--space-3)]">
            <Button size="sm" onClick={save}>Save</Button>
            <Button variant="secondary" size="sm" onClick={() => setShowForm(false)}>Cancel</Button>
          </div>
        </div>
      )}

      {/* Rules table */}
      <div className="bg-[var(--color-surface)] rounded-[var(--radius-lg)] border border-[var(--color-border)] overflow-hidden">
        <table className="w-full text-[var(--fs-sm)]">
          <thead>
            <tr className="border-b border-[var(--color-border)] bg-[var(--color-surface-alt)]">
              <th className="text-left px-[var(--space-4)] py-[var(--space-3)] font-[var(--fw-medium)]">Task Type</th>
              <th className="text-left px-[var(--space-4)] py-[var(--space-3)] font-[var(--fw-medium)]">Model</th>
              <th className="text-left px-[var(--space-4)] py-[var(--space-3)] font-[var(--fw-medium)]">Priority</th>
              <th className="text-left px-[var(--space-4)] py-[var(--space-3)] font-[var(--fw-medium)]">Status</th>
              <th className="text-left px-[var(--space-4)] py-[var(--space-3)] font-[var(--fw-medium)]">Actions</th>
            </tr>
          </thead>
          <tbody>
            {rules.sort((a, b) => a.priority - b.priority).map((rule) => (
              <tr key={rule.id} className="border-b border-[var(--color-border)] last:border-b-0">
                <td className="px-[var(--space-4)] py-[var(--space-3)]">
                  <Badge variant="default">{rule.taskType.replace(/_/g, " ")}</Badge>
                </td>
                <td className="px-[var(--space-4)] py-[var(--space-3)]">
                  <Badge variant="accent">{rule.modelId}</Badge>
                </td>
                <td className="px-[var(--space-4)] py-[var(--space-3)] text-[var(--color-text-secondary)]">
                  {rule.priority}
                </td>
                <td className="px-[var(--space-4)] py-[var(--space-3)]">
                  <Badge variant={rule.isActive ? "success" : "danger"}>
                    {rule.isActive ? "Active" : "Inactive"}
                  </Badge>
                </td>
                <td className="px-[var(--space-4)] py-[var(--space-3)]">
                  <div className="flex gap-[var(--space-2)]">
                    <Button variant="secondary" size="sm" onClick={() => { setEditRule(rule); setShowForm(true); }}>
                      Edit
                    </Button>
                    <Button variant="danger" size="sm" onClick={() => remove(rule.id)}>
                      Delete
                    </Button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
