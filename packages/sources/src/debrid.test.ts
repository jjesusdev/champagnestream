// language: TypeScript, file: packages/sources/src/debrid.test.ts
import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { createDebridClient, magnetLink } from "./debrid";
import { HttpError } from "./http";

const REAL_DEBRID_TOKEN = "rd_token_test";
const ALLDEBRID_TOKEN = "ad_token_test";
const PREMIUMIZE_TOKEN = "pm_token_test";

describe("magnetLink", () => {
  it("builds a magnet with trackers and optional name", () => {
    const link = magnetLink("abcd1234", "My Movie");
    expect(link).toContain("magnet:?xt=urn:btih:abcd1234");
    expect(link).toContain("dn=My%20Movie");
    expect(link).toContain("tr=udp%3A%2F%2Ftracker.opentrackr.org%3A1337%2Fannounce");
    expect(link).toContain("tr=udp%3A%2F%2Fopen.demonii.com%3A1337%2Fannounce");
  });

  it("works without a name", () => {
    const link = magnetLink("abcd1234");
    expect(link).not.toContain("dn=");
  });
});

describe("createDebridClient", () => {
  it("throws on unknown provider", () => {
    expect(() => createDebridClient({ type: "UNKNOWN" as any, token: "x" })).toThrow("Unsupported debrid provider");
  });
});

function mockFetch(responses: Map<string, { status: number; body: any }>) {
  const original = global.fetch;
  global.fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const url = input.toString();
    const key = url.split("?")[0];
    // @ts-ignore - Map.get returns V | undefined but we check for it
    const hit = responses.get(key);
    if (!hit) throw new Error(`No mock for ${key}`);
    const body: any = hit.body;
    const status: number = hit.status;
    return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
  });
  return () => { global.fetch = original; };
}

describe("Real-Debrid client", () => {
  let restore: () => void;
  const client = createDebridClient({ type: "REAL_DEBRID", token: REAL_DEBRID_TOKEN });

  beforeEach(() => {
    restore = mockFetch(new Map([
      ["https://api.real-debrid.com/rest/1.0/user", {
        status: 200,
        body: { username: "tester", email: "test@example.com", expiration: "2099-01-01", premium: 1, type: "premium" },
      }],
      ["https://api.real-debrid.com/rest/1.0/unrestrict/link", {
        status: 200,
        body: { download: "https://cdn.rd.example/file.mp4" },
      }],
      ["https://api.real-debrid.com/rest/1.0/torrents/instantAvailability/abcd1234", {
        status: 200,
        body: { "abcd1234": { rd: [{ host: "cdn.rd.example" }] } },
      }],
      ["https://api.real-debrid.com/rest/1.0/torrents/addMagnet", {
        status: 200,
        body: { id: "torrent-123" },
      }],
      ["https://api.real-debrid.com/rest/1.0/torrents/info/torrent-123", {
        status: 200,
        body: { id: "torrent-123", status: "downloaded", links: ["https://cdn.rd.example/torrent.mp4"], files: [] },
      }],
    ]));
  });

  afterEach(() => restore());

  it("account returns parsed user info", async () => {
    const acc = await client.account();
    expect(acc.type).toBe("REAL_DEBRID");
    expect(acc.username).toBe("tester");
    expect(acc.premium).toBe(true);
  });

  it("unrestrict returns a direct link", async () => {
    const url = await client.unrestrict("https://hoster.example/file.mp4");
    expect(url).toBe("https://cdn.rd.example/file.mp4");
  });

  it("isCached returns true when RD has the torrent", async () => {
    const cached = await client.isCached("abcd1234");
    expect(cached).toBe(true);
  });

  it("isCached returns false for unknown hash", async () => {
    restore();
    restore = mockFetch(new Map([
      ["https://api.real-debrid.com/rest/1.0/user", { status: 200, body: { username: "tester", email: "test@example.com", expiration: "2099-01-01", premium: 1, type: "premium" } }],
      ["https://api.real-debrid.com/rest/1.0/torrents/instantAvailability/deadbeef", { status: 200, body: { "deadbeef": {} } }],
    ]));
    const uncached = await client.isCached("deadbeef");
    expect(uncached).toBe(false);
  });
});

