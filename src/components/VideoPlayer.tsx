"use client";

import { useRef, useState } from "react";
import { formatDuration } from "@/lib/format";
import type { MediaItem } from "@/lib/types";
import { PauseIcon, PlayIcon } from "./icons";

export interface VideoPlayerProps {
  item: MediaItem;
}

/** A <video> with the app's own play button and progress bar. */
export function VideoPlayer({ item }: VideoPlayerProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(item.durationSeconds ?? 0);

  function toggle() {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) video.play().catch(() => setPlaying(false));
    else video.pause();
  }

  return (
    <>
      <video
        ref={videoRef}
        src={item.videoUrl}
        poster={item.fullUrl ?? item.thumbnailUrl}
        playsInline
        preload="metadata"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => setPlaying(false)}
        onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)}
        onLoadedMetadata={(e) => Number.isFinite(e.currentTarget.duration) && setDuration(e.currentTarget.duration)}
        onClick={toggle}
        className="absolute inset-0 h-full w-full object-contain"
      />

      {!playing && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <button
            type="button"
            aria-label="Play video"
            onClick={toggle}
            className="pointer-events-auto flex size-16 cursor-pointer items-center justify-center rounded-full border-0 bg-badge text-white sm:size-18"
          >
            <PlayIcon size={24} />
          </button>
        </div>
      )}

      <div className="absolute inset-x-0 bottom-0 flex items-center gap-2 bg-badge py-1.5 pr-3.5 pl-1 font-mono text-xs font-medium text-white">
        <button
          type="button"
          aria-label={playing ? "Pause video" : "Play video"}
          onClick={toggle}
          className="flex size-11 flex-none cursor-pointer items-center justify-center border-0 bg-transparent text-white"
        >
          {playing ? <PauseIcon size={14} /> : <PlayIcon size={14} />}
        </button>
        <input
          type="range"
          aria-label="Seek"
          min={0}
          max={duration || 1}
          step={0.1}
          value={Math.min(time, duration || 1)}
          onChange={(e) => {
            const t = Number(e.target.value);
            setTime(t);
            if (videoRef.current) videoRef.current.currentTime = t;
          }}
          className="h-1 flex-1 cursor-pointer accent-accent"
        />
        <span className="tabular-nums">
          {formatDuration(time)} / {formatDuration(duration)}
        </span>
      </div>
    </>
  );
}
