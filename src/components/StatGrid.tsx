import { formatCount } from "@/lib/format";
import type { Profile } from "@/lib/types";
import { cn } from "@/lib/cn";

export interface StatGridProps {
  profile: Pick<Profile, "followers" | "following" | "tweets">;
  /** `muted` sits on a white card; `surface` sits on the grey page. */
  tone?: "muted" | "surface";
  className?: string;
}

export function StatGrid({ profile, tone = "muted", className }: StatGridProps) {
  const stats = [
    { label: "Followers", value: profile.followers },
    { label: "Following", value: profile.following },
    { label: "Tweets", value: profile.tweets },
  ];
  return (
    <dl
      className={cn(
        "grid grid-cols-3 gap-1.5 rounded-2xl px-1.5 py-3 text-center sm:gap-2 sm:px-2",
        tone === "muted" ? "bg-surface-muted" : "bg-surface",
        className,
      )}
    >
      {stats.map((s) => (
        <div key={s.label} className="flex flex-col-reverse">
          <dt className="text-[11px] font-semibold tracking-label text-ink-muted uppercase sm:text-xs sm:font-medium">
            {s.label}
          </dt>
          <dd className="text-[19px] font-bold sm:text-xl">{formatCount(s.value)}</dd>
        </div>
      ))}
    </dl>
  );
}
