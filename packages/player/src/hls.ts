// language: TypeScript, file: packages/player/src/hls.ts
// HLS engine. Attaches hls.js when the browser lacks native HLS (Chrome, Firefox,
// Edge), and steps aside for Safari which plays .m3u8 natively.

import Hls from "hls.js";
import type { HLSConfig } from "./types";

export interface HlsLevel {
  index: number;
  height: number;
  label: string;
}

export interface HlsAudioTrack {
  index: number;
  label: string;
  lang: string;
}

export interface HlsHandle {
  destroy: () => void;
  levels: () => HlsLevel[];
  /** -1 means ABR is choosing the level. */
  currentLevel: () => number;
  setLevel: (index: number) => void;
  audioTracks: () => HlsAudioTrack[];
  currentAudioTrack: () => number;
  setAudioTrack: (index: number) => void;
}

/** Safari reports .m3u8 as native; hls.js is the fallback that actually parses it elsewhere. */
export function isHlsSupported(video: HTMLMediaElement): "native" | "hlsjs" | "none" {
  if (video.canPlayType("application/vnd.apple.mpegurl")) return "native";
  if (Hls.isSupported()) return "hlsjs";
  return "none";
}

export function attachHls(
  video: HTMLVideoElement,
  url: string,
  options: {
    config?: HLSConfig;
    onError?: (error: Error, fatal: boolean) => void;
    /** Fired once the manifest is parsed, when level information exists. */
    onReady?: (handle: HlsHandle) => void;
  } = {}
): HlsHandle {
  const support = isHlsSupported(video);

  if (support === "native") {
    video.src = url;
    const native: HlsHandle = {
      destroy: () => {
        video.removeAttribute("src");
        video.load();
      },
      levels: () => [],
      currentLevel: () => -1,
      setLevel: () => undefined,
      audioTracks: () => [],
      currentAudioTrack: () => -1,
      setAudioTrack: () => undefined,
    };
    video.addEventListener("loadedmetadata", () => options.onReady?.(native), { once: true });
    return native;
  }

  if (support === "none") {
    throw new Error("HLS is not supported in this browser");
  }

  const hls = new Hls({
    enableWorker: true,
    lowLatencyMode: true,
    maxBufferLength: 30,
    ...options.config,
  } as ConstructorParameters<typeof Hls>[0]);

  const handle: HlsHandle = {
    destroy: () => hls.destroy(),
    levels: () =>
      hls.levels.map((level, index) => ({
        index,
        height: level.height ?? 0,
        label: level.height ? `${level.height}p` : `${Math.round((level.bitrate ?? 0) / 1000)}k`,
      })),
    currentLevel: () => hls.currentLevel,
    setLevel: (index: number) => {
      hls.currentLevel = index;
    },
    audioTracks: () =>
      (hls.audioTracks ?? []).map((track, index) => ({
        index,
        label: track.name || track.lang || `Track ${index + 1}`,
        lang: track.lang ?? "",
      })),
    currentAudioTrack: () => hls.audioTrack,
    setAudioTrack: (index: number) => {
      hls.audioTrack = index;
    },
  };

  // MANIFEST_PARSED is the first moment hls.levels is populated, so the quality
  // menu can be built without polling. AUDIO_TRACKS_UPDATED re-fires onReady:
  // multi-audio manifests report their tracks slightly later than the levels, and
  // re-reading the same handle is cheaper than a second callback surface.
  hls.on(Hls.Events.MANIFEST_PARSED, () => options.onReady?.(handle));
  hls.on(Hls.Events.AUDIO_TRACKS_UPDATED, () => options.onReady?.(handle));

  hls.attachMedia(video);
  hls.loadSource(url);

  hls.on(Hls.Events.ERROR, (_event, data) => {
    const detail = data as { fatal?: boolean; type?: string; details?: string };
    const fatal = Boolean(detail.fatal);
    if (fatal) {
      // Network and media errors are recoverable once; after that, surface it.
      if (detail.type === "networkError") {
        hls.startLoad();
        return;
      }
      if (detail.type === "mediaError") {
        hls.recoverMediaError();
        return;
      }
    }
    options.onError?.(new Error(detail.details ?? "HLS playback error"), fatal);
  });

  return handle;
}
