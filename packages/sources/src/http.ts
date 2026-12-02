// language: TypeScript, file: packages/sources/src/http.ts
// Shared HTTP plumbing for resolvers: timeouts, status handling, token
// redaction, and the SSRF guard every user-supplied URL passes through.

import { lookup } from "node:dns/promises";

export class HttpError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly url: string
  ) {
    super(message);
    this.name = "HttpError";
  }
}

/**
 * Provider tokens travel in headers and query strings. Anything that reaches a
 * log line goes through this first — an error message is not worth a leaked key.
 */
export function redact(input: string): string {
  return input
    .replace(/([?&](?:token|apikey|api_key|password|auth|username)=)[^&\s"']+/gi, "$1[redacted]")
    .replace(/(Bearer\s+)[A-Za-z0-9._~+/=-]+/gi, "$1[redacted]")
    .replace(/\b[a-f0-9]{32,}\b/gi, "[redacted]");
}

export interface FetchOptions extends RequestInit {
  timeoutMs?: number;
}

export async function fetchWithTimeout(url: string, options: FetchOptions = {}): Promise<Response> {
  const { timeoutMs = 8_000, ...init } = options;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } catch (error) {
    const reason = error instanceof Error && error.name === "AbortError" ? `timed out after ${timeoutMs}ms` : String(error);
    throw new HttpError(`Request failed: ${redact(reason)}`, 0, redact(url));
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchJson<T>(url: string, options: FetchOptions = {}): Promise<T> {
  const response = await fetchWithTimeout(url, {
    ...options,
    headers: { accept: "application/json", ...(options.headers ?? {}) },
  });

  if (!response.ok) {
    throw new HttpError(
      `HTTP ${response.status} from ${redact(url)}`,
      response.status,
      redact(url)
    );
  }

  try {
    return (await response.json()) as T;
  } catch {
    throw new HttpError(`Invalid JSON from ${redact(url)}`, response.status, redact(url));
  }
}

export async function fetchText(url: string, options: FetchOptions = {}): Promise<string> {
  const response = await fetchWithTimeout(url, options);
  if (!response.ok) {
    throw new HttpError(`HTTP ${response.status} from ${redact(url)}`, response.status, redact(url));
  }
  return response.text();
}

const PRIVATE_V4 = [
  /^10\./,
  /^127\./,
  /^169\.254\./,
  /^172\.(1[6-9]|2\d|3[01])\./,
  /^192\.168\./,
  /^0\./,
  /^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\./,
];

function isPrivateAddress(address: string): boolean {
  if (address === "::1" || address === "0:0:0:0:0:0:0:1") return true;
  if (/^f[cd][0-9a-f]{2}:/i.test(address)) return true; // unique local
  if (/^fe80:/i.test(address)) return true; // link-local
  if (/^::ffff:/i.test(address)) {
    return PRIVATE_V4.some((pattern) => pattern.test(address.replace(/^::ffff:/i, "")));
  }
  return PRIVATE_V4.some((pattern) => pattern.test(address));
}

/**
 * Guards every URL a user hands us (playlist URLs, embed URLs, stream proxies).
 * Without this, `/api/iptv/proxy?u=http://169.254.169.254/...` reads cloud
 * metadata on behalf of the server. Resolution happens here, not at request
 * time, so a DNS record pointing at a private range is caught too.
 */
export async function assertPublicHttpUrl(raw: string): Promise<URL> {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error("Invalid URL");
  }

  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }

  const host = url.hostname.toLowerCase();
  if (host === "localhost" || host.endsWith(".localhost") || host.endsWith(".internal")) {
    throw new Error("Refusing to fetch a local address");
  }

  const literal = /^\[?([0-9a-f:.]+)\]?$/i.exec(host)?.[1];
  if (literal && isPrivateAddress(literal)) {
    throw new Error("Refusing to fetch a private address");
  }

  try {
    const resolved = await lookup(host, { all: true });
    if (resolved.length === 0) throw new Error("DNS returned no addresses");
    for (const entry of resolved) {
      if (isPrivateAddress(entry.address)) {
        throw new Error("Refusing to fetch a host that resolves to a private address");
      }
    }
  } catch (error) {
    if (error instanceof Error && error.message.startsWith("Refusing")) throw error;
    // A host that will not resolve cannot be fetched either; let the caller see a
    // network error rather than a security error.
  }

  return url;
}

/** Resolves a possibly-relative URL against a base, returning null when invalid. */
export function absoluteUrl(value: string, base: string): string | null {
  try {
    return new URL(value, base).toString();
  } catch {
    return null;
  }
}
