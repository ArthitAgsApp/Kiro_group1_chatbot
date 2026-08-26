"use client";

import { useState, useRef, useEffect } from "react";
import { Button } from "@/components/ui";

interface CodePreviewProps {
  code: string;
  language: string;
  onClose: () => void;
}

/**
 * Live preview panel for HTML/SVG/CSS code
 * Renders in a sandboxed iframe on the right side
 */
function CodePreview({ code, language, onClose }: CodePreviewProps) {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const [size, setSize] = useState<"mobile" | "tablet" | "desktop">("desktop");

  const sizeStyles = {
    mobile: "w-[375px]",
    tablet: "w-[768px]",
    desktop: "w-full",
  };

  // Build the HTML content for the iframe
  const htmlContent = buildPreviewHtml(code, language);

  useEffect(() => {
    if (iframeRef.current) {
      const doc = iframeRef.current.contentDocument;
      if (doc) {
        doc.open();
        doc.write(htmlContent);
        doc.close();
      }
    }
  }, [htmlContent]);

  return (
    <div className="fixed top-0 right-0 bottom-0 w-full max-w-[50vw] z-40 flex flex-col bg-[var(--color-surface)] border-l border-[var(--color-border)] shadow-[var(--shadow-lg)]">
      {/* Header */}
      <div className="flex items-center justify-between px-[var(--space-4)] py-[var(--space-2)] border-b border-[var(--color-border)] bg-[var(--color-surface-alt)]">
        <div className="flex items-center gap-[var(--space-3)]">
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" className="text-[var(--color-primary)]">
            <rect x="2" y="2" width="12" height="12" rx="1.5" />
            <path d="M2 5h12" />
            <circle cx="4" cy="3.5" r="0.5" fill="currentColor" />
            <circle cx="5.5" cy="3.5" r="0.5" fill="currentColor" />
            <circle cx="7" cy="3.5" r="0.5" fill="currentColor" />
          </svg>
          <span className="text-[var(--fs-sm)] font-[var(--fw-semibold)] text-[var(--color-text)]">
            Preview
          </span>
          <span className="text-[var(--fs-xs)] text-[var(--color-text-muted)]">
            ({language || "html"})
          </span>
        </div>

        <div className="flex items-center gap-[var(--space-2)]">
          {/* Responsive size buttons */}
          <div className="flex bg-[var(--color-surface-hover)] rounded-[var(--radius-md)] p-0.5">
            <button
              onClick={() => setSize("mobile")}
              className={`px-2 py-1 rounded-[var(--radius-sm)] text-[var(--fs-xs)] transition-colors ${size === "mobile" ? "bg-[var(--color-surface)] shadow-sm text-[var(--color-text)]" : "text-[var(--color-text-muted)]"}`}
              title="Mobile (375px)"
            >
              <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.2">
                <rect x="3" y="1" width="6" height="10" rx="1" />
              </svg>
            </button>
            <button
              onClick={() => setSize("tablet")}
              className={`px-2 py-1 rounded-[var(--radius-sm)] text-[var(--fs-xs)] transition-colors ${size === "tablet" ? "bg-[var(--color-surface)] shadow-sm text-[var(--color-text)]" : "text-[var(--color-text-muted)]"}`}
              title="Tablet (768px)"
            >
              <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.2">
                <rect x="2" y="1.5" width="8" height="9" rx="1" />
              </svg>
            </button>
            <button
              onClick={() => setSize("desktop")}
              className={`px-2 py-1 rounded-[var(--radius-sm)] text-[var(--fs-xs)] transition-colors ${size === "desktop" ? "bg-[var(--color-surface)] shadow-sm text-[var(--color-text)]" : "text-[var(--color-text-muted)]"}`}
              title="Desktop (full)"
            >
              <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.2">
                <rect x="1" y="2" width="10" height="7" rx="1" />
                <path d="M4 11h4M6 9v2" />
              </svg>
            </button>
          </div>

          <Button variant="secondary" size="sm" onClick={onClose}>
            Close
          </Button>
        </div>
      </div>

      {/* Preview iframe */}
      <div className="flex-1 overflow-auto flex justify-center bg-[var(--color-surface-alt)] p-[var(--space-4)]">
        <div className={`${sizeStyles[size]} h-full transition-all duration-[var(--dur-normal)]`}>
          <iframe
            ref={iframeRef}
            className="w-full h-full border border-[var(--color-border)] rounded-[var(--radius-md)] bg-white"
            sandbox="allow-scripts allow-same-origin"
            title="Code Preview"
          />
        </div>
      </div>
    </div>
  );
}

/**
 * Build full HTML document for preview
 */
function buildPreviewHtml(code: string, language: string): string {
  // If it's already a full HTML document, use as-is
  if (language === "html" && code.toLowerCase().includes("<!doctype") || code.toLowerCase().includes("<html")) {
    return code;
  }

  // If it's HTML fragment, wrap it
  if (language === "html" || language === "htm") {
    return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <style>
    body { font-family: system-ui, sans-serif; padding: 16px; margin: 0; }
    * { box-sizing: border-box; }
  </style>
</head>
<body>${code}</body>
</html>`;
  }

  // SVG
  if (language === "svg") {
    return `<!DOCTYPE html>
<html>
<head><style>body { display: flex; align-items: center; justify-content: center; min-height: 100vh; margin: 0; background: #f8f8f8; }</style></head>
<body>${code}</body>
</html>`;
  }

  // CSS — show with some example HTML
  if (language === "css") {
    return `<!DOCTYPE html>
<html>
<head>
  <style>${code}</style>
</head>
<body>
  <div class="container">
    <h1>Heading 1</h1>
    <h2>Heading 2</h2>
    <p>Paragraph text with <a href="#">a link</a> and <strong>bold text</strong>.</p>
    <button>Button</button>
    <ul><li>Item 1</li><li>Item 2</li><li>Item 3</li></ul>
  </div>
</body>
</html>`;
  }

  // JSX/TSX/React — wrap in basic setup (won't execute but shows structure)
  if (["jsx", "tsx"].includes(language)) {
    return `<!DOCTYPE html>
<html>
<head>
  <style>
    body { font-family: system-ui, sans-serif; padding: 16px; margin: 0; background: #1e1e1e; color: #d4d4d4; }
    pre { white-space: pre-wrap; font-family: 'JetBrains Mono', monospace; font-size: 13px; line-height: 1.5; }
  </style>
</head>
<body>
  <p style="color:#666; font-size:12px; margin-bottom:8px;">JSX/TSX preview (static render)</p>
  <pre>${escapeHtml(code)}</pre>
</body>
</html>`;
  }

  // Default: show as formatted code
  return `<!DOCTYPE html>
<html>
<head>
  <style>
    body { font-family: monospace; padding: 16px; margin: 0; background: #1e1e1e; color: #d4d4d4; font-size: 13px; line-height: 1.5; }
    pre { white-space: pre-wrap; }
  </style>
</head>
<body><pre>${escapeHtml(code)}</pre></body>
</html>`;
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

// Helper: check if a language is previewable
function isPreviewable(language: string): boolean {
  return ["html", "htm", "svg", "css", "jsx", "tsx"].includes(language.toLowerCase());
}

export { CodePreview, isPreviewable };
