import Image from "next/image";
import { formatDuration } from "@/lib/format";
import type { MediaItem } from "@/lib/types";
import { PlayIcon } from "./icons";

export interface MediaTileProps {
  item: MediaItem;
  /** 1-based position, used in the accessible name of images. */
  position: number;
  onOpen: (item: MediaItem) => void;
  size?: "sm" | "md";
}

export function mediaLabel(item: MediaItem, position: number): string {
  return item.kind === "video"
    ? `Play video${item.durationSeconds ? `, ${formatDuration(item.durationSeconds)}` : ""}`
    : `Open image ${position}`;
}

export function MediaTile({ item, position, onOpen, size = "sm" }: MediaTileProps) {
  const md = size === "md";
  return (
    <button
      type="button"
      onClick={() => onOpen(item)}
      aria-label={mediaLabel(item, position)}
      className={`relative block aspect-square w-full cursor-pointer overflow-hidden border-0 p-0 transition-[filter] hover:brightness-95 ${
        md ? "rounded-[10px] sm:rounded-xl" : "rounded-[10px]"
      }`}
      style={{ backgroundColor: item.placeholderColor }}
    >
      {item.thumbnailUrl && (
        <Image src={item.thumbnailUrl} alt="" fill sizes={md ? "180px" : "110px"} className="object-cover" />
      )}
      {item.kind === "video" && (
        <>
          <span className="absolute inset-0 flex items-center justify-center">
            <span
              className={`flex items-center justify-center rounded-full bg-badge text-white ${
                md ? "size-7 sm:size-9.5" : "size-7 sm:size-7.5"
              }`}
            >
              <PlayIcon size={md ? 13 : 11} />
            </span>
          </span>
          {item.durationSeconds !== undefined && (
            <span className="absolute right-1.25 bottom-1.25 rounded bg-badge px-1.25 py-0.5 font-mono text-[10px] font-medium text-white">
              {formatDuration(item.durationSeconds)}
            </span>
          )}
        </>
      )}
    </button>
  );
}
