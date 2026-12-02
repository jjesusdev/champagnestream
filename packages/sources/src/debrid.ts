// language: TypeScript, file: packages/sources/src/debrid.ts
// Debrid providers: Real-Debrid, AllDebrid, Premiumize.
//
// Tokens never leave the server and never enter a log line. Every error path here
// goes through `redact()` from http.ts.

import { fetchJson, HttpError, redact } from "./http";

export type DebridKind = "REAL_DEBRID" | "ALLDEBRID" | "PREMIUMIZE";

export interface DebridCredentials {
  type: DebridKind;
  token: string;
}

export interface DebridAccountInfo {
  type: DebridKind;
  username?: string;
  email?: string;
  /** Epoch milliseconds. */
  expiresAt?: number;
  premium: boolean;
}

export interface DebridClient {
  type: DebridKind;
  account: () => Promise<DebridAccountInfo>;
  /** Converts a hoster link into a direct download the browser can play. */
  unrestrict: (link: string) => Promise<string>;
  /** True when the provider already has the torrent, so it plays immediately. */
  isCached: (infoHash: string) => Promise<boolean>;
  /**
   * Adds a magnet and returns a direct link. Polls while the provider downloads;
   * `pollMs` bounds the wait so a request never hangs on a cold torrent.
   */
  resolveMagnet: (magnet: string, options?: { fileIdx?: number; pollMs?: number }) => Promise<string>;
}

const AGENT = "watched-clone";

function bearer(token: string): Record<string, string> {
  return { authorization: `Bearer ${token}` };
}

/* -------------------------------------------------------------------------- */
/* Real-Debrid                                                                 */
/* -------------------------------------------------------------------------- */

const RD_API = "https://api.real-debrid.com/rest/1.0";

interface RdTorrent {
  id: string;
  status: string;
  filename?: string;
  links: string[];
  files?: Array<{ id: number; path: string; bytes: number; selected: number }>;
}

