"use client";

import { useEffect } from "react";
import type { RetweetersClient } from "@/lib/client";
import type { MediaItem, Profile } from "@/lib/types";
import { useLoadMoreOnVisible } from "@/hooks/useLoadMoreOnVisible";
import { usePager } from "@/hooks/usePager";
import { Avatar } from "./Avatar";
import { Dialog } from "./Dialog";
import { CloseIcon } from "./icons";
import { LoadingStatus } from "./LoadingStatus";
import { MediaTile } from "./MediaTile";
import { StatGrid } from "./StatGrid";

export interface ProfileMediaDialogProps {
  profile: Profile | null;
  client: RetweetersClient;
  onClose: () => void;
  onOpenMedia: (item: MediaItem) => void;
}

const mediaKey = (item: MediaItem) => item.id;

export function ProfileMediaDialog({ profile, client, onClose, onOpenMedia }: ProfileMediaDialogProps) {
  return (
    <Dialog
      open={profile !== null}
      onClose={onClose}
      label={profile ? `@${profile.handle} media` : "Profile media"}
      layoutClassName="items-end pt-6 sm:items-center sm:justify-center sm:p-[clamp(12px,4vw,40px)]"
    >
      {profile && <ProfileMediaPanel key={profile.id} profile={profile} client={client} onClose={onClose} onOpenMedia={onOpenMedia} />}
    </Dialog>
  );
}

function ProfileMediaPanel({ profile, client, onClose, onOpenMedia }: Omit<ProfileMediaDialogProps, "profile"> & { profile: Profile }) {
  const media = usePager<MediaItem>(mediaKey);
  const { start, loadMore } = media;

  useEffect(() => {
    start((cursor, signal) => client.getProfileMedia(profile.handle, cursor, signal));
  }, [start, client, profile.handle]);

  // Show the card's media straight away while the full list loads.
  const items = media.items.length > 0 ? media.items : profile.recentMedia;
  const sentinelRef = useLoadMoreOnVisible(loadMore, media.status === "ready" && media.hasMore, media.items.length);

  return (
    <div className="box-border flex max-h-full w-full flex-col gap-5 overflow-y-auto rounded-t-3xl bg-canvas px-5 pt-4 pb-7 sm:max-w-275 sm:gap-7 sm:rounded-3xl sm:px-[clamp(20px,4vw,40px)] sm:pt-6 sm:pb-8">
      <button
        type="button"
        onClick={onClose}
        className="flex min-h-11 flex-none cursor-pointer items-center gap-2 self-end rounded-full border-2 border-ink bg-transparent px-4.5 text-[13px] font-bold tracking-label uppercase transition-colors hover:bg-ink hover:text-white sm:px-5 sm:text-sm"
      >
        <CloseIcon size={16} />
        Close
      </button>

      <header className="flex flex-col gap-5 sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-7 sm:border-b-2 sm:border-ink sm:pb-7">
        <div className="flex min-w-0 items-center gap-3.5 sm:flex-[1_1_240px] sm:gap-7">
          <Avatar profile={profile} size="lg" />
          <div className="min-w-0 flex-1">
            <h2 className="m-0 text-[28px] leading-[1.05] font-bold break-words uppercase sm:text-[clamp(28px,4vw,44px)]">
              {profile.name}
            </h2>
            <a
              href={profile.profileUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-sm text-ink-muted no-underline sm:text-base"
            >
              @{profile.handle}
            </a>
          </div>
        </div>
        <StatGrid profile={profile} tone="surface" className="sm:min-w-80 sm:px-5" />
      </header>

      <div className="flex flex-col gap-1 border-t-2 border-ink pt-4 sm:flex-row sm:flex-wrap sm:items-baseline sm:justify-between sm:gap-x-6 sm:gap-y-2 sm:border-0 sm:pt-0">
        <h3 className="m-0 text-lg font-bold tracking-[0.02em] uppercase sm:text-[22px]">All media</h3>
        {media.total !== null && (
          <p className="m-0 text-[13px] text-ink-muted sm:text-sm">
            {media.total} posts with images or video, newest first
          </p>
        )}
      </div>

      <ul className="grid grid-cols-3 gap-1.5 sm:grid-cols-[repeat(auto-fill,minmax(180px,1fr))] sm:gap-2.5">
        {items.map((item, i) => (
          <li key={item.id}>
            <MediaTile item={item} position={i + 1} onOpen={onOpenMedia} size="md" />
          </li>
        ))}
      </ul>

      {media.status === "error" ? (
        <div className="flex flex-col items-center gap-3 text-center text-sm text-ink-muted">
          <p>Couldn&rsquo;t load more posts.</p>
          <button
            type="button"
            onClick={media.items.length ? loadMore : () => start((c, s) => client.getProfileMedia(profile.handle, c, s))}
            className="min-h-11 cursor-pointer rounded-full border-2 border-ink px-5 text-sm font-bold tracking-label text-ink uppercase"
          >
            Try again
          </button>
        </div>
      ) : (
        (media.status === "loading" || media.hasMore) && <LoadingStatus ref={sentinelRef} label="Loading more posts…" />
      )}
    </div>
  );
}
