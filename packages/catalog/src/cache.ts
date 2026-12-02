// language: TypeScript, file: packages/catalog/src/cache.ts
// Redis-backed cache for TMDB responses (server-only package).
// Uses Upstash Redis (HTTP-based, works on Vercel/Serverless/Node).

import { Redis } from "@upstash/redis";

const redis = process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN
  ? new Redis({
      url: process.env.UPSTASH_REDIS_REST_URL,
      token: process.env.UPSTASH_REDIS_REST_TOKEN,
    })
  : null;

export interface CacheOptions {
  ttlSeconds?: number;
  tags?: string[];
}

const DEFAULT_TTL = 6 * 60 * 60; // 6 hours

export async function getCached<T>(key: string): Promise<T | null> {
  if (!redis) return null;
  try {
    const value = await redis.get<string>(key);
    if (value) return JSON.parse(value) as T;
    return null;
  } catch {
    return null;
  }
}

export async function setCache<T>(key: string, value: T, options: CacheOptions = {}): Promise<void> {
  if (!redis) return;
  try {
    await redis.set(key, JSON.stringify(value), { ex: options.ttlSeconds ?? DEFAULT_TTL });
  } catch {
    // Cache failures are non-blocking
  }
}

export async function deleteCache(key: string): Promise<void> {
  if (!redis) return;
  try {
    await redis.del(key);
  } catch {}
}

export async function deleteCacheByPattern(pattern: string): Promise<void> {
  if (!redis) return;
  try {
    const keys = await redis.keys(pattern);
    if (keys.length > 0) await redis.del(...keys);
  } catch {}
}

export const TMDB_CACHE_KEYS = {
  trending: (mediaType: string, timeWindow: string) => `tmdb:trending:${mediaType}:${timeWindow}`,
  popular: (mediaType: string, page: number) => `tmdb:popular:${mediaType}:${page}`,
  topRated: (mediaType: string, page: number) => `tmdb:top_rated:${mediaType}:${page}`,
  discover: (mediaType: string, params: Record<string, unknown>) => `tmdb:discover:${mediaType}:${JSON.stringify(params)}`,
  details: (mediaType: string, id: number) => `tmdb:details:${mediaType}:${id}`,
  credits: (mediaType: string, id: number) => `tmdb:credits:${mediaType}:${id}`,
  videos: (mediaType: string, id: number) => `tmdb:videos:${mediaType}:${id}`,
  search: (query: string, page: number) => `tmdb:search:${query}:${page}`,
  images: (mediaType: string, id: number) => `tmdb:images:${mediaType}:${id}`,
  genres: (mediaType: string) => `tmdb:genres:${mediaType}`,
  recommendations: (mediaType: string, id: number, page: number) => `tmdb:recommendations:${mediaType}:${id}:${page}`,
  similar: (mediaType: string, id: number, page: number) => `tmdb:similar:${mediaType}:${id}:${page}`,
  watchProviders: (mediaType: string, id: number) => `tmdb:watch_providers:${mediaType}:${id}`,
  personDetails: (personId: number) => `tmdb:person:${personId}`,
};

export async function invalidateMedia(mediaType: string, id: number): Promise<void> {
  await Promise.all([
    deleteCache(TMDB_CACHE_KEYS.details(mediaType, id)),
    deleteCache(TMDB_CACHE_KEYS.credits(mediaType, id)),
    deleteCache(TMDB_CACHE_KEYS.videos(mediaType, id)),
    deleteCache(TMDB_CACHE_KEYS.images(mediaType, id)),
    deleteCache(TMDB_CACHE_KEYS.recommendations(mediaType, id, 1)),
    deleteCache(TMDB_CACHE_KEYS.similar(mediaType, id, 1)),
    deleteCache(TMDB_CACHE_KEYS.watchProviders(mediaType, id)),
  ]);
}