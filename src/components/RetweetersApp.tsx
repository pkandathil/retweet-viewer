"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { httpClient, type RetweetersClient } from "@/lib/client";
import { parsePostUrl } from "@/lib/post-url";
import type { LookupErrorCode, MediaItem, Profile } from "@/lib/types";
import { useLoadMoreOnVisible } from "@/hooks/useLoadMoreOnVisible";
import { usePager } from "@/hooks/usePager";
import { LoadingStatus } from "./LoadingStatus";
import { MediaViewerDialog } from "./MediaViewerDialog";
import { ProfileCard } from "./ProfileCard";
import { ProfileCardSkeleton } from "./ProfileCardSkeleton";
import { ProfileMediaDialog } from "./ProfileMediaDialog";
import { SearchForm } from "./SearchForm";

const PROFILE_GRID = "grid grid-cols-1 gap-4 sm:grid-cols-[repeat(auto-fill,minmax(300px,1fr))] sm:gap-6";
/** Skeleton cards shown while the first page loads: two on a phone, six from sm up. */
const SKELETON_CARDS = 6;

export interface RetweetersAppProps {
  /** Where data comes from. Defaults to the app's /api routes. */
  client?: RetweetersClient;
  /** Pre-fills the box and searches straight away. */
  initialUrl?: string;
}

const profileKey = (profile: Profile) => profile.id;

export function RetweetersApp({ client = httpClient, initialUrl = "" }: RetweetersAppProps) {
  const [url, setUrl] = useState(initialUrl);
  const [invalidUrl, setInvalidUrl] = useState(false);
  const [activeProfile, setActiveProfile] = useState<Profile | null>(null);
  const [viewerItem, setViewerItem] = useState<MediaItem | null>(null);
  const profiles = usePager<Profile>(profileKey);
  const { start, reset, loadMore } = profiles;

  const search = useCallback(
    (value: string) => {
      if (!parsePostUrl(value)) {
        setInvalidUrl(true);
        reset();
        return;
      }
      setInvalidUrl(false);
      start(async (cursor, signal) => {
        const page = await client.findRetweeters(value, cursor, signal);
        return { items: page.profiles, nextCursor: page.nextCursor };
      });
    },
    [client, reset, start],
  );

  const searchedInitial = useRef(false);
  useEffect(() => {
    if (initialUrl && !searchedInitial.current) {
      searchedInitial.current = true;
      search(initialUrl);
    }
  }, [initialUrl, search]);

  function findRetweetersOf(postUrl: string) {
    setViewerItem(null);
    setActiveProfile(null);
    setUrl(postUrl);
    search(postUrl);
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
  }

  const firstPageLoading = profiles.status === "loading" && profiles.items.length === 0;
  const error: LookupErrorCode | null = invalidUrl
    ? "invalid_url"
    : profiles.status === "error" && profiles.items.length === 0
      ? profiles.error
      : null;

  const sentinelRef = useLoadMoreOnVisible(loadMore, profiles.status === "ready" && profiles.hasMore, profiles.items.length);

  return (
    <div className="flex-1">
      <section className="mx-auto box-border flex max-w-7xl flex-col items-start gap-4.5 px-5 pt-10 pb-9 sm:items-center sm:gap-6 sm:px-[clamp(20px,5vw,48px)] sm:pt-16 sm:pb-12 sm:text-center">
        <h1 className="m-0 text-[38px] leading-[1.02] font-bold tracking-[0.01em] uppercase sm:text-[clamp(36px,6vw,64px)]">
          Who retweeted this?
        </h1>
        <p className="m-0 max-w-140 text-base leading-normal text-ink-muted sm:text-lg">
          Paste a link to any post on X / Twitter to see every profile that reposted it, with their stats and latest
          media.
        </p>
        <SearchForm
          value={url}
          onChange={setUrl}
          onSubmit={search}
          pending={profiles.status === "loading"}
          error={error}
        />
      </section>

      <main className="mx-auto box-border max-w-7xl px-5 pb-9 sm:px-[clamp(20px,5vw,48px)] sm:pb-16">
        <div className="mb-5 border-t-2 border-ink sm:mb-8" />

        {profiles.status === "idle" && !invalidUrl && (
          <p className="m-0 py-4 text-center text-[15px] leading-normal text-ink-muted sm:py-6 sm:text-base">
            Press Find retweeters to see who reposted this post.
          </p>
        )}

        {firstPageLoading && (
          <>
            <LoadingStatus label="Finding retweeters…" className="pt-0 pb-5 sm:pb-8" />
            <div className={PROFILE_GRID}>
              {Array.from({ length: SKELETON_CARDS }, (_, i) => (
                <ProfileCardSkeleton key={i} delayMs={i * 150} className={i >= 2 ? "hidden sm:flex" : undefined} />
              ))}
            </div>
          </>
        )}

        {profiles.items.length > 0 && (
          <>
            <h2 className="sr-only">Profiles that reposted this post</h2>
            <ul className={PROFILE_GRID}>
              {profiles.items.map((p) => (
                <li key={p.id}>
                  <ProfileCard profile={p} onOpenMedia={setViewerItem} onViewMore={setActiveProfile} />
                </li>
              ))}
            </ul>

            <div className="flex justify-center pt-6 sm:pt-10">
              {profiles.status === "error" ? (
                <div className="flex flex-col items-center gap-3 text-center text-sm text-ink-muted">
                  <p>Couldn&rsquo;t load more profiles.</p>
                  <button
                    type="button"
                    onClick={loadMore}
                    className="min-h-11 cursor-pointer rounded-full border-2 border-ink px-5 text-sm font-bold tracking-label text-ink uppercase"
                  >
                    Try again
                  </button>
                </div>
              ) : profiles.hasMore ? (
                <LoadingStatus ref={sentinelRef} label="Loading more profiles…" />
              ) : (
                <p className="text-sm font-medium tracking-label text-ink-muted uppercase">
                  That&rsquo;s everyone &middot; {profiles.items.length} profiles
                </p>
              )}
            </div>
          </>
        )}
      </main>

      <ProfileMediaDialog
        profile={activeProfile}
        client={client}
        onClose={() => setActiveProfile(null)}
        onOpenMedia={setViewerItem}
      />
      <MediaViewerDialog item={viewerItem} onClose={() => setViewerItem(null)} onFindRetweeters={findRetweetersOf} />
    </div>
  );
}
