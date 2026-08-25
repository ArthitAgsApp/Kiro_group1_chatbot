import type { ReactNode } from "react";

type BadgeVariant = "default" | "success" | "danger" | "warning" | "accent";

interface BadgeProps {
  variant?: BadgeVariant;
  children: ReactNode;
  className?: string;
}

const variantStyles: Record<BadgeVariant, string> = {
  default:
    "bg-[var(--color-surface-hover)] text-[var(--color-text-secondary)]",
  success:
    "bg-green-50 text-[var(--color-success)]",
  danger:
    "bg-red-50 text-[var(--color-danger)]",
  warning:
    "bg-amber-50 text-[var(--color-warning)]",
  accent:
    "bg-[var(--color-accent-light)] text-[var(--color-accent)]",
};

function Badge({ variant = "default", children, className = "" }: BadgeProps) {
  return (
    <span
      className={[
        "inline-flex items-center gap-1",
        "px-[var(--space-2)] py-0.5",
        "rounded-[var(--radius-full)]",
        "text-[var(--fs-xs)] font-[var(--fw-medium)]",
        "whitespace-nowrap",
        variantStyles[variant],
        className,
      ].join(" ")}
    >
      {children}
    </span>
  );
}

export { Badge, type BadgeProps, type BadgeVariant };
