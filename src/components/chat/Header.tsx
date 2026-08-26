"use client";

import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { UserMenu } from "./UserMenu";

interface HeaderProps {
  onToggleSidebar?: () => void;
}

function Header({ onToggleSidebar }: HeaderProps) {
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

      {/* Right: theme toggle + user menu */}
      <div className="flex items-center gap-[var(--space-2)]">
        <ThemeToggle />
        <UserMenu />
      </div>
    </header>
  );
}

export { Header };
