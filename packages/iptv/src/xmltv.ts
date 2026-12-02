// language: TypeScript, file: packages/iptv/src/xmltv.ts
// XMLTV parser. Deliberately not a general XML parser: guide files are huge
// (tens of MB), flat, and machine-generated, so a tag scanner is both faster and
// more forgiving than pulling in a DOM.

import type { EPGEvent, ParsedEPG, XMLTVChannel, XMLTVProgramme } from "./types";

function unescapeXml(value: string): string {
  return value
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, code: string) => String.fromCodePoint(Number.parseInt(code, 10)))
    .replace(/&#x([0-9a-f]+);/gi, (_, code: string) => String.fromCodePoint(Number.parseInt(code, 16)))
    .replace(/&amp;/g, "&");
}

/** Value of the first `<tag ...>text</tag>` inside a block, entities decoded. */
function tagText(block: string, tag: string): string | undefined {
  const match = new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)</${tag}>`, "i").exec(block);
  if (!match?.[1]) return undefined;
  return unescapeXml(match[1].replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1").trim());
}

function tagAttribute(block: string, tag: string, attribute: string): string | undefined {
  const match = new RegExp(`<${tag}([^>]*)>`, "i").exec(block);
  if (!match?.[1]) return undefined;
  const attr = new RegExp(`${attribute}\\s*=\\s*"([^"]*)"`, "i").exec(match[1]);
  return attr?.[1] ? unescapeXml(attr[1]) : undefined;
}

/** `20261201120000 +0100` → epoch milliseconds. */
export function parseXmltvDate(value: string | undefined): number | null {
  if (!value) return null;
  const match = /^(\d{4})(\d{2})(\d{2})(\d{2})?(\d{2})?(\d{2})?\s*([+-]\d{4})?/.exec(value.trim());
  if (!match) return null;

  const [, year, month, day, hour = "00", minute = "00", second = "00", offset] = match;
  const zone = offset ? `${offset.slice(0, 3)}:${offset.slice(3)}` : "Z";
  const iso = `${year}-${month}-${day}T${hour}:${minute}:${second}${zone}`;
  const parsed = Date.parse(iso);
  return Number.isFinite(parsed) ? parsed : null;
}

/** `1.5.0/1` (xmltv_ns, zero-based) → season 2, episode 6. */
function parseEpisodeNumber(block: string): { season?: number; episode?: number } {
  const node = /<episode-num([^>]*)>([\s\S]*?)<\/episode-num>/i.exec(block);
  if (!node?.[2]) return {};
  const system = /system\s*=\s*"([^"]*)"/i.exec(node[1] ?? "")?.[1] ?? "xmltv_ns";
  if (system !== "xmltv_ns") return {};

  const [seasonPart, episodePart] = unescapeXml(node[2].trim()).split(".");
  const season = Number.parseInt(seasonPart ?? "", 10);
  const episodeWithPart = (episodePart ?? "").split("/")[0] ?? "";
  const episode = Number.parseInt(episodeWithPart, 10);

  return {
    season: Number.isFinite(season) ? season + 1 : undefined,
    episode: Number.isFinite(episode) ? episode + 1 : undefined,
  };
}

export function parseXmltv(xml: string): ParsedEPG {
  const errors: string[] = [];
  const channels: XMLTVChannel[] = [];
  const programmes: XMLTVProgramme[] = [];

  for (const match of xml.matchAll(/<channel\s+id="([^"]+)"[^>]*>([\s\S]*?)<\/channel>/gi)) {
    const id = match[1];
    const body = match[2] ?? "";
    if (!id) continue;

    const displayNames = [...body.matchAll(/<display-name(?:\s+lang="([^"]*)")?>([\s\S]*?)<\/display-name>/gi)].map(
      (entry) => ({ lang: entry[1], value: unescapeXml((entry[2] ?? "").trim()) })
    );

    channels.push({
      id: unescapeXml(id),
      displayName: displayNames.length > 0 ? displayNames : [{ value: unescapeXml(id) }],
      icon: [...body.matchAll(/<icon\s+src="([^"]+)"/gi)].map((entry) => ({ src: entry[1] ?? "" })),
    });
  }

  for (const match of xml.matchAll(/<programme\s+([^>]*)>([\s\S]*?)<\/programme>/gi)) {
    const attributes = match[1] ?? "";
    const body = match[2] ?? "";
    const channel = /channel\s*=\s*"([^"]+)"/i.exec(attributes)?.[1];
    const start = /start\s*=\s*"([^"]+)"/i.exec(attributes)?.[1];
    const stop = /stop\s*=\s*"([^"]+)"/i.exec(attributes)?.[1];
    const title = tagText(body, "title");

    if (!channel || !start || !stop || !title || parseXmltvDate(start) === null || parseXmltvDate(stop) === null) {
      errors.push(`Skipped malformed programme: ${body.slice(0, 60).replace(/\s+/g, " ")}`);
      continue;
    }

    const categories = [...body.matchAll(/<category(?:\s+lang="([^"]*)")?>([\s\S]*?)<\/category>/gi)].map(
      (entry) => ({ lang: entry[1], value: unescapeXml((entry[2] ?? "").trim()) })
    );

    const numbering = parseEpisodeNumber(body);

    programmes.push({
      channel: unescapeXml(channel),
      start,
      stop,
      title: [{ lang: "en", value: title }],
      desc: tagText(body, "desc") ? [{ value: tagText(body, "desc") as string }] : undefined,
      category: categories.length > 0 ? categories : undefined,
      icon: tagAttribute(body, "icon", "src") ? [{ src: tagAttribute(body, "icon", "src") as string }] : undefined,
      "episode-num": numbering.episode ? [{ system: "xmltv_ns", value: String(numbering.episode) }] : undefined,
      season: numbering.season,
      episode: numbering.episode,
      new: body.includes("<new/>") ? "yes" : undefined,
    });
  }

  if (channels.length === 0 && programmes.length === 0) {
    errors.push("No <channel> or <programme> elements found");
  }

  return { channels, programmes, errors };
}

/**
 * Projects programmes onto channel rows. `channelIdByTvgId` maps the XMLTV
 * `channel` id (which is what `tvg-id` in the M3U points at) to our DB row id.
 */
export function xmltvToEvents(
  programmes: XMLTVProgramme[],
  channelIdByTvgId: Map<string, string>
): EPGEvent[] {
  const events: EPGEvent[] = [];

  for (const programme of programmes) {
    const channelId = channelIdByTvgId.get(programme.channel);
    if (!channelId) continue;

    const start = parseXmltvDate(programme.start);
    const end = parseXmltvDate(programme.stop);
    if (start === null || end === null || end <= start) continue;

    events.push({
      id: `${channelId}:${start}`,
      channelId,
      title: programme.title[0]?.value ?? "Untitled",
      description: programme.desc?.[0]?.value,
      start,
      end,
      category: programme.category?.[0]?.value,
      icon: programme.icon?.[0]?.src,
      season: programme.season,
      episode: programme.episode,
    });
  }

  return events;
}
