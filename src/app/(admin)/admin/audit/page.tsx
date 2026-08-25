"use client";

import { useEffect, useState } from "react";
import { Badge } from "@/components/ui";

interface AuditEntry { id: string; userEmail?: string; action: string; resource?: string; result: string; model?: string; tokenCount?: number; createdAt: string; }

export default function AuditPage() {
  const [logs, setLogs] = useState<AuditEntry[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  useEffect(() => {
    fetch(`/api/audit?page=${page}&limit=20`)
      .then((r) => r.ok ? r.json() : { data: [], pagination: { totalPages: 1 } })
      .then((d) => { setLogs(d.data || []); setTotalPages(d.pagination?.totalPages || 1); })
      .catch(() => {});
  }, [page]);

  const resultVariant = (r: string) => {
    if (r === "success") return "success" as const;
    if (r === "blocked" || r === "error") return "danger" as const;
    if (r === "rate_limited") return "warning" as const;
    return "default" as const;
  };

  return (
    <div>
      <h1 className="text-[var(--fs-2xl)] font-[var(--fw-bold)] text-[var(--color-text)] mb-[var(--space-6)]">Audit Log</h1>
      <div className="bg-[var(--color-surface)] rounded-[var(--radius-lg)] border border-[var(--color-border)] overflow-hidden">
        <table className="w-full text-[var(--fs-sm)]">
          <thead><tr className="border-b border-[var(--color-border)] bg-[var(--color-surface-alt)]">
            <th className="text-left px-[var(--space-4)] py-[var(--space-3)] font-[var(--fw-medium)]">Time</th>
            <th className="text-left px-[var(--space-4)] py-[var(--space-3)] font-[var(--fw-medium)]">User</th>
            <th className="text-left px-[var(--space-4)] py-[var(--space-3)] font-[var(--fw-medium)]">Action</th>
            <th className="text-left px-[var(--space-4)] py-[var(--space-3)] font-[var(--fw-medium)]">Result</th>
            <th className="text-left px-[var(--space-4)] py-[var(--space-3)] font-[var(--fw-medium)]">Model</th>
          </tr></thead>
          <tbody>
            {logs.map((l) => (
              <tr key={l.id} className="border-b border-[var(--color-border)] last:border-b-0">
                <td className="px-[var(--space-4)] py-[var(--space-3)] text-[var(--color-text-muted)]">{new Date(l.createdAt).toLocaleString("th-TH")}</td>
                <td className="px-[var(--space-4)] py-[var(--space-3)]">{l.userEmail || "—"}</td>
                <td className="px-[var(--space-4)] py-[var(--space-3)] font-[var(--font-mono)] text-[var(--fs-xs)]">{l.action}</td>
                <td className="px-[var(--space-4)] py-[var(--space-3)]"><Badge variant={resultVariant(l.result)}>{l.result}</Badge></td>
                <td className="px-[var(--space-4)] py-[var(--space-3)] text-[var(--color-text-muted)]">{l.model || "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {totalPages > 1 && (
        <div className="flex justify-center gap-[var(--space-2)] mt-[var(--space-4)]">
          <button disabled={page <= 1} onClick={() => setPage(page - 1)} className="px-3 py-1 rounded border disabled:opacity-50">Prev</button>
          <span className="px-3 py-1 text-[var(--fs-sm)]">{page} / {totalPages}</span>
          <button disabled={page >= totalPages} onClick={() => setPage(page + 1)} className="px-3 py-1 rounded border disabled:opacity-50">Next</button>
        </div>
      )}
    </div>
  );
}
