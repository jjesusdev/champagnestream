// language: TypeScript, file: packages/iptv/src/m3u.test.ts
import { describe, expect, it } from "vitest";
import { parseM3U, parseM3UEpgUrls } from "./m3u";

describe("parseM3U", () => {
  it("parses a standard playlist with attributes", () => {
    const playlist = `#EXTM3U url-tvg="https://epg.example/guide.xml"
#EXTINF:-1 tvg-id="bbc.uk" tvg-name="BBC One" tvg-logo="https://cdn.example/bbc.png" group-title="News",BBC One HD
https://stream.example/bbc/index.m3u8
#EXTINF:0 group-title="Movies",Dune (2021)
https://stream.example/dune.mp4`;

    const { channels, groups, errors } = parseM3U(playlist);

    expect(errors).toEqual([]);
    expect(groups).toEqual(["Movies", "News"]);
    expect(channels).toHaveLength(2);
    expect(channels[0]).toMatchObject({
      name: "BBC One HD",
      group: "News",
      tvgId: "bbc.uk",
      tvgName: "BBC One",
      tvgLogo: "https://cdn.example/bbc.png",
      streamUrl: "https://stream.example/bbc/index.m3u8",
      isLive: true,
    });
    expect(channels[1]).toMatchObject({ name: "Dune (2021)", group: "Movies" });
  });

  it("keeps commas that belong to the channel name", () => {
    const { channels } = parseM3U(
      `#EXTM3U\n#EXTINF:-1 tvg-id="x",News, Weather & Sports\nhttps://stream.example/x.m3u8`
    );
    expect(channels[0]?.name).toBe("News, Weather & Sports");
  });

  it("reads VLC options that providers need to avoid a 403", () => {
    const { channels } = parseM3U(`#EXTM3U
#EXTINF:-1 tvg-id="tnt.us",TNT
#EXTVLCOPT:http-referrer=https://provider.example/
#EXTVLCOPT:http-user-agent=Mozilla/5.0 Test
https://stream.example/tnt.m3u8`);

    expect(channels[0]?.referrer).toBe("https://provider.example/");
    expect(channels[0]?.userAgent).toBe("Mozilla/5.0 Test");
  });

  it("accepts #EXTGRP as the group source", () => {
    const { channels, groups } = parseM3U(
      `#EXTM3U\n#EXTINF:-1 tvg-id="a",Channel A\n#EXTGRP:Sports\nhttps://s.example/a.m3u8`
    );
    expect(channels[0]?.group).toBe("Sports");
    expect(groups).toEqual(["Sports"]);
  });

  it("drops duplicate entries for the same id and url", () => {
    const { channels } = parseM3U(`#EXTM3U
#EXTINF:-1 tvg-id="dup",Channel
https://s.example/a.m3u8
#EXTINF:-1 tvg-id="dup",Channel Copy
https://s.example/a.m3u8`);
    expect(channels).toHaveLength(1);
  });

  it("reports an invalid url without losing the rest of the playlist", () => {
    const { channels, errors } = parseM3U(`#EXTM3U
#EXTINF:-1,Broken
not-a-url
#EXTINF:-1,Good
https://s.example/good.m3u8`);
    expect(channels).toHaveLength(1);
    expect(channels[0]?.name).toBe("Good");
    expect(errors.join(" ")).toContain("Invalid stream URL");
  });

  it("flags a missing #EXTM3U header but still parses", () => {
    const { channels, errors } = parseM3U(`#EXTINF:-1,No Header\nhttps://s.example/a.m3u8`);
    expect(channels).toHaveLength(1);
    expect(errors.join(" ")).toMatch(/missing the #EXTM3U header/i);
  });

  it("handles a BOM and CRLF line endings", () => {
    const { channels } = parseM3U(`\uFEFF#EXTM3U\r\n#EXTINF:-1,Bom\r\nhttps://s.example/bom.m3u8\r\n`);
    expect(channels[0]?.name).toBe("Bom");
  });

  it("assigns stable unique ids", () => {
    const { channels } = parseM3U(`#EXTM3U
#EXTINF:-1,One
https://s.example/1.m3u8
#EXTINF:-1,One
https://s.example/2.m3u8`);
    expect(channels[0]?.id).not.toBe(channels[1]?.id);
  });
});

describe("parseM3UEpgUrls", () => {
  it("splits the url-tvg header attribute", () => {
    const urls = parseM3UEpgUrls(
      `#EXTM3U url-tvg="https://a.example/1.xml,https://b.example/2.xml.gz"`
    );
    expect(urls).toEqual(["https://a.example/1.xml", "https://b.example/2.xml.gz"]);
  });

  it("returns nothing when the header has no guide url", () => {
    expect(parseM3UEpgUrls("#EXTM3U\n#EXTINF:-1,x\nhttps://s.example/x")).toEqual([]);
  });
});
