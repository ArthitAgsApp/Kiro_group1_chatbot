"use client";

import { useEffect, useState } from "react";
import { Button, Badge } from "@/components/ui";

interface Model {
  id: string;
  name: string;
  contextLength: number;
  isEnabled: boolean;
  isDefault: boolean;
  pricing: number;
  category: string;
}

export default function ModelsPage() {
  const [models, setModels] = useState<Model[]>([]);

  useEffect(() => {
    fetch("/api/models").then((r) => r.json()).then(setModels).catch(() => {});
  }, []);

  const toggleEnabled = async (modelId: string, isEnabled: boolean) => {
    const res = await fetch(`/api/models/${encodeURIComponent(modelId)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isEnabled }),
    });
    if (res.ok) {
      setModels((prev) => prev.map((m) => m.id === modelId ? { ...m, isEnabled } : m));
    }
  };

  const setDefault = async (modelId: string) => {
    const res = await fetch(`/api/models/${encodeURIComponent(modelId)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isDefault: true }),
    });
    if (res.ok) {
      setModels((prev) => prev.map((m) => ({ ...m, isDefault: m.id === modelId })));
    }
  };

  return (
    <div>
      <h1 className="text-[var(--fs-2xl)] font-[var(--fw-bold)] text-[var(--color-text)] mb-[var(--space-6)]">Model Configuration</h1>

      <div className="bg-[var(--color-surface)] rounded-[var(--radius-lg)] border border-[var(--color-border)] overflow-hidden">
        <table className="w-full text-[var(--fs-sm)]">
          <thead>
            <tr className="border-b border-[var(--color-border)] bg-[var(--color-surface-alt)]">
              <th className="text-left px-[var(--space-4)] py-[var(--space-3)] font-[var(--fw-medium)]">Model</th>
              <th className="text-left px-[var(--space-4)] py-[var(--space-3)] font-[var(--fw-medium)]">Category</th>
              <th className="text-left px-[var(--space-4)] py-[var(--space-3)] font-[var(--fw-medium)]">Context</th>
              <th className="text-left px-[var(--space-4)] py-[var(--space-3)] font-[var(--fw-medium)]">Status</th>
              <th className="text-left px-[var(--space-4)] py-[var(--space-3)] font-[var(--fw-medium)]">Actions</th>
            </tr>
          </thead>
          <tbody>
            {models.map((model) => (
              <tr key={model.id} className="border-b border-[var(--color-border)] last:border-b-0">
                <td className="px-[var(--space-4)] py-[var(--space-3)]">
                  <div className="font-[var(--fw-medium)] text-[var(--color-text)]">{model.name}</div>
                  <div className="text-[var(--fs-xs)] text-[var(--color-text-muted)]">{model.id}</div>
                </td>
                <td className="px-[var(--space-4)] py-[var(--space-3)]">
                  <Badge variant="accent">{model.category}</Badge>
                </td>
                <td className="px-[var(--space-4)] py-[var(--space-3)] text-[var(--color-text-secondary)]">
                  {Math.round(model.contextLength / 1000)}K
                </td>
                <td className="px-[var(--space-4)] py-[var(--space-3)]">
                  <div className="flex items-center gap-[var(--space-2)]">
                    <Badge variant={model.isEnabled ? "success" : "danger"}>
                      {model.isEnabled ? "Enabled" : "Disabled"}
                    </Badge>
                    {model.isDefault && <Badge variant="accent">Default</Badge>}
                  </div>
                </td>
                <td className="px-[var(--space-4)] py-[var(--space-3)]">
                  <div className="flex gap-[var(--space-2)]">
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => toggleEnabled(model.id, !model.isEnabled)}
                    >
                      {model.isEnabled ? "Disable" : "Enable"}
                    </Button>
                    {!model.isDefault && model.isEnabled && (
                      <Button variant="ghost" size="sm" onClick={() => setDefault(model.id)}>
                        Set Default
                      </Button>
                    )}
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
