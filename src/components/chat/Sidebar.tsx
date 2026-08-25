"use client";

import { type ReactNode } from "react";

interface SidebarProps {
  open: boolean;
  onClose: () => void;
  children: ReactNode;
}

function Sidebar({ open, onClose, children }: SidebarProps) {
  return (
    <>
      {/* Backdrop (mobile) */}
      {open && (
        <div
          className="fixed inset-0 z-40 bg-black/30 lg:hidden"
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      {/* Sidebar panel */}
      <aside
        className={[
          "fixed top-[var(--header-h)] bottom-0 left-0 z-40",
          "w-[var(--sidebar-w)]",
          "bg-[var(--color-surface)] border-r border-[var(--color-border)]",
          "flex flex-col",
          "transition-transform duration-[var(--dur-slow)] ease-[var(--ease-out)]",
          // Mobile: slide in/out
          open ? "translate-x-0" : "-translate-x-full",
          // Desktop: always visible
          "lg:translate-x-0",
        ].join(" ")}
      >
        {children}
      </aside>
    </>
  );
}

export { Sidebar };
