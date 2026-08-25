interface SkeletonProps {
  className?: string;
  width?: string;
  height?: string;
}

function Skeleton({ className = "", width, height }: SkeletonProps) {
  return (
    <div
      className={[
        "animate-pulse rounded-[var(--radius-md)]",
        "bg-[var(--color-surface-hover)]",
        className,
      ].join(" ")}
      style={{ width, height }}
      aria-hidden="true"
    />
  );
}

export { Skeleton, type SkeletonProps };
