// language: TypeScript, file: packages/sources/src/packer.test.ts
import { describe, expect, it } from "vitest";
import { extractHeaders, extractPlayableUrls, unpack } from "./packer";

// Real Dean Edwards packer output, trimmed to the shape hosts actually emit.
const PACKED = `eval(function(p,a,c,k,e,d){e=function(c){return c};if(!''.replace(/^/,String)){while(c--)d[c]=k[c]||c;k=[function(e){return d[e]}];e=function(){return'\\\\w+'};c=1};while(c--)if(k[c])p=p.replace(new RegExp('\\\\b'+e(c)+'\\\\b','g'),k[c]);return p}('0.1("2")',3,3,'player|setup|https://cdn.example/a/index.m3u8'.split('|'),0,{}))`;

describe("unpack", () => {
  it("replaces word references with their dictionary entries", () => {
    expect(unpack(PACKED)).toBe('player.setup("https://cdn.example/a/index.m3u8")');
  });

  it("returns null for plain script that was never packed", () => {
    expect(unpack('<script>var a = 1;</script>')).toBeNull();
  });

  it("rejects a radix outside the packer's own range", () => {
    const bogus = PACKED.replace("',3,3,", "',99,3,");
    expect(unpack(bogus)).toBeNull();
  });

  it("keeps empty dictionary slots from collapsing indexes", () => {
    const withHole = `eval(function(p,a,c,k,e,d){return p}('0||2',3,3,'a||c'.split('|'),0,{}))`;
    // Classic packer: empty dictionary slots produce empty strings; separators in payload are preserved.
    expect(unpack(withHole)).toBe("a||c");
  });
});

describe("extractPlayableUrls", () => {
  it("reads a jwplayer setup config", () => {
    const urls = extractPlayableUrls(
      `<script>jwplayer("v").setup({file:"https://cdn.example/x/index.m3u8"})</script>`,
      "https://host.example/embed/abc"
    );
    expect(urls).toEqual(["https://cdn.example/x/index.m3u8"]);
  });

  it("resolves protocol-relative and root-relative sources", () => {
    const urls = extractPlayableUrls(
      `<source src="//cdn.example/a.mp4"><source src="/media/b.m3u8">`,
      "https://host.example/embed/abc"
    );
    expect(urls).toEqual(["https://cdn.example/a.mp4", "https://host.example/media/b.m3u8"]);
  });

  it("unpacks before searching, so hidden configs are found", () => {
    const urls = extractPlayableUrls(PACKED, "https://host.example/embed/abc");
    expect(urls).toEqual(["https://cdn.example/a/index.m3u8"]);
  });

  it("dedupes and preserves first-seen order", () => {
    const html = `file:"https://cdn.example/a.m3u8" file:"https://cdn.example/a.m3u8"`;
    expect(extractPlayableUrls(html, "https://host.example/")).toEqual(["https://cdn.example/a.m3u8"]);
  });

  it("ignores a URL that resolves to something that is not media", () => {
    const html = `{"url":"https://cdn.example/redirect.php?file=a.m3u8"}`;
    expect(extractPlayableUrls(html, "https://host.example/")).toEqual([]);
  });
});

describe("extractHeaders", () => {
  it("pulls referer and origin out of a player config", () => {
    const headers = extractHeaders(`{referer:"https://provider.example/", origin:"https://provider.example"}`);
    expect(headers).toEqual({
      referer: "https://provider.example/",
      origin: "https://provider.example",
    });
  });

  it("returns an empty record when the page has no hints", () => {
    expect(extractHeaders("<html></html>")).toEqual({});
  });
});
