// language: TypeScript, file: packages/player/src/shaka.d.ts
// shaka-player ships compiled JS without a "types" entry in package.json, so we
// declare the narrow surface we actually call. Keep this in sync with usage.

declare module "shaka-player" {
  export interface VariantTrack {
    id: number;
    height: number | null;
    bandwidth: number;
    active: boolean;
  }

  export class Player {
    constructor();
    attach(video: HTMLMediaElement): Promise<void>;
    detach(): Promise<void>;
    load(url: string, startTime?: number): Promise<void>;
    destroy(): Promise<void>;
    configure(config: Record<string, unknown>): void;
    getVariantTracks(): VariantTrack[];
    selectVariantTrack(track: VariantTrack, clearBuffer: boolean): void;
    isLive(): boolean;
    seekRange(): { start: number; end: number };
  }

  export const polyfill: {
    installAll(): void;
  };

  const shaka: {
    Player: typeof Player;
    polyfill: typeof polyfill;
  };

  export default shaka;
}
