// language: TypeScript, file: apps/web/src/lib/cache.ts
// Redis-backed cache for TMDB and other external API responses.
// Uses Upstash Redis (HTTP-based, works on Vercel/Serverless).

import { Redis } from "@upstash/redis";
import { logger } from "./logger";

const redis = process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN
  ? new Redis({
      url: process.env.UPSTASH_REDIS_REST_URL,
      token: process.env.UPSTASH_REDIS_REST_TOKEN,
    })
  : null;

export interface CacheOptions {
  ttlSeconds?: number; // default 6h
  tags?: string[]; // for future invalidation
}

const DEFAULT_TTL = 6 * 60 * 60; // 6 hours

export async function getCached<T>(key: string): Promise<T | null> {
  if (!redis) return null;
  try {
    const value = await redis.get<string>(key);
    if (value) return JSON.parse(value) as T;
    return null;
  } catch (e) {
    logger.warn({ err: e, key }, "Cache get failed");
    return null;
  }
}

export async function setCache<T>(key: string, value: T, options: CacheOptions = {}): Promise<void> {
  if (!redis) return;
  try {
    await redis.set(key, JSON.stringify(value), { ex: options.ttlSeconds ?? DEFAULT_TTL });
  } catch (e) {
    logger.warn({ err: e, key }, "Cache set failed");
  }
}

export async function deleteCache(key: string): Promise<void> {
  if (!redis) return;
  try {
    await redis.del(key);
  } catch (e) {
    logger.warn({ err: e, key }, "Cache delete failed");
  }
}

export async function deleteCacheByPattern(pattern: string): Promise<void> {
  if (!redis) return;
  try {
    const keys = await redis.keys(pattern);
    if (keys.length > 0) await redis.del(...keys);
  } catch (e) {
    logger.warn({ err: e, pattern }, "Cache pattern delete failed");
  }
}

// TMDB-specific cache keys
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
};

// Invalidation helpers
export async function invalidateMedia(mediaType: string, id: number): Promise<void> {
  await Promise.all([
    deleteCache(TMDB_CACHE_KEYS.details(mediaType, id)),
    deleteCache(TMDB_CACHE_KEYS.credits(mediaType, id)),
    deleteCache(TMDB_CACHE_KEYS.videos(mediaType, id)),
    deleteCache(TMDB_CACHE_KEYS.images(mediaType, id)),
  ]);
}