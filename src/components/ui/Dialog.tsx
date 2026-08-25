"use client";

import { useEffect, useRef, type ReactNode } from "react";

interface DialogProps {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  actions?: ReactNode;
}

function Dialog({ open, onClose, title, children, actions }: DialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open) {
      dialog.showModal();
    } else {
      dialog.close();
    }
  }, [open]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const handleClose = () => onClose();
    dialog.addEventListener("close", handleClose);
    return () => dialog.removeEventListener("close", handleClose);
  }, [onClose]);

  return (
    <dialog
      ref={dialogRef}
      className={[
        "w-full max-w-md p-0",
        "rounded-[var(--radius-xl)]",
        "border border-[var(--color-border)]",
        "bg-[var(--color-surface)]",
        "shadow-[var(--shadow-lg)]",
        "backdrop:bg-black/40 backdrop:backdrop-blur-sm",
      ].join(" ")}
    >
      <div className="p-[var(--space-6)]">
        <h2 className="text-[var(--fs-lg)] font-[var(--fw-semibold)] text-[var(--color-text)] mb-[var(--space-4)]">
          {title}
        </h2>
        <div className="text-[var(--fs-base)] text-[var(--color-text-secondary)]">
          {children}
        </div>
        {actions && (
          <div className="flex justify-end gap-[var(--space-3)] mt-[var(--space-6)]">
            {actions}
          </div>
        )}
      </div>
    </dialog>
  );
}

export { Dialog, type DialogProps };
