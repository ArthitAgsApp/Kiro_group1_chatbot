"use client";

import { type ModelConfig } from "@/lib/data-access";
import { Badge } from "@/components/ui";

interface ModelSelectorProps {
  models: ModelConfig[];
  selectedModelId: string;
  onSelect: (modelId: string) => void;
}

function ModelSelector({ models, selectedModelId, onSelect }: ModelSelectorProps) {
  const selectedModel = models.find((m) => m.id === selectedModelId);

  return (
    <div className="relative">
      <select
        value={selectedModelId}
        onChange={(e) => onSelect(e.target.value)}
        className={[
          "h-8 pl-[var(--space-2)] pr-[var(--space-6)] py-0",
          "rounded-[var(--radius-md)] border border-[var(--color-border)]",
          "bg-[var(--color-surface)] text-[var(--color-text)] text-[var(--fs-sm)]",
          "hover:border-[var(--color-border-strong)]",
          "focus:border-[var(--color-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)]/20",
          "appearance-none cursor-pointer",
        ].join(" ")}
        aria-label="Select model"
      >
        <option value="auto">Auto (routing)</option>
        {models.map((model) => (
          <option key={model.id} value={model.id}>
            {model.name} — {Math.round(model.contextLength / 1000)}K ctx
          </option>
        ))}
      </select>

      {/* Selected model badge */}
      {selectedModel && selectedModelId !== "auto" && (
        <Badge variant="accent" className="ml-[var(--space-2)] hidden sm:inline-flex">
          {selectedModel.category}
        </Badge>
      )}
      {selectedModelId === "auto" && (
        <Badge variant="default" className="ml-[var(--space-2)] hidden sm:inline-flex">
          auto
        </Badge>
      )}
    </div>
  );
}

export { ModelSelector };
