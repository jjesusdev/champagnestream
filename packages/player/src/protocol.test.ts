// language: TypeScript, file: packages/player/src/protocol.test.ts
import { describe, expect, it } from "vitest";
import {
  defaultSubtitleIndex,
  detectKind,
  isRenderableSubtitle,
  mergeSubtitles,
  type SubtitleLike,
} from "./protocol";

function track(overrides: Partial<SubtitleLike> = {}): SubtitleLike {
  return {
    lang: "en",
    label: "English",
    url: "https://cdn.example/subs/en.vtt",
    default: false,
    format: "vtt",
    ...overrides,
  };
}

describe("detectKind", () => {
  it("detects HLS from the extension", () => {
    expect(detectKind("https://cdn.example/master.m3u8")).toBe("hls");
  });

  it("ignores query strings and fragments when matching the extension", () => {
    expect(detectKind("https://cdn.example/master.m3u8?token=abc&exp=1")).toBe("hls");
    expect(detectKind("https://cdn.example/manifest.MPD?x=.m3u8")).toBe("dash");
  });

  it("is case insensitive", () => {
    expect(detectKind("https://cdn.example/PLAYLIST.M3U8")).toBe("hls");
  });

  it("falls back to progressive for everything else", () => {
    expect(detectKind("https://cdn.example/movie.mp4")).toBe("progressive");
    expect(detectKind("https://cdn.example/file.mkv")).toBe("progressive");
    expect(detectKind("")).toBe("progressive");
  });
});

describe("mergeSubtitles", () => {
  it("keeps prop tracks ahead of source tracks", () => {
    const merged = mergeSubtitles([track({ url: "a.vtt", label: "A" })], [track({ url: "b.vtt", label: "B" })]);
    expect(merged.map((entry) => entry.label)).toEqual(["A", "B"]);
  });

  it("drops duplicates by url, first wins", () => {
    const merged = mergeSubtitles(
      [track({ url: "shared.vtt", label: "Preferred" })],
      [track({ url: "shared.vtt", label: "Duplicate" })]
    );
    expect(merged).toHaveLength(1);
    expect(merged[0]?.label).toBe("Preferred");
  });

  it("drops entries without a url", () => {
    expect(mergeSubtitles([track({ url: "" })], undefined)).toHaveLength(0);
  });

  it("returns an empty list when nothing is provided", () => {
    expect(mergeSubtitles(undefined, undefined)).toEqual([]);
  });
});

describe("isRenderableSubtitle", () => {
  it("accepts only WebVTT", () => {
    expect(isRenderableSubtitle(track({ format: "vtt" }))).toBe(true);
    expect(isRenderableSubtitle(track({ format: "srt" }))).toBe(false);
    expect(isRenderableSubtitle(track({ format: "ass" }))).toBe(false);
  });
});

describe("defaultSubtitleIndex", () => {
  it("picks the first default track", () => {
    const tracks = [track({ url: "a.vtt" }), track({ url: "b.vtt", default: true })];
    expect(defaultSubtitleIndex(tracks)).toBe(1);
  });

  it("ignores defaults that cannot be rendered", () => {
    const tracks = [track({ url: "a.srt", default: true, format: "srt" }), track({ url: "b.vtt" })];
    expect(defaultSubtitleIndex(tracks)).toBe(-1);
  });

  it("returns -1 when no track is marked default", () => {
    expect(defaultSubtitleIndex([track()])).toBe(-1);
  });
});
