"use client";

import { useState, useRef, useCallback, type KeyboardEvent, type ChangeEvent } from "react";
import { Button } from "@/components/ui";

interface ComposerProps {
  onSend: (content: string, files: File[]) => void;
  disabled?: boolean;
  streaming?: boolean;
  onStop?: () => void;
}

const MAX_ATTACHMENT_BYTES = 1_048_576; // 1MB

function Composer({ onSend, disabled, streaming, onStop }: ComposerProps) {
  const [text, setText] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [fileError, setFileError] = useState("");
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleSubmit = useCallback(() => {
    const trimmed = text.trim();
    if (!trimmed && files.length === 0) return;
    onSend(trimmed, files);
    setText("");
    setFiles([]);
    setFileError("");
    // Reset textarea height
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
    }
  }, [text, files, onSend]);

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      if (!disabled && !streaming) {
        handleSubmit();
      }
    }
  };

  const handleTextChange = (e: ChangeEvent<HTMLTextAreaElement>) => {
    setText(e.target.value);
    // Auto-resize
    const el = e.target;
    el.style.height = "auto";
    el.style.height = Math.min(el.scrollHeight, 200) + "px";
  };

  const handleFileSelect = (e: ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files;
    if (!selected) return;

    setFileError("");
    const newFiles: File[] = [];
    for (const file of Array.from(selected)) {
      if (file.size > MAX_ATTACHMENT_BYTES) {
        setFileError(`${file.name} exceeds 1MB limit`);
        continue;
      }
      newFiles.push(file);
    }
    setFiles((prev) => [...prev, ...newFiles]);
    // Reset input
    e.target.value = "";
  };

  const removeFile = (index: number) => {
    setFiles((prev) => prev.filter((_, i) => i !== index));
  };

  return (
    <div className="border-t border-[var(--color-border)] bg-[var(--color-surface)] p-[var(--space-4)]">
      {/* File preview */}
      {files.length > 0 && (
        <div className="flex flex-wrap gap-[var(--space-2)] mb-[var(--space-2)]">
          {files.map((file, i) => (
            <div
              key={`${file.name}-${i}`}
              className="flex items-center gap-[var(--space-1)] px-[var(--space-2)] py-1 bg-[var(--color-surface-hover)] rounded-[var(--radius-sm)] text-[var(--fs-xs)]"
            >
              <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.5">
                <path d="M7 1H3a1 1 0 00-1 1v8a1 1 0 001 1h6a1 1 0 001-1V4L7 1z" />
              </svg>
              <span className="max-w-[120px] truncate">{file.name}</span>
              <button
                type="button"
                onClick={() => removeFile(i)}
                className="text-[var(--color-text-muted)] hover:text-[var(--color-danger)]"
                aria-label={`Remove ${file.name}`}
              >
                <svg width="10" height="10" viewBox="0 0 10 10" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
                  <path d="M2 2l6 6M8 2l-6 6" />
                </svg>
              </button>
            </div>
          ))}
        </div>
      )}

      {fileError && (
        <p className="text-[var(--fs-xs)] text-[var(--color-danger)] mb-[var(--space-2)]">{fileError}</p>
      )}

      {/* Input row */}
      <div className="flex items-end gap-[var(--space-2)]">
        {/* Attach button */}
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="p-[var(--space-2)] rounded-[var(--radius-md)] text-[var(--color-text-muted)] hover:text-[var(--color-text)] hover:bg-[var(--color-surface-hover)] transition-colors duration-[var(--dur-fast)] min-w-[44px] min-h-[44px] flex items-center justify-center"
          aria-label="Attach file"
          disabled={disabled || streaming}
        >
          <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
            <path d="M14.5 10.5l-5 5a3.5 3.5 0 01-5-5l6-6a2.5 2.5 0 013.5 3.5l-6 6a1.5 1.5 0 01-2-2l5-5" />
          </svg>
        </button>
        <input
          ref={fileInputRef}
          type="file"
          className="hidden"
          onChange={handleFileSelect}
          multiple
          accept=".txt,.md,.json,.ts,.tsx,.js,.jsx,.py,.yaml,.yml,.csv,.log"
        />

        {/* Textarea */}
        <textarea
          ref={textareaRef}
          value={text}
          onChange={handleTextChange}
          onKeyDown={handleKeyDown}
          placeholder="Type a message... (Enter to send, Shift+Enter for new line)"
          disabled={disabled || streaming}
          rows={1}
          className={[
            "flex-1 resize-none px-[var(--space-3)] py-[var(--space-2)]",
            "rounded-[var(--radius-md)] border border-[var(--color-border)]",
            "bg-[var(--color-surface)] text-[var(--color-text)] text-[var(--fs-base)]",
            "placeholder:text-[var(--color-text-muted)]",
            "focus:outline-none focus:border-[var(--color-primary)] focus:ring-2 focus:ring-[var(--color-primary)]/20",
            "disabled:opacity-50",
            "max-h-[200px]",
          ].join(" ")}
        />

        {/* Send / Stop button */}
        {streaming ? (
          <Button variant="danger" size="md" onClick={onStop} aria-label="Stop generation">
            <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
              <rect x="3" y="3" width="10" height="10" rx="1" />
            </svg>
          </Button>
        ) : (
          <Button
            variant="primary"
            size="md"
            onClick={handleSubmit}
            disabled={disabled || (!text.trim() && files.length === 0)}
            aria-label="Send message"
          >
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M14 2L7 9M14 2l-5 12-2-5-5-2 12-5z" />
            </svg>
          </Button>
        )}
      </div>
    </div>
  );
}

export { Composer };
