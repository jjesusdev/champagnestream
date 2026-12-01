export interface StreamSource {
  id: string;
  name: string;
  type: "debrid" | "stremio" | "torrent" | "embed" | "iptv" | "direct";
  quality: "4k" | "1080p" | "720p" | "sd";
  languages: string[];
  subtitles: SubtitleTrack[];
  url: string;
  requiresAuth: boolean;
  behaviorHints?: {
    notWebReady?: boolean;
    bingeGroup?: string;
  };
}

export interface SubtitleTrack {
  lang: string;
  label: string;
  url: string;
  default: boolean;
  format: "vtt" | "srt" | "ass";
}

export interface AudioTrack {
  lang: string;
  label: string;
  url: string;
  default: boolean;
  codec?: string;
}

export interface PlayerProps {
  sources: StreamSource[];
  subtitles?: SubtitleTrack[];
  audioTracks?: AudioTrack[];
  poster: string;
  title: string;
  autoPlay?: boolean;
  muted?: boolean;
  onProgress?: (progress: number, currentTime: number) => void;
  onEnded?: () => void;
  onError?: (error: Error) => void;
  onReady?: (player: PlayerInstance) => void;
  resumeFrom?: number;
  startTime?: number;
  config?: PlayerConfig;
}

export interface PlayerConfig {
  hls?: HLSConfig;
  shaka?: ShakaConfig;
  controls?: boolean;
  keyboard?: boolean;
  pictureInPicture?: boolean;
  fullscreen?: boolean;
  playbackRates?: number[];
  volume?: number;
  muted?: boolean;
  locale?: string;
}

export interface HLSConfig {
  enableWorker?: boolean;
  lowLatencyMode?: boolean;
  startLevel?: number;
  capLevelToPlayerSize?: boolean;
  maxBufferLength?: number;
  maxMaxBufferLength?: number;
  maxBufferHole?: number;
  highBufferWatchdogPeriod?: number;
  nudgeOffset?: number;
  nudgeMaxRetry?: number;
  maxFragLookUpTolerance?: number;
  liveSyncDuration?: number;
  liveMaxLatencyDuration?: number;
  liveDurationInfinity?: boolean;
}

export interface ShakaConfig {
  drm?: {
    servers: Record<string, string>;
    clearKeys: Record<string, string>;
    advanced: Record<string, unknown>;
  };
  streaming?: {
    rebufferingGoal?: number;
    bufferingGoal?: number;
    bufferBehind?: number;
  };
  manifest?: {
    dashClockSyncUri?: string;
  };
}

export interface PlayerInstance {
  play: () => Promise<void>;
  pause: () => void;
  stop: () => void;
  seek: (time: number) => void;
  getCurrentTime: () => number;
  getDuration: () => number;
  getBuffered: () => TimeRanges;
  setVolume: (volume: number) => void;
  getVolume: () => number;
  setMuted: (muted: boolean) => void;
  getMuted: () => boolean;
  setPlaybackRate: (rate: number) => void;
  getPlaybackRate: () => number;
  setQuality: (quality: string) => void;
  getQuality: () => string;
  getQualities: () => string[];
  setSubtitle: (lang: string | null) => void;
  getSubtitle: () => string | null;
  getSubtitles: () => string[];
  setAudioTrack: (lang: string) => void;
  getAudioTrack: () => string;
  getAudioTracks: () => string[];
  enterFullscreen: () => Promise<void>;
  exitFullscreen: () => Promise<void>;
  enterPictureInPicture: () => Promise<void>;
  exitPictureInPicture: () => Promise<void>;
  destroy: () => void;
  on: (event: PlayerEvent, handler: (...args: unknown[]) => void) => void;
  off: (event: PlayerEvent, handler: (...args: unknown[]) => void) => void;
}

export type PlayerEvent =
  | "ready"
  | "play"
  | "pause"
  | "ended"
  | "error"
  | "timeupdate"
  | "progress"
  | "durationchange"
  | "volumechange"
  | "ratechange"
  | "qualitychange"
  | "subtitlechange"
  | "audiotrackchange"
  | "fullscreenchange"
  | "pipchange";

export interface PlayerState {
  isPlaying: boolean;
  isPaused: boolean;
  isEnded: boolean;
  isBuffering: boolean;
  currentTime: number;
  duration: number;
  buffered: TimeRanges;
  volume: number;
  muted: boolean;
  playbackRate: number;
  quality: string;
  qualities: string[];
  subtitle: string | null;
  subtitles: string[];
  audioTrack: string;
  audioTracks: string[];
  isFullscreen: boolean;
  isPictureInPicture: boolean;
  error: Error | null;
}