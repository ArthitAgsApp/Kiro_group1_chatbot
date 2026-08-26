"use client";

import { signIn } from "next-auth/react";
import { Button } from "@/components/ui";

export default function LoginPage() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-[var(--color-surface-alt)]">
      <div className="w-full max-w-sm p-[var(--space-8)] bg-[var(--color-surface)] rounded-[var(--radius-xl)] shadow-[var(--shadow-lg)] border border-[var(--color-border)]">
        <div className="text-center mb-[var(--space-6)]">
          <h1 className="text-[var(--fs-2xl)] font-[var(--fw-bold)] text-[var(--color-text)]">
            AGS AI Chat
          </h1>
          <p className="text-[var(--fs-sm)] text-[var(--color-text-secondary)] mt-[var(--space-2)]">
            Enterprise LLM Gateway & Developer Assistant
          </p>
        </div>

        <Button
          variant="primary"
          size="lg"
          className="w-full"
          onClick={() => signIn("github", { callbackUrl: "/" })}
        >
          <svg width="20" height="20" viewBox="0 0 20 20" fill="currentColor">
            <path
              fillRule="evenodd"
              clipRule="evenodd"
              d="M10 0C4.477 0 0 4.477 0 10c0 4.42 2.865 8.166 6.839 9.489.5.092.682-.217.682-.482 0-.237-.009-.866-.013-1.7-2.782.604-3.369-1.34-3.369-1.34-.454-1.156-1.11-1.463-1.11-1.463-.908-.62.069-.608.069-.608 1.003.07 1.531 1.03 1.531 1.03.892 1.529 2.341 1.087 2.91.831.092-.646.35-1.086.636-1.337-2.22-.252-4.555-1.11-4.555-4.943 0-1.091.39-1.984 1.029-2.683-.103-.253-.446-1.27.098-2.647 0 0 .84-.268 2.75 1.026A9.564 9.564 0 0110 4.844c.85.004 1.705.115 2.504.337 1.909-1.294 2.747-1.026 2.747-1.026.546 1.377.203 2.394.1 2.647.64.699 1.028 1.592 1.028 2.683 0 3.842-2.339 4.687-4.566 4.935.359.309.678.919.678 1.852 0 1.336-.012 2.415-.012 2.743 0 .267.18.578.688.48C17.138 18.163 20 14.418 20 10c0-5.523-4.477-10-10-10z"
            />
          </svg>
          Sign in with GitHub
        </Button>

        <p className="text-[var(--fs-xs)] text-[var(--color-text-muted)] text-center mt-[var(--space-4)]">
          By signing in, you acknowledge our data handling policy
        </p>

        {/* Footer — attribution */}
        <div className="mt-[var(--space-6)] pt-[var(--space-4)] border-t border-[var(--color-border)]">
          <p className="flex items-center justify-center gap-[var(--space-2)] text-[var(--fs-xs)] text-[var(--color-text-muted)]">
            <svg
              width="14"
              height="14"
              viewBox="0 0 20 20"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M10 2l2.2 5.3 5.8.5-4.4 3.8 1.3 5.6L10 14.3 5.1 17.2l1.3-5.6L2 7.8l5.8-.5z" />
            </svg>
            Powered by Kiro
          </p>
        </div>
      </div>
    </div>
  );
}
