// language: TypeScript, file: packages/sources/src/stremio.test.ts
import { describe, expect, it } from "vitest";
import {
  fetchAddonStreams,
  fetchManifest,
  manifestBase,
  normalizeManifestUrl,
  parseQuality,
  sourceLabel,
  stremioStreamId,
  stremioStreamUrl,
} from "./stremio";
import { fetchJson, HttpError } from "./http";

describe("normalizeManifestUrl / manifestBase / stremioStreamUrl / stremioStreamId", () => {
  it("normalizes a bare base URL to manifest.json", () => {
    expect(normalizeManifestUrl("https://addon.example")).toBe("https://addon.example/manifest.json");
    expect(normalizeManifestUrl("https://addon.example/")).toBe("https://addon.example/manifest.json");
  });

  it("leaves a manifest URL alone", () => {
    expect(normalizeManifestUrl("https://addon.example/manifest.json")).toBe("https://addon.example/manifest.json");
  });

  it("computes the base and stream endpoint for movies", () => {
    expect(manifestBase("https://addon.example/manifest.json")).toBe("https://addon.example");
    expect(stremioStreamUrl("https://addon.example/manifest.json", { id: "tt123", type: "movie" })).toBe(
      "https://addon.example/stream/movie/tt123.json"
    );
    expect(stremioStreamId({ id: "tt123", type: "movie" })).toBe("tt123");
  });

  it("computes series stream id with season/episode", () => {
    expect(stremioStreamId({ id: "tt456", type: "series", season: 1, episode: 2 })).toBe("tt456:1:2");
    expect(stremioStreamUrl("https://addon.example/manifest.json", { id: "tt456", type: "series", season: 1, episode: 2 })).toBe(
      "https://addon.example/stream/series/tt456%3A1%3A2.json"
    );
  });

  it("anime is a series endpoint", () => {
    expect(stremioStreamUrl("https://addon.example/manifest.json", { id: "tt789", type: "anime", season: 1, episode: 1 })).toBe(
      "https://addon.example/stream/series/tt789%3A1%3A1.json"
    );
  });
});

describe("parseQuality", () => {
  it("reads 4K from title/name/filename/quality", () => {
    expect(parseQuality({ quality: "2160p", name: "", title: "" })).toBe("4k");
    expect(parseQuality({ quality: "4K", name: "", title: "" })).toBe("4k");
    expect(parseQuality({ quality: "uhd", name: "", title: "" })).toBe("4k");
  });

  it("reads 1080p", () => {
    expect(parseQuality({ quality: "1080", name: "", title: "" })).toBe("1080p");
    expect(parseQuality({ quality: "1080p", name: "", title: "" })).toBe("1080p");
  });

  it("reads 720p", () => {
    expect(parseQuality({ quality: "720", name: "", title: "" })).toBe("720p");
  });

  it("falls back to sd", () => {
    expect(parseQuality({ quality: "480p", name: "HD", title: "", behaviorHints: { filename: "video.mp4" } })).toBe("sd");
    expect(parseQuality({ quality: "cam", name: "", title: "" })).toBe("sd");
  });
});

describe("sourceLabel", () => {
  it("prefers filename, then title, then name, then addon", () => {
    expect(sourceLabel({ behaviorHints: { filename: "movie.mkv" } } as any, "Addon")).toBe("movie.mkv");
    expect(sourceLabel({ title: "My Title" } as any, "Addon")).toBe("My Title");
    expect(sourceLabel({ name: "My Name" } as any, "Addon")).toBe("My Name");
    expect(sourceLabel({} as any, "Addon")).toBe("Addon");
  });
});

describe("fetchManifest / fetchAddonStreams", () => {
  it("rejects a manifest that lacks required id", async () => {
    const mock = global.fetch;
    global.fetch = async () =>
      new Response(JSON.stringify({ version: "1" }), { headers: { "content-type": "application/json" } });
    await expect(fetchManifest("https://addon.example/manifest.json")).rejects.toBeInstanceOf(HttpError);
    global.fetch = mock;
  });
});