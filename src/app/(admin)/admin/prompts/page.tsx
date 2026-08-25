"use client";

import { useEffect, useState } from "react";
import { Button, Badge } from "@/components/ui";

interface Prompt { id: string; name: string; content: string; isActive: boolean; updatedAt: string; }

export default function PromptsPage() {
  const [prompts, setPrompts] = useState<Prompt[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [formName, setFormName] = useState("");
  const [formContent, setFormContent] = useState("");

  const load = () => fetch("/api/system-prompts").then((r) => r.ok ? r.json() : []).then(setPrompts).catch(() => {});
  useEffect(() => { load(); }, []);

  const create = async () => {
    const res = await fetch("/api/system-prompts", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: formName, content: formContent, isActive: false }) });
    if (res.ok) { setShowForm(false); setFormName(""); setFormContent(""); load(); }
  };

  const toggleActive = async (id: string, isActive: boolean) => {
    await fetch(`/api/system-prompts/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ isActive }) });
    load();
  };

  const remove = async (id: string) => {
    await fetch(`/api/system-prompts/${id}`, { method: "DELETE" });
    load();
  };

  const activeCount = prompts.filter((p) => p.isActive).length;

  return (
    <div>
      <div className="flex items-center justify-between mb-[var(--space-6)]">
        <h1 className="text-[var(--fs-2xl)] font-[var(--fw-bold)] text-[var(--color-text)]">System Prompts</h1>
        <div className="flex items-center gap-[var(--space-3)]">
          <span className="text-[var(--fs-sm)] text-[var(--color-text-secondary)]">Active: {activeCount}/5</span>
          <Button variant="primary" size="sm" onClick={() => setShowForm(true)}>New Prompt</Button>
        </div>
      </div>

      {showForm && (
        <div className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-[var(--radius-lg)] p-[var(--space-4)] mb-[var(--space-4)]">
          <input value={formName} onChange={(e) => setFormName(e.target.value)} placeholder="Prompt name" className="w-full mb-[var(--space-2)] px-[var(--space-3)] py-[var(--space-2)] border border-[var(--color-border)] rounded-[var(--radius-md)] text-[var(--fs-sm)]" />
          <textarea value={formContent} onChange={(e) => setFormContent(e.target.value)} placeholder="Prompt content..." rows={4} className="w-full mb-[var(--space-3)] px-[var(--space-3)] py-[var(--space-2)] border border-[var(--color-border)] rounded-[var(--radius-md)] text-[var(--fs-sm)] resize-none" />
          <div className="flex gap-[var(--space-2)]"><Button size="sm" onClick={create}>Save</Button><Button variant="secondary" size="sm" onClick={() => setShowForm(false)}>Cancel</Button></div>
        </div>
      )}

      <div className="flex flex-col gap-[var(--space-3)]">
        {prompts.map((p) => (
          <div key={p.id} className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-[var(--radius-lg)] p-[var(--space-4)]">
            <div className="flex items-center justify-between mb-[var(--space-2)]">
              <div className="flex items-center gap-[var(--space-2)]">
                <span className="font-[var(--fw-medium)] text-[var(--color-text)]">{p.name}</span>
                <Badge variant={p.isActive ? "success" : "default"}>{p.isActive ? "Active" : "Inactive"}</Badge>
              </div>
              <div className="flex gap-[var(--space-2)]">
                <Button variant="secondary" size="sm" onClick={() => toggleActive(p.id, !p.isActive)} disabled={!p.isActive && activeCount >= 5}>
                  {p.isActive ? "Deactivate" : "Activate"}
                </Button>
                <Button variant="danger" size="sm" onClick={() => remove(p.id)}>Delete</Button>
              </div>
            </div>
            <p className="text-[var(--fs-sm)] text-[var(--color-text-secondary)] line-clamp-2">{p.content}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
