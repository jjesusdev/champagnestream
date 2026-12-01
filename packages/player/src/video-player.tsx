"use client";

// language: TypeScript, file: packages/player/src/video-player.tsx
// One surface, three protocols. Engines are dynamically imported so hls.js and
// shaka-player (≈400 KB) never enter the server bundle or the initial chunk.

import { useCallback, useEffect, useRef, useState } from "react";
import type { PlayerProps } from "./types";

type Kind = "hls" | "dash" | "progressive";

interface EngineHandle {
  destroy: () => void | Promise<void>;
}

function detectKind(url: string): Kind {
  const clean = url.split("?")[0]?.toLowerCase() ?? "";
  if (clean.endsWith(".m3u8")) return "hls";
  if (clean.endsWith(".mpd")) return "dash";
  return "progressive";
}

export function VideoPlayer({
  sources,
  poster,
  title,
  autoPlay = false,
  onProgress,
  onEnded,
  onError,
  resumeFrom = 0,
}: PlayerProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const resumed = useRef(false);
  const [index, setIndex] = useState(0);
  const [error, setError] = useState<Error | null>(null);
  const [attemptedResume, setAttemptedResume] = useState(false);

  const source = sources[index];
  const sourceUrl = source?.url;

  const fail = useCallback(
    (err: Error) => {
      setError(err);
      onError?.(err);
    },
    [onError]
  );

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !sourceUrl) return;

    let cancelled = false;
    let handle: EngineHandle | null = null;
    const kind = detectKind(sourceUrl);

    const run = async () => {
      try {
        if (kind === "hls") {
          const { attachHls } = await import("./hls");
          if (cancelled) return;
          handle = attachHls(video, sourceUrl, { onError: (err) => fail(err) });
        } else if (kind === "dash") {
          const { attachShaka } = await import("./shaka");
          if (cancelled) return;
          handle = await attachShaka(video, sourceUrl, { onError: fail });
        } else {
          video.src = sourceUrl;
        }

        if (cancelled) {
          void handle?.destroy();
          return;
        }
        if (autoPlay) await video.play().catch(() => undefined);
      } catch (err) {
        fail(err instanceof Error ? err : new Error("Playback failed"));
      }
    };

    void run();

    return () => {
      cancelled = true;
      void handle?.destroy();
      handle = null;
    };
  }, [sourceUrl, autoPlay, fail]);

  // Resume once per source: after metadata exists, jump to the stored position.
  useEffect(() => {
    const video = videoRef.current;
    if (!video || resumed.current || !resumeFrom) return;

    const seek = () => {
      if (resumed.current) return;
      resumed.current = true;
      if (Number.isFinite(video.duration) && resumeFrom < video.duration - 5) {
        video.currentTime = resumeFrom;
      }
    };

    video.addEventListener("loadedmetadata", seek, { once: true });
    return () => video.removeEventListener("loadedmetadata", seek);
  }, [resumeFrom, sourceUrl]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !onProgress) return;

    const onTime = () => {
      if (!Number.isFinite(video.duration) || video.duration <= 0) return;
      onProgress(video.currentTime / video.duration, video.currentTime);
    };

    video.addEventListener("timeupdate", onTime);
    return () => video.removeEventListener("timeupdate", onTime);
  }, [onProgress]);

  const onKeyDown = useCallback((event: React.KeyboardEvent<HTMLDivElement>) => {
    const video = videoRef.current;
    if (!video) return;

    const actions: Record<string, () => void> = {
      " ": () => (video.paused ? void video.play() : video.pause()),
      ArrowRight: () => (video.currentTime += 10),
      ArrowLeft: () => (video.currentTime -= 10),
      ArrowUp: () => (video.volume = Math.min(1, video.volume + 0.1)),
      ArrowDown: () => (video.volume = Math.max(0, video.volume - 0.1)),
      f: () => void (document.fullscreenElement ? document.exitFullscreen() : video.requestFullscreen()),
      m: () => (video.muted = !video.muted),
    };

    const action = actions[event.key];
    if (!action) return;
    event.preventDefault();
    action();
  }, []);

  const retryNext = () => {
    setError(null);
    setAttemptedResume(true);
    if (index + 1 < sources.length) {
      resumed.current = false;
      setIndex(index + 1);
    }
  };

  return (
    <div className="w-full space-y-3">
      <div
        className="relative aspect-video w-full overflow-hidden rounded-xl bg-black outline-none ring-watched-red focus-visible:ring-2"
        tabIndex={0}
        role="region"
        aria-label={`Player: ${title}`}
        onKeyDown={onKeyDown}
      >
        {/* eslint-disable-next-line jsx-a11y/media-has-caption --
            Captions come from the source's subtitle tracks; burned-in captions are
            the provider's responsibility. */}
        <video
          ref={videoRef}
          className="h-full w-full"
          poster={poster}
          controls
          playsInline
          preload="metadata"
          onEnded={onEnded}
          onError={() => {
            if (!sourceUrl || detectKind(sourceUrl) !== "progressive") return;
            fail(new Error("The video element rejected this source"));
          }}
        />
      </div>

      {error ? (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-watched-red/40 bg-watched-red/10 px-4 py-3 text-sm text-white"
        >
          <span>
            Source failed: {error.message}
            {index + 1 < sources.length ? " — another source is available." : ""}
          </span>
          {index + 1 < sources.length ? (
            <button
              type="button"
              onClick={retryNext}
              className="rounded-md bg-watched-red px-3 py-1.5 font-medium text-white"
            >
              Try next source
            </button>
          ) : null}
        </div>
      ) : null}

      {!attemptedResume && sources.length === 0 ? (
        <p className="text-sm text-white/50">No sources resolved for this title yet.</p>
      ) : null}
    </div>
  );
}
