// language: TypeScript, file: apps/web/src/lib/demo-stream.ts
// Until the resolver service exists (Sprint 3), the watch page needs *a* stream
// to prove the player works. Public test streams only — no provider credentials.

import type { StreamSource } from "@repo/player";

const HLS_DEMO: StreamSource = {
  id: "demo-hls",
  name: "Demo HLS (Mux test stream)",
  type: "direct",
  quality: "1080p",
  languages: ["en"],
  subtitles: [
    {
      lang: "en",
      label: "English (demo)",
      url: "/subs/demo.en.vtt",
      default: false,
      format: "vtt",
    },
    {
      // Deliberately unrenderable: proves the player labels SRT instead of
      // pretending a browser can display it.
      lang: "es",
      label: "Spanish (SRT fixture)",
      url: "/subs/demo.es.srt.txt",
      default: false,
      format: "srt",
    },
  ],
  url: "https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8",
  requiresAuth: false,
};

const MP4_DEMO: StreamSource = {
  id: "demo-mp4",
  name: "Demo MP4 (Big Buck Bunny)",
  type: "direct",
  quality: "720p",
  languages: ["en"],
  subtitles: [],
  url: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4",
  requiresAuth: false,
};

/** HLS first: it exercises the engine that actually matters in production. */
export function getDemoSources(): StreamSource[] {
  return [HLS_DEMO, MP4_DEMO];
}