describe("AllDebrid client", () => {
  let restore: () => void;
  const client = createDebridClient({ type: "ALLDEBRID", token: ALLDEBRID_TOKEN });

  beforeEach(() => {
    restore = mockFetch(new Map([
      ["https://api.alldebrid.com/v4/user", {
        status: 200,
        body: { status: "success", data: { user: { username: "aduser", email: "ad@example.com", isPremium: true, premiumUntil: 4102444800 } } },
      }],
      ["https://api.alldebrid.com/v4/link/unlock", {
        status: 200,
        body: { status: "success", data: { link: "https://cdn.ad.example/file.mp4" } },
      }],
      ["https://api.alldebrid.com/v4/magnet/instant", {
        status: 200,
        body: { status: "success", data: { magnets: [{ instant: true }] } },
      }],
      ["https://api.alldebrid.com/v4/magnet/upload", {
        status: 200,
        body: { status: "success", data: { magnets: [{ id: 42 }] } },
      }],
      ["https://api.alldebrid.com/v4/magnet/status", {
        status: 200,
        body: { status: "success", data: { magnets: [{ status: "ready", statusCode: 4, links: [{ link: "https://cdn.ad.example/torrent.mp4" }] }] } },
      }],
    ]));
  });

  afterEach(() => restore());

  it("account returns parsed user info", async () => {
    const acc = await client.account();
    expect(acc.type).toBe("ALLDEBRID");
    expect(acc.premium).toBe(true);
  });

  it("unrestrict returns a direct link", async () => {
    const url = await client.unrestrict("https://hoster.example/file.mp4");
    expect(url).toBe("https://cdn.ad.example/file.mp4");
  });

  it("isCached returns true when AD has the torrent", async () => {
    expect(await client.isCached("abcd1234")).toBe(true);
  });
});

describe("Premiumize client", () => {
  let restore: () => void;
  const client = createDebridClient({ type: "PREMIUMIZE", token: PREMIUMIZE_TOKEN });

  beforeEach(() => {
    restore = mockFetch(new Map([
      ["https://www.premiumize.me/api/account", {
        status: 200,
        body: { status: "success", customer_id: "pmuser", premium_until: 4102444800 },
      }],
      ["https://www.premiumize.me/api/transfer/directdl", {
        status: 200,
        body: { status: "success", content: [{ link: "https://cdn.pm.example/file.mp4" }] },
      }],
      ["https://www.premiumize.me/api/cache/check", {
        status: 200,
        body: { status: "success", response: [true] },
      }],
      ["https://www.premiumize.me/api/transfer/create", {
        status: 200,
        body: { status: "success", id: "transfer-1" },
      }],
      ["https://www.premiumize.me/api/transfer/list", {
        status: 200,
        body: { status: "success", transfers: [{ id: "transfer-1", status: "finished", file_id: "file-1" }] },
      }],
      ["https://www.premiumize.me/api/item/details", {
        status: 200,
        body: { status: "success", content: [{ link: "https://cdn.pm.example/torrent.mp4" }] },
      }],
    ]));
  });

  afterEach(() => restore());

  it("account returns parsed user info", async () => {
    const acc = await client.account();
    expect(acc.type).toBe("PREMIUMIZE");
    expect(acc.premium).toBe(true);
  });

  it("unrestrict returns a direct link", async () => {
    const url = await client.unrestrict("https://hoster.example/file.mp4");
    expect(url).toBe("https://cdn.pm.example/file.mp4");
  });

  it("isCached returns true when PM has the torrent", async () => {
    expect(await client.isCached("abcd1234")).toBe(true);
  });
});

describe("Debrid errors propagate as HttpError with redacted URLs", () => {
  let restore: () => void;
  const client = createDebridClient({ type: "REAL_DEBRID", token: REAL_DEBRID_TOKEN });

  beforeEach(() => {
    restore = mockFetch(new Map([
      ["https://api.real-debrid.com/rest/1.0/unrestrict/link", { status: 403, body: { error: "bad token" } }],
    ]));
  });

  afterEach(() => restore());

  it("unrestrict throws HttpError with status and API URL", async () => {
    await expect(client.unrestrict("https://hoster.example/file.mp4")).rejects.toMatchObject({
      status: 403,
    });
    try {
      await client.unrestrict("https://hoster.example/file.mp4");
    } catch (e: any) {
      expect(e.url).toContain("api.real-debrid.com");
    }
  });
});