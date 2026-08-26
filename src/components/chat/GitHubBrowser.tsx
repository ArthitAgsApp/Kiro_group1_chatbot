"use client";

import { useState, useCallback } from "react";
import { Button, Badge } from "@/components/ui";

interface GitHubFile {
  name: string;
  path: string;
  type: "file" | "dir";
  size: number;
  content?: string;
  repo?: string;
  ref?: string;
}

interface GitHubBrowserProps {
  open: boolean;
  onClose: () => void;
  onSelect: (content: string, filename: string) => void;
}

type View = "search" | "browse" | "url";

function GitHubBrowser({ open, onClose, onSelect }: GitHubBrowserProps) {
  const [view, setView] = useState<View>("search");
  const [query, setQuery] = useState("");
  const [repos, setRepos] = useState<any[]>([]);
  const [selectedRepo, setSelectedRepo] = useState("");
  const [currentPath, setCurrentPath] = useState("");
  const [items, setItems] = useState<GitHubFile[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [urlInput, setUrlInput] = useState("");
  const [pathHistory, setPathHistory] = useState<string[]>([]);

  const searchRepos = useCallback(async () => {
    if (query.length < 2) return;
    setLoading(true);
    setError("");
    try {
      const res = await fetch(`/api/github?action=repos&q=${encodeURIComponent(query)}`);
      if (res.ok) setRepos(await res.json());
      else setError("Search failed");
    } catch { setError("Network error"); }
    finally { setLoading(false); }
  }, [query]);

  const browseRepo = useCallback(async (repo: string, path: string = "") => {
    setLoading(true);
    setError("");
    setSelectedRepo(repo);
    setCurrentPath(path);
    try {
      const res = await fetch(`/api/github?action=contents&repo=${encodeURIComponent(repo)}&path=${encodeURIComponent(path)}`);
      if (res.ok) {
        const data = await res.json();
        setItems(Array.isArray(data) ? data : [data]);
        setView("browse");
      } else {
        const err = await res.json();
        setError(err.error?.message || "Failed to browse");
      }
    } catch { setError("Network error"); }
    finally { setLoading(false); }
  }, []);

  const selectFile = useCallback(async (file: GitHubFile) => {
    if (file.type === "dir") {
      setPathHistory((prev) => [...prev, currentPath]);
      browseRepo(selectedRepo, file.path);
      return;
    }

    setLoading(true);
    setError("");
    try {
      const res = await fetch(`/api/github?action=file&repo=${encodeURIComponent(selectedRepo)}&path=${encodeURIComponent(file.path)}`);
      if (res.ok) {
        const data = await res.json();
        onSelect(data.content, `${selectedRepo}/${data.path}`);
        onClose();
      } else {
        const err = await res.json();
        setError(err.error?.message || "Failed to read file");
      }
    } catch { setError("Network error"); }
    finally { setLoading(false); }
  }, [selectedRepo, browseRepo, currentPath, onSelect, onClose]);

  const handleUrl = useCallback(async () => {
    if (!urlInput.trim()) return;
    setLoading(true);
    setError("");
    try {
      const res = await fetch(`/api/github?action=url&url=${encodeURIComponent(urlInput.trim())}`);
      if (res.ok) {
        const data = await res.json();
        if (data.type === "file") {
          onSelect(data.content, `${data.repo}/${data.path}`);
          onClose();
        } else if (data.type === "directory") {
          setSelectedRepo(data.repo);
          setCurrentPath(data.path);
          setItems(data.items);
          setView("browse");
        }
      } else {
        const err = await res.json();
        setError(err.error?.message || "Invalid URL");
      }
    } catch { setError("Network error"); }
    finally { setLoading(false); }
  }, [urlInput, onSelect, onClose]);

  const goBack = () => {
    const prev = pathHistory[pathHistory.length - 1] ?? "";
    setPathHistory((h) => h.slice(0, -1));
    browseRepo(selectedRepo, prev);
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={onClose} />

      {/* Modal */}
      <div className="relative w-full max-w-2xl max-h-[80vh] bg-[var(--color-surface)] rounded-[var(--radius-xl)] border border-[var(--color-border)] shadow-[var(--shadow-lg)] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-[var(--space-4)] py-[var(--space-3)] border-b border-[var(--color-border)]">
          <div className="flex items-center gap-[var(--space-3)]">
            <svg width="20" height="20" viewBox="0 0 20 20" fill="currentColor" className="text-[var(--color-text)]">
              <path fillRule="evenodd" clipRule="evenodd" d="M10 0C4.477 0 0 4.477 0 10c0 4.42 2.865 8.166 6.839 9.489.5.092.682-.217.682-.482 0-.237-.009-.866-.013-1.7-2.782.604-3.369-1.34-3.369-1.34-.454-1.156-1.11-1.463-1.11-1.463-.908-.62.069-.608.069-.608 1.003.07 1.531 1.03 1.531 1.03.892 1.529 2.341 1.087 2.91.831.092-.646.35-1.086.636-1.337-2.22-.252-4.555-1.11-4.555-4.943 0-1.091.39-1.984 1.029-2.683-.103-.253-.446-1.27.098-2.647 0 0 .84-.268 2.75 1.026A9.564 9.564 0 0110 4.844c.85.004 1.705.115 2.504.337 1.909-1.294 2.747-1.026 2.747-1.026.546 1.377.203 2.394.1 2.647.64.699 1.028 1.592 1.028 2.683 0 3.842-2.339 4.687-4.566 4.935.359.309.678.919.678 1.852 0 1.336-.012 2.415-.012 2.743 0 .267.18.578.688.48C17.138 18.163 20 14.418 20 10c0-5.523-4.477-10-10-10z" />
            </svg>
            <h2 className="text-[var(--fs-lg)] font-[var(--fw-semibold)] text-[var(--color-text)]">
              Add from GitHub
            </h2>
          </div>
          <button onClick={onClose} className="p-1 text-[var(--color-text-muted)] hover:text-[var(--color-text)]">
            <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M5 5l10 10M15 5l-10 10" /></svg>
          </button>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-[var(--color-border)] px-[var(--space-4)]">
          <button onClick={() => setView("search")} className={`px-[var(--space-3)] py-[var(--space-2)] text-[var(--fs-sm)] font-[var(--fw-medium)] border-b-2 transition-colors ${view === "search" ? "border-[var(--color-primary)] text-[var(--color-primary)]" : "border-transparent text-[var(--color-text-muted)]"}`}>
            Search Repos
          </button>
          <button onClick={() => setView("url")} className={`px-[var(--space-3)] py-[var(--space-2)] text-[var(--fs-sm)] font-[var(--fw-medium)] border-b-2 transition-colors ${view === "url" ? "border-[var(--color-primary)] text-[var(--color-primary)]" : "border-transparent text-[var(--color-text-muted)]"}`}>
            Paste URL
          </button>
          {selectedRepo && (
            <button onClick={() => setView("browse")} className={`px-[var(--space-3)] py-[var(--space-2)] text-[var(--fs-sm)] font-[var(--fw-medium)] border-b-2 transition-colors ${view === "browse" ? "border-[var(--color-primary)] text-[var(--color-primary)]" : "border-transparent text-[var(--color-text-muted)]"}`}>
              Browse: {selectedRepo.split("/")[1]}
            </button>
          )}
        </div>

        {/* Error */}
        {error && (
          <div className="px-[var(--space-4)] py-[var(--space-2)] bg-[var(--badge-danger-bg)] text-[var(--badge-danger-text)] text-[var(--fs-sm)]">
            {error}
          </div>
        )}

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-[var(--space-4)]">
          {/* Search view */}
          {view === "search" && (
            <div>
              <div className="flex gap-[var(--space-2)] mb-[var(--space-4)]">
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && searchRepos()}
                  placeholder="Search public repositories..."
                  className="flex-1 h-9 px-[var(--space-3)] border border-[var(--color-border)] rounded-[var(--radius-md)] bg-[var(--color-surface)] text-[var(--fs-sm)] text-[var(--color-text)] placeholder:text-[var(--color-text-muted)]"
                />
                <Button size="sm" onClick={searchRepos} disabled={loading}>
                  {loading ? "..." : "Search"}
                </Button>
              </div>
              <div className="space-y-[var(--space-2)]">
                {repos.map((r) => (
                  <button
                    key={r.fullName}
                    onClick={() => browseRepo(r.fullName)}
                    className="w-full text-left p-[var(--space-3)] rounded-[var(--radius-md)] border border-[var(--color-border)] hover:bg-[var(--color-surface-hover)] transition-colors"
                  >
                    <div className="flex items-center gap-[var(--space-2)]">
                      <span className="font-[var(--fw-medium)] text-[var(--fs-sm)] text-[var(--color-text)]">{r.fullName}</span>
                      {r.language && <Badge variant="accent">{r.language}</Badge>}
                      <span className="text-[var(--fs-xs)] text-[var(--color-text-muted)]">★ {r.stars}</span>
                    </div>
                    {r.description && (
                      <p className="text-[var(--fs-xs)] text-[var(--color-text-secondary)] mt-1 line-clamp-1">{r.description}</p>
                    )}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* URL view */}
          {view === "url" && (
            <div>
              <p className="text-[var(--fs-sm)] text-[var(--color-text-secondary)] mb-[var(--space-3)]">
                Paste a GitHub URL to a file or folder:
              </p>
              <div className="flex gap-[var(--space-2)]">
                <input
                  value={urlInput}
                  onChange={(e) => setUrlInput(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && handleUrl()}
                  placeholder="https://github.com/owner/repo/blob/main/src/file.ts"
                  className="flex-1 h-9 px-[var(--space-3)] border border-[var(--color-border)] rounded-[var(--radius-md)] bg-[var(--color-surface)] text-[var(--fs-sm)] text-[var(--color-text)] placeholder:text-[var(--color-text-muted)]"
                />
                <Button size="sm" onClick={handleUrl} disabled={loading}>
                  {loading ? "..." : "Load"}
                </Button>
              </div>
              <p className="text-[var(--fs-xs)] text-[var(--color-text-muted)] mt-[var(--space-2)]">
                Supports: file URLs, folder URLs, repo root URLs (public repos only)
              </p>
            </div>
          )}

          {/* Browse view */}
          {view === "browse" && (
            <div>
              {/* Breadcrumb */}
              <div className="flex items-center gap-[var(--space-1)] mb-[var(--space-3)] text-[var(--fs-sm)]">
                <button onClick={() => browseRepo(selectedRepo, "")} className="text-[var(--color-primary)] hover:underline">
                  {selectedRepo}
                </button>
                {currentPath && currentPath.split("/").map((part, i, arr) => (
                  <span key={i} className="flex items-center gap-[var(--space-1)]">
                    <span className="text-[var(--color-text-muted)]">/</span>
                    <button
                      onClick={() => browseRepo(selectedRepo, arr.slice(0, i + 1).join("/"))}
                      className="text-[var(--color-primary)] hover:underline"
                    >
                      {part}
                    </button>
                  </span>
                ))}
                {currentPath && (
                  <button onClick={goBack} className="ml-auto text-[var(--fs-xs)] text-[var(--color-text-muted)] hover:text-[var(--color-text)]">
                    ← Back
                  </button>
                )}
              </div>

              {/* File list */}
              <div className="space-y-[var(--space-1)]">
                {items.map((item) => (
                  <button
                    key={item.path}
                    onClick={() => selectFile(item)}
                    className="w-full flex items-center gap-[var(--space-2)] px-[var(--space-3)] py-[var(--space-2)] rounded-[var(--radius-md)] hover:bg-[var(--color-surface-hover)] transition-colors text-left"
                  >
                    {item.type === "dir" ? (
                      <svg width="16" height="16" viewBox="0 0 16 16" fill="var(--color-warning)" className="flex-shrink-0">
                        <path d="M1 3.5A1.5 1.5 0 012.5 2h3.172a1.5 1.5 0 011.06.44l.658.658H13.5A1.5 1.5 0 0115 4.5v8a1.5 1.5 0 01-1.5 1.5h-11A1.5 1.5 0 011 12.5v-9z" />
                      </svg>
                    ) : (
                      <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="var(--color-text-muted)" strokeWidth="1.2" className="flex-shrink-0">
                        <path d="M4 1h5l4 4v9a1 1 0 01-1 1H4a1 1 0 01-1-1V2a1 1 0 011-1z" />
                        <path d="M9 1v4h4" />
                      </svg>
                    )}
                    <span className="text-[var(--fs-sm)] text-[var(--color-text)] flex-1">{item.name}</span>
                    {item.type === "file" && item.size > 0 && (
                      <span className="text-[var(--fs-xs)] text-[var(--color-text-muted)]">
                        {item.size > 1024 ? `${Math.round(item.size / 1024)}KB` : `${item.size}B`}
                      </span>
                    )}
                  </button>
                ))}
              </div>
            </div>
          )}

          {loading && items.length === 0 && repos.length === 0 && (
            <div className="flex justify-center py-8 text-[var(--color-text-muted)]">Loading...</div>
          )}
        </div>
      </div>
    </div>
  );
}

export { GitHubBrowser };
