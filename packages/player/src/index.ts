// @repo/player — public surface.
// Engines live behind subpath exports (`@repo/player/hls`, `/shaka`) so importing
// the package never pulls hls.js or shaka-player into a server render.

export * from "./types";
export { VideoPlayer } from "./video-player";
export { useProgressReporter } from "./hooks";
export {
  defaultSubtitleIndex,
  detectKind,
  isRenderableSubtitle,
  mergeSubtitles,
  type ProtocolKind,
  type SubtitleLike,
} from "./protocol";
