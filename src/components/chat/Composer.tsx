"use client";

import { useState, useRef, useCallback, type KeyboardEvent, type ChangeEvent } from "react";
import { Button } from "@/components/ui";
import { GitHubBrowser } from "./GitHubBrowser";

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
  const [githubFiles, setGithubFiles] = useState<Array<{ name: string; content: string }>>([]);
  const [fileError, setFileError] = useState("");
  const [showGithub, setShowGithub] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleSubmit = useCallback(() => {
    const trimmed = text.trim();
    if (!trimmed && files.length === 0 && githubFiles.length === 0) return;

    // Convert github files to File objects for unified handling
    const allFiles = [...files];
    for (const gf of githubFiles) {
      const blob = new Blob([gf.content], { type: "text/plain" });
      allFiles.push(new File([blob], gf.name, { type: "text/plain" }));
    }

    onSend(trimmed, allFiles);
    setText("");
    setFiles([]);
    setGithubFiles([]);
    setFileError("");
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
    }
  }, [text, files, githubFiles, onSend]);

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

      {/* GitHub files preview */}
      {githubFiles.length > 0 && (
        <div className="flex flex-wrap gap-[var(--space-2)] mb-[var(--space-2)]">
          {githubFiles.map((gf, i) => (
            <div
              key={`gh-${i}`}
              className="flex items-center gap-[var(--space-1)] px-[var(--space-2)] py-1 bg-[var(--badge-accent-bg)] rounded-[var(--radius-sm)] text-[var(--fs-xs)] text-[var(--badge-accent-text)]"
            >
              <svg width="12" height="12" viewBox="0 0 12 12" fill="currentColor"><path d="M6 0C2.69 0 0 2.69 0 6c0 2.65 1.72 4.9 4.1 5.69.3.06.41-.13.41-.29v-1.02c-1.67.36-2.02-.8-2.02-.8-.27-.7-.67-.88-.67-.88-.54-.37.04-.36.04-.36.6.04.92.62.92.62.53.91 1.4.65 1.75.5.05-.39.21-.65.38-.8-1.33-.15-2.73-.67-2.73-2.97 0-.66.23-1.19.62-1.61-.06-.15-.27-.76.06-1.59 0 0 .5-.16 1.65.62A5.7 5.7 0 016 2.9c.51 0 1.02.07 1.5.2 1.15-.78 1.65-.62 1.65-.62.33.83.12 1.44.06 1.59.39.42.62.95.62 1.61 0 2.3-1.4 2.81-2.74 2.96.22.19.41.55.41 1.11v1.65c0 .16.11.35.41.29C10.28 10.9 12 8.65 12 6c0-3.31-2.69-6-6-6z"/></svg>
              <span className="max-w-[180px] truncate">{gf.name}</span>
              <button
                type="button"
                onClick={() => setGithubFiles((prev) => prev.filter((_, j) => j !== i))}
                className="hover:text-[var(--color-danger)]"
                aria-label={`Remove ${gf.name}`}
              >
                <svg width="10" height="10" viewBox="0 0 10 10" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"><path d="M2 2l6 6M8 2l-6 6" /></svg>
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

        {/* GitHub button */}
        <button
          type="button"
          onClick={() => setShowGithub(true)}
          className="p-[var(--space-2)] rounded-[var(--radius-md)] text-[var(--color-text-muted)] hover:text-[var(--color-text)] hover:bg-[var(--color-surface-hover)] transition-colors duration-[var(--dur-fast)] min-w-[44px] min-h-[44px] flex items-center justify-center"
          aria-label="Add from GitHub"
          title="Add from GitHub"
          disabled={disabled || streaming}
        >
          <svg width="20" height="20" viewBox="0 0 20 20" fill="currentColor">
            <path fillRule="evenodd" clipRule="evenodd" d="M10 0C4.477 0 0 4.477 0 10c0 4.42 2.865 8.166 6.839 9.489.5.092.682-.217.682-.482 0-.237-.009-.866-.013-1.7-2.782.604-3.369-1.34-3.369-1.34-.454-1.156-1.11-1.463-1.11-1.463-.908-.62.069-.608.069-.608 1.003.07 1.531 1.03 1.531 1.03.892 1.529 2.341 1.087 2.91.831.092-.646.35-1.086.636-1.337-2.22-.252-4.555-1.11-4.555-4.943 0-1.091.39-1.984 1.029-2.683-.103-.253-.446-1.27.098-2.647 0 0 .84-.268 2.75 1.026A9.564 9.564 0 0110 4.844c.85.004 1.705.115 2.504.337 1.909-1.294 2.747-1.026 2.747-1.026.546 1.377.203 2.394.1 2.647.64.699 1.028 1.592 1.028 2.683 0 3.842-2.339 4.687-4.566 4.935.359.309.678.919.678 1.852 0 1.336-.012 2.415-.012 2.743 0 .267.18.578.688.48C17.138 18.163 20 14.418 20 10c0-5.523-4.477-10-10-10z" />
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
            disabled={disabled || (!text.trim() && files.length === 0 && githubFiles.length === 0)}
            aria-label="Send message"
          >
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M14 2L7 9M14 2l-5 12-2-5-5-2 12-5z" />
            </svg>
          </Button>
        )}
      </div>

      {/* GitHub Browser Modal */}
      <GitHubBrowser
        open={showGithub}
        onClose={() => setShowGithub(false)}
        onSelect={(content, filename) => {
          setGithubFiles((prev) => [...prev, { name: filename, content }]);
        }}
      />
    </div>
  );
}

export { Composer };
