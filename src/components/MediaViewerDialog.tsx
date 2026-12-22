"use client";

import Image from "next/image";
import type { MediaItem } from "@/lib/types";
import { Dialog } from "./Dialog";
import { ArrowRightIcon, CloseIcon } from "./icons";
import { VideoPlayer } from "./VideoPlayer";

export interface MediaViewerDialogProps {
  item: MediaItem | null;
  onClose: () => void;
  /** Start a new search for who retweeted the post this media is from. */
  onFindRetweeters: (postUrl: string) => void;
}

export function MediaViewerDialog({ item, onClose, onFindRetweeters }: MediaViewerDialogProps) {
  const label = item?.kind === "video" ? "Video" : "Image";
  const src = item?.fullUrl ?? item?.thumbnailUrl;

  return (
    <Dialog
      open={item !== null}
      onClose={onClose}
      label={label}
      backdrop="strong"
      layoutClassName="relative flex-col items-center justify-center gap-4 px-3 py-18 sm:gap-5 sm:p-[clamp(12px,4vw,40px)]"
    >
      {item && (
        <>
          <button
            type="button"
            aria-label="Close"
            onClick={onClose}
            className="absolute top-4 right-4 flex size-11 cursor-pointer items-center justify-center rounded-full border-0 bg-surface text-ink"
          >
            <CloseIcon size={16} />
          </button>

          <div
            className="relative max-h-[70dvh] w-full max-w-190 overflow-hidden rounded-[14px] sm:rounded-2xl"
            style={{ aspectRatio: `${item.width} / ${item.height}`, backgroundColor: item.placeholderColor }}
          >
            {item.kind === "video" ? (
              <VideoPlayer key={item.id} item={item} />
            ) : (
              src && <Image src={src} alt="" fill sizes="(min-width: 800px) 760px, 100vw" className="object-contain" />
            )}
          </div>

          <button
            type="button"
            onClick={() => onFindRetweeters(item.postUrl)}
            className="flex min-h-14 w-full cursor-pointer items-center justify-center gap-2.5 rounded-full border-0 bg-accent px-7 text-[15px] font-bold tracking-label text-ink uppercase transition-[filter] hover:brightness-95 sm:min-h-13 sm:w-auto"
          >
            Find retweeters of this post
            <ArrowRightIcon size={18} />
          </button>
        </>
      )}
    </Dialog>
  );
}
