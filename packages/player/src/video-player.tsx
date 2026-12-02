"use client";

// language: TypeScript, file: packages/player/src/video-player.tsx
// One surface, three protocols. Engines are dynamically imported so hls.js and
// shaka-player (≈400 KB) never enter the server bundle or the initial chunk.

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { HlsAudioTrack, HlsHandle, HlsLevel } from "./hls";
import { defaultSubtitleIndex, detectKind, mergeSubtitles, type SubtitleLike } from "./protocol";
import type { PlayerProps } from "./types";

interface EngineHandle {
  destroy: () => void | Promise<void>;
}

/** Only the stored level, never the whole object: a written preference outlives the session. */
const VOLUME_KEY = "watched:player:volume";
const MUTED_KEY = "watched:player:muted";

export function VideoPlayer({
  sources,
  subtitles,
  poster,
  title,
  autoPlay = false,
  onProgress,
  onEnded,
  onError,
  resumeFrom = 0,
  config,
}: PlayerProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const hlsRef = useRef<HlsHandle | null>(null);
  const resumed = useRef(false);
  const [index, setIndex] = useState(0);
  const [error, setError] = useState<Error | null>(null);
  const [attemptedResume, setAttemptedResume] = useState(false);
  const [levels, setLevels] = useState<HlsLevel[]>([]);
  const [activeLevel, setActiveLevel] = useState(-1);
  const [audioTracks, setAudioTracks] = useState<HlsAudioTrack[]>([]);
  const [activeAudio, setActiveAudio] = useState(-1);
  const [volume, setVolume] = useState(1);
  const [muted, setMuted] = useState(false);
  const [subtitleIndex, setSubtitleIndex] = useState(-1);

  const source = sources[index];
  const sourceUrl = source?.url;
  const kind = sourceUrl ? detectKind(sourceUrl) : "progressive";

  const subtitleTracks = useMemo<SubtitleLike[]>(
    () => mergeSubtitles(subtitles as SubtitleLike[] | undefined, source?.subtitles as SubtitleLike[] | undefined),
    [subtitles, source?.subtitles]
  );

  const fail = useCallback(
    (err: Error) => {
      setError(err);
      onError?.(err);
    },
    [onError]
  );

  // A new source means new tracks: reset the selection to whatever the source
  // declares as default, and drop the previous source's menus.
  useEffect(() => {
    setSubtitleIndex(defaultSubtitleIndex(subtitleTracks));
  }, [subtitleTracks, sourceUrl]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !sourceUrl) return;

    let cancelled = false;
    let handle: EngineHandle | null = null;

    hlsRef.current = null;
    setLevels([]);
    setActiveLevel(-1);
    setAudioTracks([]);
    setActiveAudio(-1);

    const run = async () => {
      try {
        if (kind === "hls") {
          const { attachHls } = await import("./hls");
          if (cancelled) return;
          const hlsHandle = attachHls(video, sourceUrl, {
            config: config?.hls,
            onError: (err) => fail(err),
            onReady: (ready) => {
              if (cancelled) return;
              hlsRef.current = ready;
              setLevels(ready.levels());
              setActiveLevel(ready.currentLevel());
              setAudioTracks(ready.audioTracks());
              setActiveAudio(ready.currentAudioTrack());
            },
          });
          handle = hlsHandle;
        } else if (kind === "dash") {
          const { attachShaka } = await import("./shaka");
          if (cancelled) return;
          handle = await attachShaka(video, sourceUrl, {
            config: config?.shaka,
            onError: fail,
          });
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
      hlsRef.current = null;
      void handle?.destroy();
      handle = null;
    };
  }, [sourceUrl, kind, autoPlay, fail, config?.hls, config?.shaka]);

  // Volume and mute survive navigation: a viewer who set 40% should not have to
  // set it again on the next episode.
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    const storedVolume = readStoredNumber(VOLUME_KEY, config?.volume ?? 1);
    video.volume = Math.min(1, Math.max(0, storedVolume));
    video.muted = config?.muted ?? window.localStorage.getItem(MUTED_KEY) === "true";

    const sync = () => {
      setVolume(video.volume);
      setMuted(video.muted);
      window.localStorage.setItem(VOLUME_KEY, String(video.volume));
      window.localStorage.setItem(MUTED_KEY, String(video.muted));
    };

    video.addEventListener("volumechange", sync);
    sync();
    return () => video.removeEventListener("volumechange", sync);
  }, [config?.volume, config?.muted]);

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

  // <track> elements are the only subtitle renderer the browser gives us, and
  // exactly one may be "showing" at a time.
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    const tracks = video.textTracks;
    for (let i = 0; i < tracks.length; i += 1) {
      const track = tracks[i];
      if (!track) continue;
      track.mode = i === subtitleIndex ? "showing" : "disabled";
    }
  }, [subtitleIndex, subtitleTracks.length, sourceUrl]);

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

  const onKeyDown = useCallback(
    (event: React.KeyboardEvent<HTMLDivElement>) => {
      const video = videoRef.current;
      if (!video) return;

      const subtitlesAvailable = subtitleTracks.length > 0;

      const actions: Record<string, () => void> = {
        " ": () => (video.paused ? void video.play() : video.pause()),
        ArrowRight: () => (video.currentTime += 10),
        ArrowLeft: () => (video.currentTime -= 10),
        ArrowUp: () => (video.volume = Math.min(1, video.volume + 0.1)),
        ArrowDown: () => (video.volume = Math.max(0, video.volume - 0.1)),
        f: () => void (document.fullscreenElement ? document.exitFullscreen() : video.requestFullscreen()),
        m: () => (video.muted = !video.muted),
        c: () => {
          if (!subtitlesAvailable) return;
          setSubtitleIndex((current) => {
            if (current >= 0) return -1;
            const preferred = defaultSubtitleIndex(subtitleTracks);
            return preferred >= 0 ? preferred : 0;
          });
        },
      };

      const action = actions[event.key];
      if (!action) return;
      event.preventDefault();
      action();
    },
    [subtitleTracks]
  );

  const retryNext = () => {
    setError(null);
    setAttemptedResume(true);
    if (index + 1 < sources.length) {
      resumed.current = false;
      setIndex(index + 1);
    }
  };

  const chooseLevel = (next: number) => {
    setActiveLevel(next);
    hlsRef.current?.setLevel(next);
  };

  const chooseAudio = (next: number) => {
    setActiveAudio(next);
    hlsRef.current?.setAudioTrack(next);
  };

  const changeVolume = (next: number) => {
    const video = videoRef.current;
    if (!video) return;
    video.volume = Math.min(1, Math.max(0, next));
    if (next > 0 && video.muted) video.muted = false;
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
        {/* jsx-a11y/media-has-caption is satisfied by the <track> elements below
            whenever the source ships subtitles; a source without them cannot be
            captioned by the player. */}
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
        >
          {subtitleTracks.map((track) => (
            <track
              key={track.url}
              kind="subtitles"
              src={track.url}
              srcLang={track.lang}
              label={track.label}
              default={track.default}
            />
          ))}
        </video>
      </div>

      <div className="flex flex-wrap items-center gap-4 text-sm text-white/70">
        <label className="flex items-center gap-2">
          <span className="sr-only">Volume</span>
          <button
            type="button"
            onClick={() => {
              const video = videoRef.current;
              if (video) video.muted = !video.muted;
            }}
            className="w-14 text-left text-xs uppercase tracking-wide"
            aria-pressed={muted}
          >
            {muted ? "Muted" : `${Math.round(volume * 100)}%`}
          </button>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={muted ? 0 : volume}
            onChange={(event) => changeVolume(Number.parseFloat(event.target.value))}
            className="h-1 w-28 accent-watched-red"
            aria-label="Volume"
          />
        </label>

        {/* Source selector - allows switching between different providers/qualities */}
        {sources.length > 1 ? (
          <label className="flex items-center gap-2">
            <span className="text-xs uppercase tracking-wide text-white/50">Source</span>
            <select
              value={index}
              onChange={(event) => {
                const next = Number.parseInt(event.target.value, 10);
                if (next !== index) {
                  resumed.current = false;
                  setIndex(next);
                }
              }}
              className="rounded-md border border-watched-border bg-watched-card px-2 py-1 text-xs text-white"
              aria-label="Video source"
            >
              {sources.map((src, i) => (
                <option key={src.id} value={i}>
                  {src.name} · {src.quality} · {src.type}
                </option>
              ))}
            </select>
          </label>
        ) : null}

        {levels.length > 1 ? (
          <label className="flex items-center gap-2">
            <span className="text-xs uppercase tracking-wide text-white/50">Quality</span>
            <select
              value={activeLevel}
              onChange={(event) => chooseLevel(Number.parseInt(event.target.value, 10))}
              className="rounded-md border border-watched-border bg-watched-card px-2 py-1 text-xs text-white"
              aria-label="Video quality"
            >
              <option value={-1}>Auto</option>
              {levels.map((level) => (
                <option key={level.index} value={level.index}>
                  {level.label}
                </option>
              ))}
            </select>
          </label>
        ) : null}

        {audioTracks.length > 1 ? (
          <label className="flex items-center gap-2">
            <span className="text-xs uppercase tracking-wide text-white/50">Audio</span>
            <select
              value={activeAudio}
              onChange={(event) => chooseAudio(Number.parseInt(event.target.value, 10))}
              className="rounded-md border border-watched-border bg-watched-card px-2 py-1 text-xs text-white"
              aria-label="Audio track"
            >
              {audioTracks.map((track) => (
                <option key={track.index} value={track.index}>
                  {track.label}
                </option>
              ))}
            </select>
          </label>
        ) : null}

        {subtitleTracks.length > 0 ? (
          <label className="flex items-center gap-2">
            <span className="text-xs uppercase tracking-wide text-white/50">Subtitles</span>
            <select
              value={subtitleIndex}
              onChange={(event) => setSubtitleIndex(Number.parseInt(event.target.value, 10))}
              className="rounded-md border border-watched-border bg-watched-card px-2 py-1 text-xs text-white"
              aria-label="Subtitles"
            >
              <option value={-1}>Off</option>
              {subtitleTracks.map((track, position) => (
                <option key={track.url} value={position}>
                  {track.label}
                  {track.format === "vtt" ? "" : ` (${track.format.toUpperCase()} — not rendered)`}
                </option>
              ))}
            </select>
          </label>
        ) : null}

        <span className="text-xs text-white/35">
          {source ? `${source.name} · ${source.quality}` : "no source"}
        </span>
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

function readStoredNumber(key: string, fallback: number): number {
  if (typeof window === "undefined") return fallback;
  const raw = window.localStorage.getItem(key);
  if (raw === null) return fallback;
  const parsed = Number.parseFloat(raw);
  return Number.isFinite(parsed) ? parsed : fallback;
}
