"use client";

import { ThemeToggle } from "@/components/ui/ThemeToggle";

interface HeaderProps {
  userName?: string;
  userRole?: string;
  onToggleSidebar?: () => void;
}

function Header({ userName, userRole, onToggleSidebar }: HeaderProps) {
  return (
    <header
      className="fixed top-0 left-0 right-0 z-30 flex items-center justify-between px-[var(--content-px)] bg-[var(--color-surface)] border-b border-[var(--color-border)]"
      style={{ height: "var(--header-h)" }}
    >
      {/* Left: hamburger (mobile) + logo */}
      <div className="flex items-center gap-[var(--space-3)]">
        <button
          type="button"
          onClick={onToggleSidebar}
          className="lg:hidden p-[var(--space-2)] rounded-[var(--radius-md)] hover:bg-[var(--color-surface-hover)] transition-colors duration-[var(--dur-fast)]"
          aria-label="Toggle sidebar"
        >
          <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
            <path d="M3 5h14M3 10h14M3 15h14" />
          </svg>
        </button>
        <span className="text-[var(--fs-lg)] font-[var(--fw-semibold)] text-[var(--color-text)]">
          AGS AI Chat
        </span>
      </div>

      {/* Right: theme toggle + user info */}
      <div className="flex items-center gap-[var(--space-3)]">
        <ThemeToggle />
        {userName && (
          <div className="flex items-center gap-[var(--space-2)]">
            <div className="w-8 h-8 rounded-[var(--radius-full)] bg-[var(--color-primary-light)] flex items-center justify-center text-[var(--fs-sm)] font-[var(--fw-semibold)] text-[var(--color-primary)]">
              {userName.charAt(0).toUpperCase()}
            </div>
            <div className="hidden sm:block">
              <p className="text-[var(--fs-sm)] font-[var(--fw-medium)] text-[var(--color-text)] leading-tight">
                {userName}
              </p>
              {userRole && (
                <p className="text-[var(--fs-xs)] text-[var(--color-text-muted)] leading-tight">
                  {userRole}
                </p>
              )}
            </div>
          </div>
        )}
      </div>
    </header>
  );
}

export { Header };
