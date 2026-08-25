"use client";

import { useState, type ReactNode } from "react";
import { Header } from "./Header";
import { Sidebar } from "./Sidebar";

interface AppShellProps {
  sidebarContent: ReactNode;
  children: ReactNode;
}

function AppShell({ sidebarContent, children }: AppShellProps) {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  return (
    <div className="min-h-screen">
      <Header
        userName="Developer"
        userRole="DEVELOPER"
        onToggleSidebar={() => setSidebarOpen(!sidebarOpen)}
      />

      <Sidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)}>
        {sidebarContent}
      </Sidebar>

      {/* Main content — offset for header + sidebar on desktop */}
      <main
        className="pt-[var(--header-h)] lg:pl-[var(--sidebar-w)]"
      >
        <div className="h-[calc(100dvh-var(--header-h))] flex flex-col">
          {children}
        </div>
      </main>
    </div>
  );
}

export { AppShell };
