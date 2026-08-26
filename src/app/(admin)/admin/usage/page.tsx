"use client";

import { useEffect, useState } from "react";
import { Badge } from "@/components/ui";

interface UsageData {
  period: { days: number; since: string };
  totals: { requests: number; tokens: number; blocked: number; rateLimited: number; uniqueUsers: number };
  byModel: Array<{ model: string; requests: number; tokens: number }>;
  daily: Array<{ date: string; requests: number; tokens: number }>;
}

function StatCard({ label, value, subtext }: { label: string; value: string | number; subtext?: string }) {
  return (
    <div className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-[var(--radius-lg)] p-[var(--space-4)]">
      <p className="text-[var(--fs-xs)] text-[var(--color-text-muted)] font-[var(--fw-medium)] uppercase tracking-wide">{label}</p>
      <p className="text-[var(--fs-2xl)] font-[var(--fw-bold)] text-[var(--color-text)] mt-[var(--space-1)]">{value}</p>
      {subtext && <p className="text-[var(--fs-xs)] text-[var(--color-text-secondary)] mt-[var(--space-1)]">{subtext}</p>}
    </div>
  );
}

export default function UsagePage() {
  const [data, setData] = useState<UsageData | null>(null);
  const [days, setDays] = useState(30);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    fetch(`/api/usage?days=${days}`)
      .then((r) => r.ok ? r.json() : null)
      .then(setData)
      .catch(() => setData(null))
      .finally(() => setLoading(false));
  }, [days]);

  if (loading) return <div className="flex justify-center py-12 text-[var(--color-text-muted)]">Loading...</div>;
  if (!data) return <div className="text-[var(--color-danger)] py-8">Failed to load usage data (ADMIN role required)</div>;

  return (
    <div>
      <div className="flex items-center justify-between mb-[var(--space-6)]">
        <h1 className="text-[var(--fs-2xl)] font-[var(--fw-bold)] text-[var(--color-text)]">Usage Dashboard</h1>
        <select
          value={days}
          onChange={(e) => setDays(parseInt(e.target.value))}
          className="text-[var(--fs-sm)] border border-[var(--color-border)] rounded-[var(--radius-md)] px-[var(--space-2)] py-[var(--space-1)] bg-[var(--color-surface)]"
        >
          <option value={7}>Last 7 days</option>
          <option value={30}>Last 30 days</option>
          <option value={90}>Last 90 days</option>
        </select>
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-[var(--space-4)] mb-[var(--space-6)]">
        <StatCard label="Total Requests" value={data.totals.requests.toLocaleString()} />
        <StatCard label="Total Tokens" value={data.totals.tokens.toLocaleString()} />
        <StatCard label="Unique Users" value={data.totals.uniqueUsers} />
        <StatCard label="Blocked" value={data.totals.blocked} subtext="sensitive data" />
        <StatCard label="Rate Limited" value={data.totals.rateLimited} />
      </div>

      {/* Per-model breakdown */}
      <div className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-[var(--radius-lg)] p-[var(--space-4)] mb-[var(--space-6)]">
        <h2 className="text-[var(--fs-lg)] font-[var(--fw-semibold)] text-[var(--color-text)] mb-[var(--space-4)]">Usage by Model</h2>
        {data.byModel.length === 0 ? (
          <p className="text-[var(--fs-sm)] text-[var(--color-text-muted)]">No usage data yet</p>
        ) : (
          <div className="space-y-[var(--space-3)]">
            {data.byModel.sort((a, b) => b.tokens - a.tokens).map((m) => {
              const maxTokens = Math.max(...data.byModel.map((x) => x.tokens), 1);
              const pct = Math.round((m.tokens / maxTokens) * 100);
              return (
                <div key={m.model}>
                  <div className="flex items-center justify-between mb-[var(--space-1)]">
                    <div className="flex items-center gap-[var(--space-2)]">
                      <Badge variant="accent">{m.model}</Badge>
                      <span className="text-[var(--fs-xs)] text-[var(--color-text-muted)]">{m.requests} requests</span>
                    </div>
                    <span className="text-[var(--fs-sm)] font-[var(--fw-medium)] text-[var(--color-text)]">{m.tokens.toLocaleString()} tokens</span>
                  </div>
                  <div className="h-2 bg-[var(--color-surface-hover)] rounded-[var(--radius-full)] overflow-hidden">
                    <div className="h-full bg-[var(--color-primary)] rounded-[var(--radius-full)] transition-all duration-[var(--dur-slow)]" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Daily trend */}
      {data.daily.length > 0 && (
        <div className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-[var(--radius-lg)] p-[var(--space-4)]">
          <h2 className="text-[var(--fs-lg)] font-[var(--fw-semibold)] text-[var(--color-text)] mb-[var(--space-4)]">Daily Activity</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-[var(--fs-sm)]">
              <thead>
                <tr className="border-b border-[var(--color-border)]">
                  <th className="text-left px-[var(--space-3)] py-[var(--space-2)] font-[var(--fw-medium)]">Date</th>
                  <th className="text-right px-[var(--space-3)] py-[var(--space-2)] font-[var(--fw-medium)]">Requests</th>
                  <th className="text-right px-[var(--space-3)] py-[var(--space-2)] font-[var(--fw-medium)]">Tokens</th>
                </tr>
              </thead>
              <tbody>
                {data.daily.slice(-10).reverse().map((d) => (
                  <tr key={d.date} className="border-b border-[var(--color-border)] last:border-b-0">
                    <td className="px-[var(--space-3)] py-[var(--space-2)] text-[var(--color-text-secondary)]">{d.date}</td>
                    <td className="px-[var(--space-3)] py-[var(--space-2)] text-right">{d.requests}</td>
                    <td className="px-[var(--space-3)] py-[var(--space-2)] text-right">{d.tokens.toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
