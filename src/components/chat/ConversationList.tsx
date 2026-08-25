"use client";

import { type Conversation } from "@/lib/data-access";
import { Button } from "@/components/ui";

interface ConversationListProps {
  conversations: Conversation[];
  activeId?: string;
  onSelect: (id: string) => void;
  onDelete: (id: string) => void;
  onNew: () => void;
}

function ConversationList({ conversations, activeId, onSelect, onDelete, onNew }: ConversationListProps) {
  return (
    <div className="flex flex-col h-full">
      {/* New conversation button */}
      <div className="p-[var(--space-3)]">
        <Button variant="primary" size="sm" className="w-full" onClick={onNew}>
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <path d="M8 3v10M3 8h10" />
          </svg>
          New Chat
        </Button>
      </div>

      {/* Conversation list */}
      <div className="flex-1 overflow-y-auto px-[var(--space-2)]">
        {conversations.length === 0 ? (
          <p className="px-[var(--space-3)] py-[var(--space-4)] text-[var(--fs-sm)] text-[var(--color-text-muted)] text-center">
            No conversations yet
          </p>
        ) : (
          <ul className="flex flex-col gap-[var(--space-1)]" role="listbox" aria-label="Conversations">
            {conversations.map((conv) => (
              <li key={conv.id} role="option" aria-selected={conv.id === activeId}>
                <button
                  type="button"
                  onClick={() => onSelect(conv.id)}
                  className={[
                    "w-full text-left px-[var(--space-3)] py-[var(--space-2)] rounded-[var(--radius-md)]",
                    "transition-colors duration-[var(--dur-fast)]",
                    "group flex items-center justify-between gap-[var(--space-2)]",
                    conv.id === activeId
                      ? "bg-[var(--color-primary-light)] text-[var(--color-primary)]"
                      : "hover:bg-[var(--color-surface-hover)] text-[var(--color-text)]",
                  ].join(" ")}
                >
                  <div className="flex-1 min-w-0">
                    <p className="truncate text-[var(--fs-sm)] font-[var(--fw-medium)]">
                      {conv.title}
                    </p>
                    <p className="text-[var(--fs-xs)] text-[var(--color-text-muted)] mt-0.5">
                      {new Date(conv.updatedAt).toLocaleDateString("th-TH", { day: "numeric", month: "short" })}
                    </p>
                  </div>
                  {/* Delete button */}
                  <button
                    type="button"
                    onClick={(e) => { e.stopPropagation(); onDelete(conv.id); }}
                    className="opacity-0 group-hover:opacity-100 p-1 rounded hover:bg-[var(--color-danger)]/10 text-[var(--color-text-muted)] hover:text-[var(--color-danger)] transition-all duration-[var(--dur-fast)]"
                    aria-label={`Delete ${conv.title}`}
                  >
                    <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
                      <path d="M2.5 4h9M5.5 4V2.5h3V4M5.5 6.5v4M8.5 6.5v4M3.5 4l.5 7.5a1 1 0 001 1h4a1 1 0 001-1L10.5 4" />
                    </svg>
                  </button>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

export { ConversationList };
