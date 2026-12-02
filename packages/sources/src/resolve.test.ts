// language: TypeScript, file: packages/sources/src/resolve.test.ts
import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { createDebridClient } from "./debrid";
import { resolveSources } from "./resolve";
import { type AddonSource } from "./stremio";
import { HttpError } from "./http";

const MOCK_RD_TOKEN = "rd_test";
const MOCK_ADDON_URL = "https://addon.example/manifest.json";

function mockFetch(responses: Map<string, { status: number; body: any; delayMs?: number }>) {
  const original = global.fetch;
  global.fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const url = input.toString();
    const key = url.split("?")[0];
    // @ts-ignore - Map.get returns V | undefined but we check for it
    const hit = responses.get(key);
    if (!hit) throw new Error(`No mock for ${key}`);
    if (hit.delayMs) await new Promise(r => setTimeout(r, hit.delayMs));
    const body: any = typeof hit.body === "function" ? hit.body() : hit.body;
    const status: number = hit.status;
    return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
  });
  return () => { global.fetch = original; };
}

describe("resolveSources orchestration", () => {
  let restore: () => void;
  let debrid: ReturnType<typeof createDebridClient>;
  const addon: AddonSource = { manifestUrl: MOCK_ADDON_URL, name: "TestAddon", priority: 10 };

  beforeEach(() => {
    debrid = createDebridClient({ type: "REAL_DEBRID", token: MOCK_RD_TOKEN });
    restore = mockFetch(new Map([
      // Addon manifest
      ["https://addon.example/manifest.json", {
        status: 200,
        body: { id: "org.test", version: "1.0.0", name: "TestAddon", types: ["movie", "series"], resources: ["stream"] },
      }],
      // Addon stream endpoint for movie
      ["https://addon.example/stream/movie/tt1234567.json", {
        status: 200,
        body: { streams: [
          { url: "https://cdn.addon.example/direct.mp4", name: "Direct 1080p", quality: "1080p" },
          { infoHash: "abcd1234", name: "Torrent 4K", quality: "4k", behaviorHints: { filename: "Movie.2160p.mkv" } },
        ]},
      }],
      // Addon stream endpoint for series
      ["https://addon.example/stream/series/tt1234567%3A1%3A2.json", {
        status: 200,
        body: { streams: [
          { url: "https://cdn.addon.example/ep1.mp4", name: "Ep 1", quality: "720p" },
        ]},
      }],
      // Real-Debrid calls for the torrent
      ["https://api.real-debrid.com/rest/1.0/torrents/instantAvailability/abcd1234", {
        status: 200,
        body: { "abcd1234": { rd: [{ host: "cdn.rd.example" }] } },
      }],
      ["https://api.real-debrid.com/rest/1.0/torrents/addMagnet", {
        status: 200,
        body: { id: "torrent-1" },
      }],
      ["https://api.real-debrid.com/rest/1.0/torrents/info/torrent-1", {
        status: 200,
        body: { status: "downloaded", links: ["https://cdn.rd.example/Movie.2160p.mkv"], files: [] },
      }],
      ["https://api.real-debrid.com/rest/1.0/torrents/selectFiles/torrent-1", { status: 200, body: {} }],
      ["https://api.real-debrid.com/rest/1.0/unrestrict/link", { status: 200, body: { download: "https://cdn.rd.example/Movie.2160p.mkv" } }],
    ]));
  });

  afterEach(() => restore());

  it("resolves a movie with direct + debrid streams, sorts by quality", async () => {
    const result = await resolveSources(
      { imdbId: "tt1234567", mediaType: "movie", title: "Test Movie" },
      { addons: [addon], debrid }
    );
    expect(result.sources).toHaveLength(2);
    // 4k debrid stream first
    expect(result.sources[0]!).toMatchObject({ quality: "4k", type: "debrid", name: "Movie.2160p.mkv" });
    // 1080p direct stream second
    expect(result.sources[1]!).toMatchObject({ quality: "1080p", type: "stremio" });
    expect(result.failures).toEqual([]);
  });

  it("resolves a series episode", async () => {
    const result = await resolveSources(
      { imdbId: "tt1234567", mediaType: "tv", season: 1, episode: 2 },
      { addons: [addon], debrid }
    );
    expect(result.sources).toHaveLength(1);
    expect(result.sources[0]!).toMatchObject({ quality: "720p", type: "stremio" });
  });

  it("falls back to tmdb id when imdb missing", async () => {
    restore();
    restore = mockFetch(new Map([
      ["https://addon.example/manifest.json", { status: 200, body: { id: "org.test", version: "1.0.0", name: "TestAddon", types: ["movie"], resources: ["stream"] } }],
      ["https://addon.example/stream/movie/tmdb%3A12345.json", { status: 200, body: { streams: [{ url: "https://cdn.example/tmdb.mp4", quality: "1080p" }] } }],
    ]));
    const result = await resolveSources(
      { tmdbId: "12345", mediaType: "movie" },
      { addons: [addon], debrid }
    );
    expect(result.sources.length).toBeGreaterThan(0);
  });

  it("fails cleanly when no external id provided", async () => {
    const result = await resolveSources({ mediaType: "movie" }, { addons: [addon], debrid });
    expect(result.sources).toEqual([]);
    expect(result.failures).toHaveLength(1);
    expect(result.failures[0]?.provider).toBe("catalog");
  });

  it("does not resolve uncached torrents when allowUncached is false", async () => {
    // Change the cache check to return false
    restore();
    restore = mockFetch(new Map([
      ["https://addon.example/manifest.json", { status: 200, body: { id: "org.test", version: "1.0.0", name: "TestAddon", types: ["movie"], resources: ["stream"] } }],
      ["https://addon.example/stream/movie/tt1234567.json", { status: 200, body: { streams: [{ infoHash: "deadbeef", name: "Uncached", quality: "1080p" }] } }],
      ["https://api.real-debrid.com/rest/1.0/torrents/instantAvailability/deadbeef", { status: 200, body: { "deadbeef": {} } }],
    ]));
    const result = await resolveSources(
      { imdbId: "tt1234567", mediaType: "movie" },
      { addons: [addon], debrid, allowUncached: false }
    );
    expect(result.sources).toEqual([]);
    expect(result.failures.some(f => f.message.includes("not cached"))).toBe(true);
  });

  it("resolves uncached torrents when allowUncached is true", async () => {
    restore();
    restore = mockFetch(new Map([
      ["https://addon.example/manifest.json", { status: 200, body: { id: "org.test", version: "1.0.0", name: "TestAddon", types: ["movie"], resources: ["stream"] } }],
      ["https://addon.example/stream/movie/tt1234567.json", { status: 200, body: { streams: [{ infoHash: "deadbeef", name: "Uncached", quality: "1080p", behaviorHints: { filename: "movie.mp4" } }] } }],
      ["https://api.real-debrid.com/rest/1.0/torrents/instantAvailability/deadbeef", { status: 200, body: { "deadbeef": { rd: [] } } }],
      ["https://api.real-debrid.com/rest/1.0/torrents/addMagnet", { status: 200, body: { id: "torrent-2" } }],
      // selectFiles is called after addMagnet
      ["https://api.real-debrid.com/rest/1.0/torrents/selectFiles/torrent-2", { status: 200, body: {} }],
      ["https://api.real-debrid.com/rest/1.0/torrents/info/torrent-2", { status: 200, body: { status: "downloaded", links: ["https://cdn.rd.example/movie.mp4"], files: [] } }],
      // unrestrict is called on the downloaded link
      ["https://api.real-debrid.com/rest/1.0/unrestrict/link", { status: 200, body: { download: "https://cdn.rd.example/movie.mp4" } }],
    ]));
    const result = await resolveSources(
      { imdbId: "tt1234567", mediaType: "movie" },
      { addons: [addon], debrid, allowUncached: true }
    );
    expect(result.sources).toHaveLength(1);
    expect(result.sources[0]!.type).toBe("debrid");
  });

  it("dedupes identical URLs from different addons", async () => {
    const addon2: AddonSource = { manifestUrl: "https://addon2.example/manifest.json", name: "Addon2", priority: 5 };
    restore();
    restore = mockFetch(new Map([
      ["https://addon.example/manifest.json", { status: 200, body: { id: "a", version: "1", name: "TestAddon", types: ["movie"], resources: ["stream"] } }],
      ["https://addon2.example/manifest.json", { status: 200, body: { id: "b", version: "1", name: "Addon2", types: ["movie"], resources: ["stream"] } }],
      ["https://addon.example/stream/movie/tt123.json", { status: 200, body: { streams: [{ url: "https://cdn.example/same.mp4", quality: "1080p" }] } }],
      ["https://addon2.example/stream/movie/tt123.json", { status: 200, body: { streams: [{ url: "https://cdn.example/same.mp4", quality: "720p" }] } }],
    ]));
    const result = await resolveSources(
      { imdbId: "tt123", mediaType: "movie" },
      { addons: [addon, addon2], debrid: null }
    );
    expect(result.sources).toHaveLength(1);
    expect(result.sources[0]!.url).toBe("https://cdn.example/same.mp4");
    expect(result.sources[0]!.quality).toBe("1080p");
  });

  it("isolates addon failures and continues with others", async () => {
    const brokenAddon: AddonSource = { manifestUrl: "https://broken.example/manifest.json", name: "Broken", priority: 20 };
    restore();
    restore = mockFetch(new Map([
      ["https://addon.example/manifest.json", { status: 200, body: { id: "a", version: "1", name: "TestAddon", types: ["movie"], resources: ["stream"] } }],
      ["https://broken.example/manifest.json", { status: 200, body: { id: "b", version: "1", name: "Broken", types: ["movie"], resources: ["stream"] } }],
      ["https://addon.example/stream/movie/tt123.json", { status: 200, body: { streams: [{ url: "https://cdn.example/good.mp4", quality: "1080p" }] } }],
      ["https://broken.example/stream/movie/tt123.json", { status: 500, body: { error: "server error" } }],
    ]));
    const result = await resolveSources(
      { imdbId: "tt123", mediaType: "movie" },
      { addons: [brokenAddon, addon], debrid: null }
    );
    expect(result.sources).toHaveLength(1);
    expect(result.failures.some(f => f.provider === "Broken")).toBe(true);
  });

  it("resolves embed URLs alongside addon streams", async () => {
    restore();
    // The embed resolution uses fetchText which doesn't go through the JSON mock
    // We need to mock the global fetch for text/html too
    const originalFetch = global.fetch;
    global.fetch = vi.fn(async (url: string | URL, init?: RequestInit) => {
      const key = url.toString();
      if (key === "https://addon.example/manifest.json") {
        return new Response(JSON.stringify({ id: "a", version: "1", name: "TestAddon", types: ["movie"], resources: ["stream"] }), { status: 200, headers: { "content-type": "application/json" } });
      }
      if (key === "https://addon.example/stream/movie/tt123.json") {
        return new Response(JSON.stringify({ streams: [{ url: "https://cdn.addon.example/direct.mp4", quality: "720p" }] }), { status: 200, headers: { "content-type": "application/json" } });
      }
      if (key === "https://streamtape.com/e/abc") {
        return new Response(`<html><script>var get_video = "https://cdn.tape.example/stream.m3u8";</script></html>`, { status: 200, headers: { "content-type": "text/html" } });
      }
      throw new Error(`No mock for ${key}`);
    }) as any;
    const restoreFetch = () => { global.fetch = originalFetch; };

    try {
      const result = await resolveSources(
        { imdbId: "tt123", mediaType: "movie" },
        { addons: [addon], debrid: null, embedUrls: ["https://streamtape.com/e/abc"] }
      );
      expect(result.sources).toHaveLength(2);
      const embedSource = result.sources.find(s => s.type === "embed");
      expect(embedSource).toBeDefined();
      expect(embedSource?.url).toBe("https://cdn.tape.example/stream.m3u8");
    } finally {
      restoreFetch();
    }
  });
});

