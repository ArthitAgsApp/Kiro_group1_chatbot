"use client";

import { useEffect, useState } from "react";
import { Button, Badge } from "@/components/ui";

interface User { id: string; name: string | null; email: string | null; role: string; isActive: boolean; activeSessions: number; }

export default function UsersPage() {
  const [users, setUsers] = useState<User[]>([]);

  useEffect(() => { fetch("/api/users").then((r) => r.ok ? r.json() : []).then((data) => setUsers(Array.isArray(data) ? data : [])).catch(() => {}); }, []);

  const updateRole = async (id: string, role: string) => {
    await fetch(`/api/users/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ role }) });
    setUsers((p) => p.map((u) => u.id === id ? { ...u, role } : u));
  };

  const toggleActive = async (id: string, isActive: boolean) => {
    await fetch(`/api/users/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ isActive }) });
    setUsers((p) => p.map((u) => u.id === id ? { ...u, isActive } : u));
  };

  const revokeSessions = async (id: string) => {
    await fetch(`/api/users/${id}/sessions`, { method: "DELETE" });
    setUsers((p) => p.map((u) => u.id === id ? { ...u, activeSessions: 0 } : u));
  };

  return (
    <div>
      <h1 className="text-[var(--fs-2xl)] font-[var(--fw-bold)] text-[var(--color-text)] mb-[var(--space-6)]">User Management</h1>
      <div className="bg-[var(--color-surface)] rounded-[var(--radius-lg)] border border-[var(--color-border)] overflow-hidden">
        <table className="w-full text-[var(--fs-sm)]">
          <thead><tr className="border-b border-[var(--color-border)] bg-[var(--color-surface-alt)]">
            <th className="text-left px-[var(--space-4)] py-[var(--space-3)] font-[var(--fw-medium)]">User</th>
            <th className="text-left px-[var(--space-4)] py-[var(--space-3)] font-[var(--fw-medium)]">Role</th>
            <th className="text-left px-[var(--space-4)] py-[var(--space-3)] font-[var(--fw-medium)]">Status</th>
            <th className="text-left px-[var(--space-4)] py-[var(--space-3)] font-[var(--fw-medium)]">Actions</th>
          </tr></thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.id} className="border-b border-[var(--color-border)] last:border-b-0">
                <td className="px-[var(--space-4)] py-[var(--space-3)]">
                  <div className="font-[var(--fw-medium)]">{u.name || "—"}</div>
                  <div className="text-[var(--fs-xs)] text-[var(--color-text-muted)]">{u.email}</div>
                </td>
                <td className="px-[var(--space-4)] py-[var(--space-3)]">
                  <select value={u.role} onChange={(e) => updateRole(u.id, e.target.value)} className="text-[var(--fs-sm)] border border-[var(--color-border)] rounded-[var(--radius-sm)] px-2 py-1">
                    <option value="ADMIN">ADMIN</option>
                    <option value="TECH_LEAD">TECH_LEAD</option>
                    <option value="DEVELOPER">DEVELOPER</option>
                  </select>
                </td>
                <td className="px-[var(--space-4)] py-[var(--space-3)]">
                  <Badge variant={u.isActive ? "success" : "danger"}>{u.isActive ? "Active" : "Inactive"}</Badge>
                </td>
                <td className="px-[var(--space-4)] py-[var(--space-3)]">
                  <div className="flex gap-[var(--space-2)]">
                    <Button variant="secondary" size="sm" onClick={() => toggleActive(u.id, !u.isActive)}>
                      {u.isActive ? "Deactivate" : "Activate"}
                    </Button>
                    <Button variant="danger" size="sm" onClick={() => revokeSessions(u.id)}>
                      Revoke ({u.activeSessions})
                    </Button>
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
