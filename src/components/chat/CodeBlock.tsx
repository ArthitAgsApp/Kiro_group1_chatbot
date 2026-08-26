"use client";

import { useState } from "react";
import { CodePreview, isPreviewable } from "./CodePreview";

interface CodeBlockProps {
  language: string;
  code: string;
}

function CodeBlock({ language, code }: CodeBlockProps) {
  const [copied, setCopied] = useState(false);
  const [showPreview, setShowPreview] = useState(false);

  const canPreview = isPreviewable(language);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // clipboard API may fail in some contexts
    }
  };

  return (
    <>
      <div className="my-[var(--space-3)] rounded-[var(--radius-md)] border border-[var(--color-border)] overflow-hidden bg-[var(--color-surface-alt)]">
        {/* Header */}
        <div className="flex items-center justify-between px-[var(--space-3)] py-[var(--space-1)] bg-[var(--color-surface-hover)] border-b border-[var(--color-border)]">
          <span className="text-[var(--fs-xs)] text-[var(--color-text-muted)] font-[var(--fw-medium)]">
            {language || "code"}
          </span>
          <div className="flex items-center gap-[var(--space-2)]">
            {canPreview && (
              <button
                type="button"
                onClick={() => setShowPreview(true)}
                className="text-[var(--fs-xs)] text-[var(--color-primary)] hover:text-[var(--color-primary-hover)] px-[var(--space-2)] py-0.5 rounded-[var(--radius-sm)] hover:bg-[var(--color-primary-light)] transition-colors duration-[var(--dur-fast)] font-[var(--fw-medium)]"
                aria-label="Preview code"
              >
                Preview
              </button>
            )}
            <button
              type="button"
              onClick={handleCopy}
              className="text-[var(--fs-xs)] text-[var(--color-text-muted)] hover:text-[var(--color-text)] px-[var(--space-2)] py-0.5 rounded-[var(--radius-sm)] hover:bg-[var(--color-surface)] transition-colors duration-[var(--dur-fast)]"
              aria-label="Copy code"
            >
              {copied ? "Copied" : "Copy"}
            </button>
          </div>
        </div>
        {/* Code */}
        <pre className="overflow-x-auto p-[var(--space-3)] text-[var(--fs-sm)] leading-relaxed">
          <code className="font-[var(--font-mono)] text-[var(--color-text)]">
            {code}
          </code>
        </pre>
      </div>

      {/* Preview panel */}
      {showPreview && (
        <CodePreview
          code={code}
          language={language}
          onClose={() => setShowPreview(false)}
        />
      )}
    </>
  );
}

export { CodeBlock };