describe("resolveSources timeout bound", () => {
  it("respects timeoutMs for debrid polling via allowUncached", async () => {
    const debrid = createDebridClient({ type: "REAL_DEBRID", token: MOCK_RD_TOKEN });
    let pollCount = 0;
    const restore = mockFetch(new Map([
      ["https://addon.example/manifest.json", { status: 200, body: { id: "a", version: "1", name: "Test", types: ["movie"], resources: ["stream"] } }],
      ["https://addon.example/stream/movie/tt123.json", { status: 200, body: { streams: [{ infoHash: "abcd1234", quality: "1080p" }] } }],
      ["https://api.real-debrid.com/rest/1.0/torrents/instantAvailability/abcd1234", { status: 200, body: { "abcd1234": { rd: [] } } }],
      ["https://api.real-debrid.com/rest/1.0/torrents/addMagnet", { status: 200, body: { id: "torrent-1" } }],
      ["https://api.real-debrid.com/rest/1.0/torrents/info/torrent-1", {
        status: 200,
        delayMs: 100,
        body: () => { pollCount++; return { status: "downloading", links: [], files: [] }; },
      }],
    ]));
    const start = Date.now();
    try {
      await resolveSources(
        { imdbId: "tt123", mediaType: "movie" },
        { addons: [{ manifestUrl: "https://addon.example/manifest.json", name: "T", priority: 1 }], debrid, allowUncached: true, timeoutMs: 500 }
      );
    } catch {}
    const elapsed = Date.now() - start;
    expect(elapsed).toBeLessThan(2000);
    expect(pollCount).toBeGreaterThanOrEqual(1);
    restore();
  });
});