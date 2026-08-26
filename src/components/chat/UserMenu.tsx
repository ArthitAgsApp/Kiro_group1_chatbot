"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSession, signOut } from "next-auth/react";

interface SessionUser {
  name?: string | null;
  email?: string | null;
  image?: string | null;
  role?: string;
}

/**
 * UserMenu — dropdown บัญชีผู้ใช้ใน header
 *
 * - แสดงชื่อ / อีเมล / role จาก session จริง (ไม่ hardcode)
 * - ADMIN เห็นลิงก์ไป Admin Dashboard
 * - ปุ่ม Sign out กลับไปหน้า /login
 *
 * Accessibility: aria-haspopup/expanded, role="menu", ปิดด้วย Escape หรือคลิกนอกกล่อง,
 * focus-visible ring, tap target >= 44px
 */
function UserMenu() {
  const { data: session, status } = useSession();
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;

    function handlePointerDown(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
        triggerRef.current?.focus();
      }
    }

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  // Loading — placeholder กัน layout shift
  if (status === "loading") {
    return (
      <div
        className="w-9 h-9 rounded-[var(--radius-full)] bg-[var(--color-surface-hover)] animate-pulse"
        aria-hidden="true"
      />
    );
  }

  if (!session?.user) return null;

  const user = session.user as SessionUser;
  const displayName = user.name ?? user.email ?? "User";
  const role = user.role ?? "DEVELOPER";
  const isAdmin = role === "ADMIN";
  const initial = displayName.charAt(0).toUpperCase();

  return (
    <div ref={containerRef} className="relative">
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label="User menu"
        className="flex items-center gap-[var(--space-2)] p-[var(--space-1)] pr-[var(--space-2)] min-h-[44px] rounded-[var(--radius-full)] hover:bg-[var(--color-surface-hover)] transition-colors duration-[var(--dur-fast)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)] focus-visible:ring-offset-2"
      >
        {user.image ? (
          /* eslint-disable-next-line @next/next/no-img-element */
          <img
            src={user.image}
            alt=""
            width={32}
            height={32}
            referrerPolicy="no-referrer"
            className="w-8 h-8 rounded-[var(--radius-full)] object-contain bg-[var(--color-surface-hover)]"
          />
        ) : (
          <span className="w-8 h-8 rounded-[var(--radius-full)] bg-[var(--color-primary-light)] flex items-center justify-center text-[var(--fs-sm)] font-[var(--fw-semibold)] text-[var(--color-primary)]">
            {initial}
          </span>
        )}

        <span className="hidden sm:block text-left max-w-[140px]">
          <span className="block text-[var(--fs-sm)] font-[var(--fw-medium)] text-[var(--color-text)] leading-tight truncate">
            {displayName}
          </span>
          <span className="block text-[var(--fs-xs)] text-[var(--color-text-muted)] leading-tight">
            {role}
          </span>
        </span>

        <svg
          width="16"
          height="16"
          viewBox="0 0 20 20"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.75"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={[
            "text-[var(--color-text-muted)] transition-transform duration-[var(--dur-fast)]",
            open ? "rotate-180" : "",
          ].join(" ")}
          aria-hidden="true"
        >
          <path d="M5 8l5 5 5-5" />
        </svg>
      </button>

      {open && (
        <div
          role="menu"
          aria-label="Account options"
          className="absolute right-0 top-full mt-[var(--space-2)] w-64 z-40 bg-[var(--color-surface)] border border-[var(--color-border)] rounded-[var(--radius-lg)] shadow-[var(--shadow-lg)] overflow-hidden"
        >
          {/* Account info */}
          <div className="px-[var(--space-4)] py-[var(--space-3)] border-b border-[var(--color-border)]">
            <p className="text-[var(--fs-sm)] font-[var(--fw-semibold)] text-[var(--color-text)] truncate">
              {displayName}
            </p>
            {user.email && (
              <p className="text-[var(--fs-xs)] text-[var(--color-text-secondary)] truncate mt-[var(--space-1)]">
                {user.email}
              </p>
            )}
            <span className="inline-flex items-center gap-[var(--space-1)] mt-[var(--space-2)] px-[var(--space-2)] py-0.5 rounded-[var(--radius-full)] text-[var(--fs-xs)] font-[var(--fw-medium)] bg-[var(--badge-default-bg)] text-[var(--badge-default-text)]">
              <svg width="12" height="12" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <circle cx="10" cy="6.5" r="3.5" />
                <path d="M3.5 17c0-3.038 2.91-5.5 6.5-5.5s6.5 2.462 6.5 5.5" />
              </svg>
              {role}
            </span>
          </div>

          {/* Actions */}
          <div className="p-[var(--space-1)]">
            {isAdmin && (
              <Link
                href="/admin/models"
                role="menuitem"
                onClick={() => setOpen(false)}
                className="flex items-center gap-[var(--space-3)] px-[var(--space-3)] py-[var(--space-2)] min-h-[44px] rounded-[var(--radius-md)] text-[var(--fs-sm)] font-[var(--fw-medium)] text-[var(--color-text)] hover:bg-[var(--color-surface-hover)] transition-colors duration-[var(--dur-fast)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)]"
              >
                <svg width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <rect x="2.5" y="2.5" width="6" height="6" rx="1.5" />
                  <rect x="11.5" y="2.5" width="6" height="6" rx="1.5" />
                  <rect x="2.5" y="11.5" width="6" height="6" rx="1.5" />
                  <rect x="11.5" y="11.5" width="6" height="6" rx="1.5" />
                </svg>
                Admin Dashboard
              </Link>
            )}

            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false);
                void signOut({ callbackUrl: "/login" });
              }}
              className="w-full flex items-center gap-[var(--space-3)] px-[var(--space-3)] py-[var(--space-2)] min-h-[44px] rounded-[var(--radius-md)] text-[var(--fs-sm)] font-[var(--fw-medium)] text-[var(--color-danger)] hover:bg-[var(--badge-danger-bg)] transition-colors duration-[var(--dur-fast)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-danger)]"
            >
              <svg width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M8 17H4.5A1.5 1.5 0 013 15.5v-11A1.5 1.5 0 014.5 3H8" />
                <path d="M13 13.5l3.5-3.5L13 6.5" />
                <path d="M16.5 10H7" />
              </svg>
              Sign out
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export { UserMenu };
