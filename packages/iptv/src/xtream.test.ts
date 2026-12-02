// language: TypeScript, file: packages/iptv/src/xtream.test.ts
import { describe, expect, it } from "vitest";
import {
  mapXtreamChannels,
  parseXtreamCategories,
  parseXtreamEpg,
  parseXtreamStreams,
  xtreamApiUrl,
  xtreamEpgToEvents,
  xtreamStreamUrl,
} from "./xtream";

const credentials = { username: "demo", password: "s3cret" };

describe("xtreamApiUrl", () => {
  it("builds player_api urls with credentials", () => {
    const url = xtreamApiUrl("https://panel.example:8443/", credentials, "get_live_streams", {
      category_id: 3,
    });
    expect(url).toBe(
      "https://panel.example:8443/player_api.php?username=demo&password=s3cret&action=get_live_streams&category_id=3"
    );
  });

  it("omits the action when there is none", () => {
    expect(xtreamApiUrl("https://panel.example", credentials)).toBe(
      "https://panel.example/player_api.php?username=demo&password=s3cret"
    );
  });
});

describe("xtreamStreamUrl", () => {
  it("defaults to HLS for browser playback", () => {
    expect(xtreamStreamUrl("https://panel.example", credentials, 4242)).toBe(
      "https://panel.example/live/demo/s3cret/4242.m3u8"
    );
  });

  it("supports explicit ts", () => {
    expect(xtreamStreamUrl("https://panel.example", credentials, 1, "ts")).toBe(
      "https://panel.example/live/demo/s3cret/1.ts"
    );
  });
});

describe("parseXtreamCategories", () => {
  it("keeps valid rows and coerces ids to strings", () => {
    const rows = parseXtreamCategories([
      { category_id: "5", category_name: "Sports" },
      { category_id: 6, category_name: "News" },
      { nope: true },
      "garbage",
    ]);
    expect(rows).toEqual([
      { category_id: "5", category_name: "Sports", parent_id: undefined },
      { category_id: "6", category_name: "News", parent_id: undefined },
    ]);
  });
});

describe("parseXtreamStreams / mapXtreamChannels", () => {
  it("rejects non-array payloads (bad login shape)", () => {
    expect(parseXtreamStreams({ user_info: { auth: 0 } })).toEqual([]);
  });

  it("maps streams onto channels with the category name as group", () => {
    const streams = parseXtreamStreams([
      { num: 1, name: "BBC One", stream_type: "live", stream_id: 101, stream_icon: "https://i/b.png", epg_channel_id: "bbc.uk", category_id: "5" },
      { num: 2, name: "No category", stream_type: "live", stream_id: 102 },
      { name: "missing id" },
    ]);

    const channels = mapXtreamChannels(streams, {
      baseUrl: "https://panel.example",
      ...credentials,
      categories: [{ category_id: "5", category_name: "News" }],
    });

    expect(channels).toHaveLength(2);
    expect(channels[0]).toMatchObject({
      id: "xtream:101",
      name: "BBC One",
      group: "News",
      tvgId: "bbc.uk",
      logo: "https://i/b.png",
      streamUrl: "https://panel.example/live/demo/s3cret/101.m3u8",
    });
    expect(channels[1]?.group).toBeUndefined();
  });

  it("prefers direct_source when the panel provides one", () => {
    const channels = mapXtreamChannels(
      parseXtreamStreams([
        { num: 1, name: "Direct", stream_type: "live", stream_id: 7, direct_source: "https://cdn.example/live.m3u8" },
      ]),
      { baseUrl: "https://panel.example", ...credentials }
    );
    expect(channels[0]?.streamUrl).toBe("https://cdn.example/live.m3u8");
  });
});

describe("parseXtreamEpg", () => {
  it("reads epg_listings and decodes base64 titles", () => {
    const encoded = Buffer.from("Morning News", "utf8").toString("base64");
    const rows = parseXtreamEpg({
      epg_listings: [
        { channel_id: "bbc.uk", start_timestamp: "1767225600", stop_timestamp: "1767229200", title: encoded },
      ],
    });

    expect(rows).toHaveLength(1);
    expect(rows[0]?.title).toBe("Morning News");
    expect(rows[0]?.start).toBe(1767225600);
  });

  it("keeps plain titles untouched", () => {
    const rows = parseXtreamEpg([
      { channel_id: "x", start_timestamp: 1, stop_timestamp: 2, title: "Evening News" },
    ]);
    expect(rows[0]?.title).toBe("Evening News");
  });

  it("drops rows without timestamps", () => {
    expect(parseXtreamEpg([{ channel_id: "x", title: "Broken" }])).toEqual([]);
  });
});

describe("xtreamEpgToEvents", () => {
  it("converts epoch seconds to milliseconds and matches channels by tvg id", () => {
    const events = xtreamEpgToEvents(
      [{ channel_id: "bbc.uk", start: 1767225600, stop: 1767229200, title: "News" }],
      new Map([["bbc.uk", "db-channel-1"]])
    );

    expect(events).toEqual([
      {
        id: "db-channel-1:1767225600000",
        channelId: "db-channel-1",
        title: "News",
        description: undefined,
        start: 1767225600000,
        end: 1767229200000,
      },
    ]);
  });

  it("ignores events for channels we do not have", () => {
    expect(
      xtreamEpgToEvents([{ channel_id: "unknown", start: 1, stop: 2, title: "x" }], new Map())
    ).toEqual([]);
  });
});
