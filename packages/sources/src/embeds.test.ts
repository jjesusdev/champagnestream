// language: TypeScript, file: packages/sources/src/embeds.test.ts
import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { detectEmbedProvider, extractEmbedUrls, resolveEmbed } from "./embeds";
import { HttpError } from "./http";

const STREAMTAPE_PAGE = `<html>
<body>
<script>
var get_video = "https://streamtape.example/get_video?id=abc123&expires=12345&ip=1.2.3.4&token=xyz";
player.setup({file: get_video});
</script>
</body>
</html>`;

const VIDHIDE_PAGE = `<html>
<body>
<div id="player"></div>
<script>
eval(function(p,a,c,k,e,d){e=function(c){return c};while(c--)if(k[c])p=p.replace(new RegExp('\\\\b'+e(c)+'\\\\b','g'),k[c]);return p}('0.1("2")',3,3,'player|setup|https://cdn.vidhide.example/video.m3u8'.split('|'),0,{}))
</script>
</body>
</html>`;

const GENERIC_PAGE = `<html>
<body>
<video src="https://cdn.generic.example/stream.m3u8"></video>
<source src="https://cdn.generic.example/backup.mp4">
</body>
</html>`;

const IFRAME_PAGE = `<html>
<body>
<iframe src="https://streamtape.example/e/abc123"></iframe>
<iframe src="https://vidhide.example/embed/xyz"></iframe>
<iframe src="https://unknown.example/frame"></iframe>
</body>
</html>`;

function mockFetch(responses: Map<string, { status: number; body: string }>) {
  const original = global.fetch;
  global.fetch = vi.fn(async (url: string | URL) => {
    const key = url.toString();
    const hit = responses.get(key);
    if (!hit) throw new Error(`No mock for ${key}`);
    return new Response(hit.body, { status: hit.status, headers: { "content-type": "text/html" } });
  }) as any;
  return () => { global.fetch = original; };
}

describe("detectEmbedProvider", () => {
  it("maps known hosts to providers", () => {
    expect(detectEmbedProvider("https://streamtape.com/e/abc")).toBe("streamtape");
    expect(detectEmbedProvider("https://strtape.xyz/v/xyz")).toBe("streamtape");
    expect(detectEmbedProvider("https://vidhidepro.com/v/123")).toBe("vidhide");
    expect(detectEmbedProvider("https://embed.su/e/abc")).toBe("embed.su");
    expect(detectEmbedProvider("https://voe.sx/e/abc")).toBe("voe");
    expect(detectEmbedProvider("https://doodstream.com/e/abc")).toBe("doodstream");
    expect(detectEmbedProvider("https://streamwish.to/e/abc")).toBe("streamwish");
    expect(detectEmbedProvider("https://vidoza.net/e/abc")).toBe("vidoza");
    expect(detectEmbedProvider("https://filemoon.in/e/abc")).toBe("filemoon");
  });

  it("returns unknown for unrecognised hosts", () => {
    expect(detectEmbedProvider("https://random.host/video")).toBe("unknown");
  });

  it("handles malformed URLs", () => {
    expect(detectEmbedProvider("not a url")).toBe("unknown");
  });
});

describe("resolveEmbed", () => {
  let restore: () => void;

  afterEach(() => restore?.());

  it("resolves streamtape via the get_video pattern", async () => {
    restore = mockFetch(new Map([
      ["https://streamtape.com/e/abc123", { status: 200, body: STREAMTAPE_PAGE }],
    ]));
    const result = await resolveEmbed("https://streamtape.com/e/abc123");
    expect(result.provider).toBe("streamtape");
    expect(result.url).toBe("https://streamtape.example/get_video?id=abc123&expires=12345&ip=1.2.3.4&token=xyz");
    expect(result.headers.referer).toBe("https://streamtape.com/e/abc123");
  });

  it("resolves vidhide via the unpacked packer", async () => {
    restore = mockFetch(new Map([
      ["https://vidhide.com/v/xyz", { status: 200, body: VIDHIDE_PAGE }],
    ]));
    const result = await resolveEmbed("https://vidhide.com/v/xyz");
    expect(result.provider).toBe("vidhide");
    expect(result.url).toBe("https://cdn.vidhide.example/video.m3u8");
  });

  it("resolves a generic page with bare media URLs", async () => {
    restore = mockFetch(new Map([
      ["https://generic.example/watch", { status: 200, body: GENERIC_PAGE }],
    ]));
    const result = await resolveEmbed("https://generic.example/watch");
    expect(result.provider).toBe("unknown");
    expect(result.url).toBe("https://cdn.generic.example/stream.m3u8");
  });

  it("throws 422 when an unknown host has no media URL", async () => {
    restore = mockFetch(new Map([
      ["https://unknown.example/player", { status: 200, body: "<html><body>No media here</body></html>" }],
    ]));
    await expect(resolveEmbed("https://unknown.example/player")).rejects.toMatchObject({
      status: 422,
    });
    try {
      await resolveEmbed("https://unknown.example/player");
    } catch (e: any) {
      expect(e.message).toContain("no media URL in the page");
    }
  });

  it("throws 501 for doodstream which needs token exchange", async () => {
    restore = mockFetch(new Map([
      ["https://doodstream.com/e/abc", { status: 200, body: `<html><body>/pass_md5/abc123</body></html>` }],
    ]));
    await expect(resolveEmbed("https://doodstream.com/e/abc")).rejects.toMatchObject({
      status: 501,
      message: expect.stringContaining("token exchange"),
    });
  });

  it("includes the embed URL as referer and browser UA in headers", async () => {
    restore = mockFetch(new Map([
      ["https://streamtape.com/e/abc", { status: 200, body: STREAMTAPE_PAGE }],
    ]));
    const result = await resolveEmbed("https://streamtape.com/e/abc");
    expect(result.headers.referer).toBe("https://streamtape.com/e/abc");
    expect(result.headers["user-agent"]).toContain("Chrome");
  });
});

describe("extractEmbedUrls", () => {
  it("pulls iframe srcs and filters unknown providers", () => {
    const urls = extractEmbedUrls(IFRAME_PAGE, "https://host.example/");
    expect(urls).toEqual([
      "https://streamtape.example/e/abc123",
      "https://vidhide.example/embed/xyz",
    ]);
  });

  it("returns empty array when no iframes", () => {
    expect(extractEmbedUrls("<html></html>", "https://x/")).toEqual([]);
  });
});