function buildRealDebrid(token: string): DebridClient {
  const auth = bearer(token);

  const unrestrict = async (link: string): Promise<string> => {
    const body = new URLSearchParams({ link });
    const result = await fetchJson<{ download: string }>(`${RD_API}/unrestrict/link`, {
      method: "POST",
      headers: { ...auth, "content-type": "application/x-www-form-urlencoded" },
      body,
    });
    if (!result.download) throw new HttpError("Real-Debrid returned no download link", 200, RD_API);
    return result.download;
  };

  return {
    type: "REAL_DEBRID",
    account: async () => {
      const user = await fetchJson<{
        username?: string;
        email?: string;
        expiration?: string;
        premium?: number;
        type?: string;
      }>(`${RD_API}/user`, { headers: auth });

      return {
        type: "REAL_DEBRID",
        username: user.username,
        email: user.email,
        expiresAt: user.expiration ? Date.parse(user.expiration) : undefined,
        premium: user.type === "premium" || user.premium === 1,
      };
    },
    unrestrict,
    isCached: async (infoHash: string) => {
      const result = await fetchJson<Record<string, unknown>>(
        `${RD_API}/torrents/instantAvailability/${infoHash.toLowerCase()}`,
        { headers: auth }
      );
      const entry = result[infoHash.toLowerCase()];
      if (!entry || typeof entry !== "object") return false;
      const rd = (entry as { rd?: unknown }).rd;
      if (!rd) return false;
      return Array.isArray(rd) ? rd.length > 0 : Object.keys(rd as object).length > 0;
    },
    resolveMagnet: async (magnet, options = {}) => {
      const added = await fetchJson<{ id: string }>(`${RD_API}/torrents/addMagnet`, {
        method: "POST",
        headers: { ...auth, "content-type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({ magnet }),
      });

      // Selecting the largest video file is the pragmatic default: fileIdx from
      // an addon is an index into *its* file list, not Real-Debrid's.
      const info = await fetchJson<RdTorrent>(`${RD_API}/torrents/info/${added.id}`, { headers: auth });
      const files = info.files ?? [];
      const chosen =
        (options.fileIdx !== undefined ? files[options.fileIdx] : undefined) ??
        files
          .filter((file) => /\.(mkv|mp4|avi|webm|m4v)$/i.test(file.path))
          .sort((a, b) => b.bytes - a.bytes)[0] ??
        files[0];

      await fetchJson(`${RD_API}/torrents/selectFiles/${added.id}`, {
        method: "POST",
        headers: { ...auth, "content-type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({ files: chosen ? String(chosen.id) : "all" }),
      });

      const deadline = Date.now() + (options.pollMs ?? 20_000);
      while (Date.now() < deadline) {
        const state = await fetchJson<RdTorrent>(`${RD_API}/torrents/info/${added.id}`, { headers: auth });
        if (state.status === "downloaded" && state.links.length > 0) {
          return unrestrict(state.links[0] as string);
        }
        if (["magnet_error", "error", "virus", "dead"].includes(state.status)) {
          throw new HttpError(`Real-Debrid torrent failed: ${state.status}`, 200, RD_API);
        }
        await new Promise((resolve) => setTimeout(resolve, 2_000));
      }

      throw new HttpError("Real-Debrid did not finish downloading in time", 504, RD_API);
    },
  };
}

/* -------------------------------------------------------------------------- */
/* AllDebrid                                                                   */
/* -------------------------------------------------------------------------- */

const AD_API = "https://api.alldebrid.com/v4";

interface AdEnvelope<T> {
  status: "success" | "error";
  data: T;
  error?: { code?: string; message?: string };
}

function adUnwrap<T>(payload: AdEnvelope<T>, context: string): T {
  if (payload.status !== "success") {
    throw new HttpError(
      `AllDebrid: ${redact(payload.error?.message ?? context)}`,
      200,
      AD_API
    );
  }
  return payload.data;
}

function buildAllDebrid(token: string): DebridClient {
  const query = `agent=${AGENT}&apikey=${encodeURIComponent(token)}`;

  return {
    type: "ALLDEBRID",
    account: async () => {
      const payload = await fetchJson<AdEnvelope<{ user: { username?: string; email?: string; isPremium?: boolean; premiumUntil?: number } }>>(
        `${AD_API}/user?${query}`
      );
      const user = adUnwrap(payload, "user lookup failed").user;
      return {
        type: "ALLDEBRID",
        username: user.username,
        email: user.email,
        expiresAt: user.premiumUntil ? user.premiumUntil * 1000 : undefined,
        premium: Boolean(user.isPremium),
      };
    },
    unrestrict: async (link) => {
      const payload = await fetchJson<AdEnvelope<{ link: string }>>(`${AD_API}/link/unlock?${query}`, {
        method: "POST",
        headers: { "content-type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({ link }),
      });
      return adUnwrap(payload, "unlock failed").link;
    },
    isCached: async (infoHash) => {
      const payload = await fetchJson<AdEnvelope<{ magnets: Array<{ instant?: boolean }> }>>(
        `${AD_API}/magnet/instant?${query}`,
        {
          method: "POST",
          headers: { "content-type": "application/x-www-form-urlencoded" },
          body: new URLSearchParams({ "magnets[]": infoHash }),
        }
      );
      return Boolean(adUnwrap(payload, "cache check failed").magnets?.[0]?.instant);
    },
    resolveMagnet: async (magnet, options = {}) => {
      const upload = await fetchJson<AdEnvelope<{ magnets: Array<{ id: number }> }>>(
        `${AD_API}/magnet/upload?${query}`,
        {
          method: "POST",
          headers: { "content-type": "application/x-www-form-urlencoded" },
          body: new URLSearchParams({ "magnets[]": magnet }),
        }
      );
      const id = adUnwrap(upload, "magnet upload failed").magnets?.[0]?.id;
      if (!id) throw new HttpError("AllDebrid did not return a magnet id", 200, AD_API);

      const deadline = Date.now() + (options.pollMs ?? 20_000);
      while (Date.now() < deadline) {
        const status = await fetchJson<
          AdEnvelope<{ magnets: Array<{ status: string; statusCode: number; links: Array<{ link: string }> }> }>
        >(`${AD_API}/magnet/status?${query}&id=${id}`);

        const magnetState = adUnwrap(status, "magnet status failed").magnets?.[0];
        if (magnetState?.statusCode === 4 && magnetState.links.length > 0) {
          return magnetState.links[0]?.link ?? Promise.reject(new Error("No link"));
        }
        if (magnetState && magnetState.statusCode >= 7) {
          throw new HttpError(`AllDebrid magnet failed: ${magnetState.status}`, 200, AD_API);
        }
        await new Promise((resolve) => setTimeout(resolve, 2_000));
      }
      throw new HttpError("AllDebrid did not finish downloading in time", 504, AD_API);
    },
  };
}

/* -------------------------------------------------------------------------- */
/* Premiumize                                                                  */
/* -------------------------------------------------------------------------- */

const PM_API = "https://www.premiumize.me/api";

function buildPremiumize(token: string): DebridClient {
  const query = `apikey=${encodeURIComponent(token)}`;

  return {
    type: "PREMIUMIZE",
    account: async () => {
      const payload = await fetchJson<{ status: string; customer_id?: string; premium_until?: number }>(
        `${PM_API}/account?${query}`
      );
      if (payload.status !== "success") {
        throw new HttpError("Premiumize rejected the API key", 401, PM_API);
      }
      return {
        type: "PREMIUMIZE",
        username: payload.customer_id,
        expiresAt: payload.premium_until ? payload.premium_until * 1000 : undefined,
        premium: Boolean(payload.premium_until && payload.premium_until * 1000 > Date.now()),
      };
    },
    unrestrict: async (link) => {
      const payload = await fetchJson<{ status: string; content?: Array<{ link: string }> }>(
        `${PM_API}/transfer/directdl?${query}`,
        {
          method: "POST",
          headers: { "content-type": "application/x-www-form-urlencoded" },
          body: new URLSearchParams({ src: link }),
        }
      );
      const direct = payload.content?.[0]?.link;
      if (!direct) throw new HttpError("Premiumize returned no direct link", 200, PM_API);
      return direct;
    },
    isCached: async (infoHash) => {
      const payload = await fetchJson<{ status: string; response: boolean[] }>(`${PM_API}/cache/check?${query}`, {
        method: "POST",
        headers: { "content-type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({ "items[]": infoHash }),
      });
      return Boolean(payload.response?.[0]);
    },
    resolveMagnet: async (magnet, options = {}) => {
      const created = await fetchJson<{ status: string; id?: string }>(`${PM_API}/transfer/create?${query}`, {
        method: "POST",
        headers: { "content-type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({ src: magnet }),
      });
      const id = created.id;
      if (!id) throw new HttpError("Premiumize did not return a transfer id", 200, PM_API);

      const deadline = Date.now() + (options.pollMs ?? 20_000);
      while (Date.now() < deadline) {
        const list = await fetchJson<{
          status: string;
          transfers: Array<{ id: string; status: string; file_id?: string }>;
        }>(`${PM_API}/transfer/list?${query}`);
        const transfer = list.transfers.find((entry) => entry.id === id);
        if (transfer?.status === "finished" && transfer.file_id) {
          const details = await fetchJson<{ status: string; content?: Array<{ link: string }> }>(
            `${PM_API}/item/details?${query}&id=${transfer.file_id}`
          );
          const link = details.content?.[0]?.link;
          if (link) return link;
        }
        if (transfer?.status === "error" || transfer?.status === "deleted") {
          throw new HttpError(`Premiumize transfer failed: ${transfer.status}`, 200, PM_API);
        }
        await new Promise((resolve) => setTimeout(resolve, 2_000));
      }
      throw new HttpError("Premiumize did not finish downloading in time", 504, PM_API);
    },
  };
}

export function createDebridClient(credentials: DebridCredentials): DebridClient {
  switch (credentials.type) {
    case "REAL_DEBRID":
      return buildRealDebrid(credentials.token);
    case "ALLDEBRID":
      return buildAllDebrid(credentials.token);
    case "PREMIUMIZE":
      return buildPremiumize(credentials.token);
    default: {
      const exhaustive: never = credentials.type;
      throw new Error(`Unsupported debrid provider: ${String(exhaustive)}`);
    }
  }
}

export function magnetLink(infoHash: string, name?: string): string {
  const trackers = [
    "udp://tracker.opentrackr.org:1337/announce",
    "udp://open.demonii.com:1337/announce",
    "udp://tracker.torrent.eu.org:451/announce",
  ]
    .map((tracker) => `&tr=${encodeURIComponent(tracker)}`)
    .join("");
  const label = name ? `&dn=${encodeURIComponent(name)}` : "";
  return `magnet:?xt=urn:btih:${infoHash}${label}${trackers}`;
}

export { HttpError };
