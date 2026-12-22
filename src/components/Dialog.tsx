"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { cn } from "@/lib/cn";

export interface DialogProps {
  open: boolean;
  onClose: () => void;
  label: string;
  /** Classes for the full-screen layer that positions the content. */
  layoutClassName?: string;
  backdrop?: "scrim" | "strong";
  children: ReactNode;
}

/**
 * A native modal <dialog>: focus is trapped, Escape closes it, and it stacks
 * above other dialogs. Clicking the empty area around the content closes it.
 */
export function Dialog({ open, onClose, label, layoutClassName, backdrop = "scrim", children }: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-label={label}
      onClose={() => open && onClose()}
      className={cn(
        "m-0 h-dvh max-h-none w-full max-w-none overflow-hidden bg-transparent p-0 text-ink",
        backdrop === "strong" ? "backdrop:bg-scrim-strong" : "backdrop:bg-scrim",
      )}
    >
      {open && (
        <div
          className={cn("box-border flex h-full w-full", layoutClassName)}
          onClick={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
        >
          {children}
        </div>
      )}
    </dialog>
  );
}
