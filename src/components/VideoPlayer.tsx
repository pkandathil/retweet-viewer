"use client";

import { useEffect, useRef, useState } from "react";
import { formatDuration } from "@/lib/format";
import type { MediaItem } from "@/lib/types";
import { MutedIcon, PauseIcon, PlayIcon, SoundIcon } from "./icons";

export interface VideoPlayerProps {
  item: MediaItem;
  /** Start playing as soon as it mounts. */
  autoPlay?: boolean;
}

/** A <video> with the app's own play button, progress bar and mute button. */
export function VideoPlayer({ item, autoPlay = false }: VideoPlayerProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  // Hides the big play button while an autoplay starts, so it doesn't flash.
  const [starting, setStarting] = useState(autoPlay);
  const [failed, setFailed] = useState(false);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(item.durationSeconds ?? 0);

  useEffect(() => {
    const video = videoRef.current;
    if (!autoPlay || !video) return;
    // A browser may refuse to start a video with sound without a click on the
    // page itself. Then play it muted: the mute button turns the sound on.
    video.play().catch((err: unknown) => {
      // AbortError: paused or closed before it started. Nothing to retry.
      const aborted = err instanceof DOMException && err.name === "AbortError";
      if (aborted || video.muted) return setStarting(false);
      video.muted = true;
      setMuted(true);
      video.play().catch(() => setStarting(false));
    });
  }, [autoPlay]);

  // Taking a <video> out of the page pauses it, but the browser may keep
  // downloading it until it is garbage-collected. Dropping its source and
  // reloading aborts the download as soon as the player goes away.
  useEffect(() => {
    const video = videoRef.current;
    return () => {
      if (!video) return;
      video.pause();
      video.removeAttribute("src");
      video.load();
    };
  }, []);

  function toggleMute() {
    const video = videoRef.current;
    if (!video) return;
    video.muted = !video.muted;
    setMuted(video.muted);
  }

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
        preload={autoPlay ? "auto" : "metadata"}
        onPlay={() => {
          setPlaying(true);
          setStarting(false);
        }}
        onPause={() => setPlaying(false)}
        onEnded={() => setPlaying(false)}
        onError={() => {
          setFailed(true);
          setPlaying(false);
          setStarting(false);
        }}
        onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)}
        onLoadedMetadata={(e) => Number.isFinite(e.currentTarget.duration) && setDuration(e.currentTarget.duration)}
        onClick={toggle}
        className="absolute inset-0 h-full w-full object-contain"
      />

      {failed && (
        <div
          role="alert"
          className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-badge p-4 text-center text-sm text-white"
        >
          <p className="m-0">Couldn&rsquo;t load this video.</p>
          <a href={item.postUrl} target="_blank" rel="noopener noreferrer" className="font-bold text-white underline">
            Watch it on X
          </a>
        </div>
      )}

      {!playing && !starting && !failed && (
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

      <div className="absolute inset-x-0 bottom-0 flex items-center gap-2 bg-badge px-1 py-1.5 font-mono text-xs font-medium text-white">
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
        <button
          type="button"
          aria-label={muted ? "Unmute" : "Mute"}
          onClick={toggleMute}
          className="flex size-11 flex-none cursor-pointer items-center justify-center border-0 bg-transparent text-white"
        >
          {muted ? <MutedIcon size={16} /> : <SoundIcon size={16} />}
        </button>
      </div>
    </>
  );
}
