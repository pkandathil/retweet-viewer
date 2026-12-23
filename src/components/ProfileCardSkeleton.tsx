import type { CSSProperties } from "react";
import { cn } from "@/lib/cn";

export interface ProfileCardSkeletonProps {
  /** Delays the pulse, so a grid of skeletons ripples rather than blinking as one. */
  delayMs?: number;
  className?: string;
}

/** A pulsing bar or block. */
function Bone({ className, style }: { className?: string; style?: CSSProperties }) {
  return <div className={cn("animate-pulse bg-track/60 motion-reduce:animate-none", className)} style={style} />;
}

/**
 * A ProfileCard's shape while the profiles load: avatar, name, stats, a 3×3
 * media grid and the button. Decorative: the loading status beside it says
 * what is happening.
 */
export function ProfileCardSkeleton({ delayMs = 0, className }: ProfileCardSkeletonProps) {
  const style = { animationDelay: `${delayMs}ms` };
  return (
    <div
      aria-hidden="true"
      data-testid="profile-card-skeleton"
      className={cn("flex flex-col gap-4 rounded-3xl bg-surface p-4.5 sm:gap-4.5 sm:p-5", className)}
    >
      <div className="flex items-center gap-3 sm:gap-3.5">
        <Bone className="size-13 flex-none rounded-full sm:size-14" style={style} />
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <Bone className="h-4.5 w-3/5 rounded-full" style={style} />
          <Bone className="h-3.5 w-2/5 rounded-full" style={style} />
        </div>
      </div>

      <div className="grid grid-cols-3 gap-1.5 rounded-2xl bg-surface-muted px-1.5 py-3 sm:gap-2 sm:px-2">
        {[0, 1, 2].map((i) => (
          <div key={i} className="flex flex-col items-center gap-1.5">
            <Bone className="h-5 w-10 rounded-full" style={style} />
            <Bone className="h-3 w-14 rounded-full" style={style} />
          </div>
        ))}
      </div>

      <div className="grid grid-cols-3 gap-1.5">
        {Array.from({ length: 9 }, (_, i) => (
          <Bone key={i} className="aspect-square rounded-[10px]" style={style} />
        ))}
      </div>

      <div className="min-h-11 rounded-full border-2 border-track" />
    </div>
  );
}
