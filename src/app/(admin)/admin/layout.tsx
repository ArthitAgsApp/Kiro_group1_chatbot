"use client";

import { useEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { UserMenu } from "@/components/chat/UserMenu";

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
  const router = useRouter();
  const { data: session, status } = useSession();

  const role = (session?.user as { role?: string } | undefined)?.role;
  const isAdmin = role === "ADMIN";

  /**
   * Defense-in-depth: กัน non-ADMIN ที่พิมพ์ URL ตรงเข้ามา
   * การบังคับสิทธิ์จริงอยู่ที่ service layer (guards.ts) ซึ่ง API ตอบ 403 อยู่แล้ว —
   * middleware อ่าน DB ไม่ได้เพราะรันบน Edge runtime จึงเช็ค role ที่ชั้นนี้เพิ่ม
   */
  useEffect(() => {
    if (status === "authenticated" && !isAdmin) {
      router.replace("/");
    }
  }, [status, isAdmin, router]);

  if (status === "loading") {
    return (
      <div className="min-h-screen bg-[var(--color-surface-alt)] flex items-center justify-center">
        <p className="text-[var(--fs-sm)] text-[var(--color-text-secondary)]">Loading…</p>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="min-h-screen bg-[var(--color-surface-alt)] flex items-center justify-center px-[var(--content-px)]">
        <div className="max-w-sm w-full text-center p-[var(--space-8)] bg-[var(--color-surface)] border border-[var(--color-border)] rounded-[var(--radius-xl)] shadow-[var(--shadow-sm)]">
          <p className="text-[var(--fs-lg)] font-[var(--fw-semibold)] text-[var(--color-text)]">
            Access denied
          </p>
          <p className="text-[var(--fs-sm)] text-[var(--color-text-secondary)] mt-[var(--space-2)]">
            หน้านี้สำหรับผู้ใช้สิทธิ์ ADMIN เท่านั้น
          </p>
          <Link
            href="/"
            className="inline-block mt-[var(--space-4)] px-[var(--space-4)] py-[var(--space-2)] min-h-[44px] rounded-[var(--radius-md)] bg-[var(--color-primary)] text-white text-[var(--fs-sm)] font-[var(--fw-semibold)] hover:bg-[var(--color-primary-hover)] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)] focus-visible:ring-offset-2"
          >
            กลับไปหน้าแชท
          </Link>
        </div>
      </div>
    );
  }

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
        <div className="flex items-center gap-[var(--space-2)]">
          <ThemeToggle />
          <UserMenu />
        </div>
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
