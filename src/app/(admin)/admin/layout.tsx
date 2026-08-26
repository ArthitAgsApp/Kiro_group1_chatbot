"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ThemeToggle } from "@/components/ui/ThemeToggle";

const adminNav = [
  { href: "/admin/models", label: "Models" },
  { href: "/admin/routing", label: "Routing Rules" },
  { href: "/admin/prompts", label: "System Prompts" },
  { href: "/admin/users", label: "Users" },
  { href: "/admin/usage", label: "Usage" },
  { href: "/admin/audit", label: "Audit Log" },
];

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  return (
    <div className="min-h-screen bg-[var(--color-surface-alt)]">
      {/* Header */}
      <header className="h-[var(--header-h)] bg-[var(--color-surface)] border-b border-[var(--color-border)] flex items-center justify-between px-[var(--content-px)]">
        <div className="flex items-center">
          <Link href="/" className="text-[var(--fs-lg)] font-[var(--fw-semibold)] text-[var(--color-text)] hover:text-[var(--color-primary)] transition-colors">
            AGS AI Chat
          </Link>
          <span className="mx-[var(--space-3)] text-[var(--color-text-muted)]">/</span>
          <span className="text-[var(--fs-base)] font-[var(--fw-medium)] text-[var(--color-text-secondary)]">Admin</span>
        </div>
        <ThemeToggle />
      </header>

      <div className="flex">
        {/* Sidebar nav */}
        <aside className="w-[var(--sidebar-w)] p-[var(--space-4)] hidden lg:block">
          <nav className="flex flex-col gap-[var(--space-1)]">
            {adminNav.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className={[
                  "px-[var(--space-3)] py-[var(--space-2)] rounded-[var(--radius-md)] text-[var(--fs-sm)] font-[var(--fw-medium)] transition-colors",
                  pathname === item.href
                    ? "bg-[var(--color-primary-light)] text-[var(--color-primary)]"
                    : "text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-hover)] hover:text-[var(--color-text)]",
                ].join(" ")}
              >
                {item.label}
              </Link>
            ))}
          </nav>
        </aside>

        {/* Content */}
        <main className="flex-1 p-[var(--space-6)] max-w-[var(--container-max)]">
          {children}
        </main>
      </div>
    </div>
  );
}
