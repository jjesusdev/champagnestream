// language: TypeScript, file: packages/iptv/src/xmltv.test.ts
import { describe, expect, it } from "vitest";
import { parseXmltv, parseXmltvDate, xmltvToEvents } from "./xmltv";

const GUIDE = `<?xml version="1.0" encoding="UTF-8"?>
<tv generator-info-name="test">
  <channel id="bbc.uk">
    <display-name lang="en">BBC One</display-name>
    <icon src="https://cdn.example/bbc.png"/>
  </channel>
  <channel id="itv.uk">
    <display-name>ITV</display-name>
  </channel>
  <programme start="20261201120000 +0100" stop="20261201130000 +0100" channel="bbc.uk">
    <title lang="en">Lunchtime News</title>
    <desc lang="en">Headlines &amp; weather</desc>
    <category lang="en">News</category>
    <episode-num system="xmltv_ns">3.11.0/1</episode-num>
    <new/>
  </programme>
  <programme start="20261201130000 +0100" stop="20261201140000 +0100" channel="itv.uk">
    <title>Quiz Show</title>
  </programme>
  <programme start="bad" stop="worse" channel="bbc.uk">
    <title>Broken</title>
  </programme>
</tv>`;

describe("parseXmltvDate", () => {
  it("parses the XMLTV timestamp with its offset", () => {
    expect(parseXmltvDate("20261201120000 +0100")).toBe(Date.parse("2026-12-01T12:00:00+01:00"));
  });

  it("accepts a missing offset as UTC", () => {
    expect(parseXmltvDate("20261201120000")).toBe(Date.parse("2026-12-01T12:00:00Z"));
  });

  it("returns null for garbage", () => {
    expect(parseXmltvDate("tomorrow")).toBeNull();
    expect(parseXmltvDate(undefined)).toBeNull();
  });
});

describe("parseXmltv", () => {
  it("reads channels with display names and icons", () => {
    const { channels } = parseXmltv(GUIDE);
    expect(channels).toHaveLength(2);
    expect(channels[0]).toMatchObject({
      id: "bbc.uk",
      displayName: [{ lang: "en", value: "BBC One" }],
      icon: [{ src: "https://cdn.example/bbc.png" }],
    });
    expect(channels[1]?.displayName).toEqual([{ value: "ITV" }]);
  });

  it("reads programmes and decodes entities", () => {
    const { programmes } = parseXmltv(GUIDE);
    expect(programmes).toHaveLength(2);
    expect(programmes[0]).toMatchObject({
      channel: "bbc.uk",
      title: [{ lang: "en", value: "Lunchtime News" }],
      desc: [{ value: "Headlines & weather" }],
      category: [{ lang: "en", value: "News" }],
    });
  });

  it("converts xmltv_ns episode numbers to 1-based season and episode", () => {
    const { programmes } = parseXmltv(GUIDE);
    expect(programmes[0]?.season).toBe(4);
    expect(programmes[0]?.episode).toBe(12);
    expect(programmes[1]?.season).toBeUndefined();
  });

  it("reports malformed programmes as errors instead of throwing", () => {
    const { programmes, errors } = parseXmltv(GUIDE);
    expect(programmes).toHaveLength(2);
    expect(errors.join(" ")).toContain("malformed programme");
  });

  it("flags a guide with nothing in it", () => {
    const { errors } = parseXmltv("<tv></tv>");
    expect(errors.join(" ")).toMatch(/No <channel> or <programme>/);
  });
});

describe("xmltvToEvents", () => {
  it("projects programmes onto DB channels by tvg id", () => {
    const { programmes } = parseXmltv(GUIDE);
    const events = xmltvToEvents(programmes, new Map([["bbc.uk", "chan-1"]]));

    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({
      channelId: "chan-1",
      title: "Lunchtime News",
      description: "Headlines & weather",
      category: "News",
      season: 4,
      episode: 12,
    });
    expect(events[0]?.end).toBeGreaterThan(events[0]?.start ?? 0);
  });

  it("skips channels that are not in the map", () => {
    const { programmes } = parseXmltv(GUIDE);
    expect(xmltvToEvents(programmes, new Map())).toEqual([]);
  });
});
