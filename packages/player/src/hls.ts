// language: TypeScript, file: packages/player/src/hls.ts
// HLS engine. Attaches hls.js when the browser lacks native HLS (Chrome, Firefox,
// Edge), and steps aside for Safari which plays .m3u8 natively.

import Hls from "hls.js";
import type { HLSConfig } from "./types";

export interface HlsHandle {
  destroy: () => void;
  levels: () => Array<{ index: number; height: number; label: string }>;
  setLevel: (index: number) => void;
}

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
  } = {}
): HlsHandle {
  const support = isHlsSupported(video);

  if (support === "native") {
    video.src = url;
    return { destroy: () => { video.removeAttribute("src"); video.load(); }, levels: () => [], setLevel: () => {} };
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

  return {
    destroy: () => hls.destroy(),
    levels: () =>
      hls.levels.map((level, index) => ({
        index,
        height: level.height ?? 0,
        label: level.height ? `${level.height}p` : `${Math.round((level.bitrate ?? 0) / 1000)}k`,
      })),
    setLevel: (index: number) => {
      hls.currentLevel = index;
    },
  };
}
