// language: TypeScript, file: apps/web/src/lib/resolver.ts
// Server-side resolver wiring: reads user's addons + debrid accounts,
// calls @repo/sources resolveSources(), caches for 5 minutes.

import { prisma } from "@repo/db/client";
import { decrypt } from "./token-crypto";
import { resolveSources, type ResolveInput, type ResolveConfig, type AddonSource } from "@repo/sources";
import { createDebridClient, type DebridClient } from "@repo/sources/debrid";

const ADDON_CACHE_TTL = 5 * 60 * 1000; // 5 minutes
const addonCache = new Map<string, { data: { addons: AddonSource[]; debrid: DebridClient | null }; expires: number }>();

export async function getResolverConfig(userId: string): Promise<ResolveConfig> {
  const cacheKey = `resolver:${userId}`;
  const cached = addonCache.get(cacheKey);
  if (cached && cached.expires > Date.now()) return { addons: cached.data.addons, debrid: cached.data.debrid };

  // Fetch Stremio addons
  const addons = await prisma.stremioAddon.findMany({
    where: { userId, isEnabled: true },
    orderBy: { priority: "desc" },
  });

  const addonSources: AddonSource[] = addons.map((a) => ({
    manifestUrl: a.manifestUrl,
    name: a.name,
    priority: a.priority,
  }));

  // Fetch debrid account (first active one)
  const debridAccount = await prisma.debridAccount.findFirst({
    where: { userId, isActive: true },
  });

  let debrid: DebridClient | null = null;
  if (debridAccount) {
    try {
      const token = decrypt(debridAccount.token);
      debrid = createDebridClient({ type: debridAccount.type as any, token });
    } catch {
      // Token decryption failed; treat as no debrid
    }
  }

  const data = { addons: addonSources, debrid };
  addonCache.set(cacheKey, { data, expires: Date.now() + ADDON_CACHE_TTL });
  return data;
}

export async function resolveForUser(
  input: ResolveInput,
  userId: string,
  options: { allowUncached?: boolean; timeoutMs?: number } = {}
): Promise<{ sources: Awaited<ReturnType<typeof resolveSources>>["sources"]; failures: Awaited<ReturnType<typeof resolveSources>>["failures"] }> {
  const config = await getResolverConfig(userId);
  return resolveSources(input, { ...config, ...options });
}

export function invalidateResolverCache(userId: string): void {
  addonCache.delete(`resolver:${userId}`);
}