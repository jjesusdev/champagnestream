// language: TypeScript, file: packages/player/src/shaka.ts
// DASH engine. shaka-player is dynamically imported: ~400 KB that most sessions
// never need, and the main bundle must not pay for it.

import type { ShakaConfig } from "./types";

export interface ShakaHandle {
  destroy: () => Promise<void>;
}

type ShakaModule = {
  polyfill: { installAll: () => void };
  Player: new () => {
    attach: (video: HTMLMediaElement) => Promise<void>;
    load: (url: string) => Promise<void>;
    destroy: () => Promise<void>;
    configure: (config: Record<string, unknown>) => void;
  };
};

async function loadShaka(): Promise<ShakaModule> {
  const imported = (await import("shaka-player")) as unknown as ShakaModule & { default?: ShakaModule };
  return imported.default ?? imported;
}

export async function attachShaka(
  video: HTMLVideoElement,
  url: string,
  options: { config?: ShakaConfig; onError?: (error: Error) => void } = {}
): Promise<ShakaHandle> {
  const shaka = await loadShaka();
  shaka.polyfill.installAll();

  const player = new shaka.Player();
  await player.attach(video);

  if (options.config) {
    player.configure(options.config as unknown as Record<string, unknown>);
  }

  try {
    await player.load(url);
  } catch (error) {
    options.onError?.(error instanceof Error ? error : new Error("DASH playback failed"));
    throw error;
  }

  return { destroy: () => player.destroy() };
}
