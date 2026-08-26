import type { ReactNode } from "react";

type BadgeVariant = "default" | "success" | "danger" | "warning" | "accent";

interface BadgeProps {
  variant?: BadgeVariant;
  children: ReactNode;
  className?: string;
}

const variantStyles: Record<BadgeVariant, string> = {
  default:
    "bg-[var(--badge-default-bg)] text-[var(--badge-default-text)]",
  success:
    "bg-[var(--badge-success-bg)] text-[var(--badge-success-text)]",
  danger:
    "bg-[var(--badge-danger-bg)] text-[var(--badge-danger-text)]",
  warning:
    "bg-[var(--badge-warning-bg)] text-[var(--badge-warning-text)]",
  accent:
    "bg-[var(--badge-accent-bg)] text-[var(--badge-accent-text)]",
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
