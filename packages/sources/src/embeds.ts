// language: TypeScript, file: packages/sources/src/embeds.ts
// Embed host extractors. These sites publish a player page whose only job is to
// hide a direct media URL; the extraction is: fetch the page with the headers the
// host expects, unpack the config, pull the URL out.
//
// There is no headless browser here on purpose — every extractor below reads
// static HTML. A host that only builds its URL after running JS is reported as
// unresolved instead of silently returning nothing.

import { absoluteUrl, fetchText, HttpError, redact } from "./http";
import { extractHeaders, extractPlayableUrls, unpack } from "./packer";

export const EMBED_PROVIDERS = [
  "streamtape",
  "vidhide",
  "filemoon",
  "embed.su",
  "voe",
  "doodstream",
  "streamwish",
  "vidoza",
  "unknown",
] as const;

export type EmbedProvider = (typeof EMBED_PROVIDERS)[number];

const HOST_MAP: Array<{ provider: EmbedProvider; pattern: RegExp }> = [
  { provider: "streamtape", pattern: /(^|\.)(streamtape|strtape|tapead|stape)\./i },
  { provider: "vidhide", pattern: /(^|\.)(vidhide|vidhidepro|vidhidevip|vhide|callistanise)\./i },
  { provider: "filemoon", pattern: /(^|\.)(filemoon|moonplayer|bysekoze|bysedik)\./i },
  { provider: "embed.su", pattern: /(^|\.)(embed\.su|embedsu|embed\.sx)\.?/i },
  { provider: "voe", pattern: /(^|\.)(voe\.sx|voe\.to|voe)\./i },
  { provider: "doodstream", pattern: /(^|\.)(dood|doodstream|dood\.la|dood\.ws|ds2play)\./i },
  { provider: "streamwish", pattern: /(^|\.)(streamwish|wishembed|swish|awish)\./i },
  { provider: "vidoza", pattern: /(^|\.)(vidoza|vidoza\.net)\./i },
];

export function detectEmbedProvider(url: string): EmbedProvider {
  let hostname: string;
  try {
    hostname = new URL(url).hostname;
  } catch {
    return "unknown";
  }
  return HOST_MAP.find((entry) => entry.pattern.test(hostname))?.provider ?? "unknown";
}

const BROWSER_HEADERS: Record<string, string> = {
  "user-agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36",
  accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
  "accept-language": "en-US,en;q=0.9",
};

export interface ResolvedEmbed {
  provider: EmbedProvider;
  url: string;
  headers: Record<string, string>;
}

/** Streamtape hides the URL in a `get_video` bootleg inside a script chain. */
function extractStreamtape(page: string, baseUrl: string): string | null {
  const match = /['"](?:https?:)?\/\/([^'"]*get_video\?[^'"]+)['"]/i.exec(page);
  if (!match?.[1]) return null;
  const absolute = absoluteUrl(`https://${match[1]}`, baseUrl);
  return absolute ?? null;
}

// Doodstream is deliberately absent: it mints its URL through a `/pass_md5`
// token exchange, and a signature-free guess ships a broken source. The generic
// path runs first, and the branch below reports the specific reason when it
// finds nothing.
const PROVIDER_EXTRACTORS: Partial<Record<EmbedProvider, (page: string, baseUrl: string) => string | null>> = {
  streamtape: extractStreamtape,
};

/**
 * Resolves one embed URL to a direct media URL.
 *
 * Throws with an explicit reason. The caller collects reasons and shows them in
 * the source error surface — "this host needs a JavaScript runtime" is actionable,
 * an empty array is not.
 */
export async function resolveEmbed(
  embedUrl: string,
  options: { timeoutMs?: number } = {}
): Promise<ResolvedEmbed> {
  const provider = detectEmbedProvider(embedUrl);
  const origin = new URL(embedUrl).origin;

  const html = await fetchText(embedUrl, {
    timeoutMs: options.timeoutMs ?? 8_000,
    headers: { ...BROWSER_HEADERS, referer: `${origin}/` },
  });

  const headers = { ...BROWSER_HEADERS, referer: embedUrl, ...extractHeaders(unpack(html) ?? html) };

  const providerMatch = PROVIDER_EXTRACTORS[provider]?.(html, embedUrl);
  if (providerMatch) {
    return { provider, url: providerMatch, headers };
  }

  const candidates = extractPlayableUrls(html, embedUrl);
  if (candidates.length > 0) {
    return { provider, url: candidates[0] as string, headers };
  }

  if (provider === "doodstream") {
    throw new HttpError(
      "Doodstream needs a token exchange (/pass_md5); not implemented",
      501,
      redact(embedUrl)
    );
  }

  throw new HttpError(
    provider === "unknown"
      ? "Unrecognised embed host and no media URL in the page"
      : `${provider} page carried no direct media URL (likely needs a JS runtime)`,
    422,
    redact(embedUrl)
  );
}

/** Extracts embed iframe URLs from a page, so an aggregator page can be followed. */
export function extractEmbedUrls(html: string, baseUrl: string): string[] {
  const urls: string[] = [];
  const seen = new Set<string>();

  for (const match of html.matchAll(/<iframe[^>]+src=["']([^"']+)["']/gi)) {
    const raw = match[1];
    if (!raw) continue;
    const resolved = absoluteUrl(raw, baseUrl);
    if (!resolved || seen.has(resolved)) continue;
    seen.add(resolved);
    urls.push(resolved);
  }

  return urls.filter((url) => detectEmbedProvider(url) !== "unknown");
}
