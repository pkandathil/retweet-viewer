import type { MediaItem, Profile } from "@/lib/types";
import { Avatar } from "./Avatar";
import { MediaTile } from "./MediaTile";
import { StatGrid } from "./StatGrid";

export interface ProfileCardProps {
  profile: Profile;
  onOpenMedia: (item: MediaItem) => void;
  onViewMore: (profile: Profile) => void;
}

export function ProfileCard({ profile, onOpenMedia, onViewMore }: ProfileCardProps) {
  const media = profile.recentMedia.slice(0, 9);
  return (
    <article className="flex flex-col gap-4 rounded-3xl bg-surface p-4.5 sm:gap-4.5 sm:p-5">
      <header className="flex items-center gap-3 sm:gap-3.5">
        <Avatar profile={profile} />
        <a
          href={profile.profileUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="block min-w-0 flex-1 no-underline"
        >
          <h3 className="truncate text-[17px] leading-tight font-bold sm:text-lg">{profile.name}</h3>
          <p className="truncate text-sm text-ink-muted">@{profile.handle}</p>
        </a>
      </header>

      <StatGrid profile={profile} />

      {media.length > 0 ? (
        <ul className="grid grid-cols-3 gap-1.5" aria-label={`Latest media from @${profile.handle}`}>
          {media.map((item, i) => (
            <li key={item.id}>
              <MediaTile item={item} position={i + 1} onOpen={onOpenMedia} />
            </li>
          ))}
        </ul>
      ) : (
        <p className="rounded-2xl bg-surface-muted px-4 py-8 text-center text-sm text-ink-muted">
          No images or videos yet.
        </p>
      )}

      <button
        type="button"
        onClick={() => onViewMore(profile)}
        // Nothing more to show for a profile with no images or videos.
        disabled={media.length === 0}
        aria-label={`View more from @${profile.handle}`}
        className="min-h-11 cursor-pointer rounded-full border-2 border-ink bg-transparent text-sm font-bold tracking-label uppercase transition-colors enabled:hover:bg-ink enabled:hover:text-white disabled:cursor-not-allowed disabled:border-track disabled:text-ink-muted"
      >
        View more
      </button>
    </article>
  );
}
