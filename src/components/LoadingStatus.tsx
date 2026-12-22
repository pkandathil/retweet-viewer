import type { Ref } from "react";
import { cn } from "@/lib/cn";

export interface LoadingStatusProps {
  label: string;
  /** Attach to trigger loading the next page when this scrolls into view. */
  ref?: Ref<HTMLDivElement>;
  className?: string;
}

/** Spinner plus a short uppercase label, announced politely to screen readers. */
export function LoadingStatus({ label, ref, className }: LoadingStatusProps) {
  return (
    <div
      ref={ref}
      role="status"
      aria-live="polite"
      className={cn(
        "flex min-h-13 items-center justify-center gap-3 text-sm font-medium tracking-label text-ink-muted uppercase",
        className,
      )}
    >
      <span
        aria-hidden="true"
        className="block size-5.5 animate-spin rounded-full border-3 border-track border-t-ink motion-reduce:animate-none"
      />
      {label}
    </div>
  );
}
