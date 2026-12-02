// language: TypeScript, file: apps/web/src/app/api/health/route.ts
// GET /api/health - returns { db, redis, resolver } status
// Used by platform healthchecks and uptime monitoring.

import { NextResponse } from "next/server";
import { prisma } from "@repo/db/client";
import { isEmailConfigured } from "@repo/auth";
import { Redis } from "@upstash/redis";
import { logger } from "@/lib/logger";

const redis = process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN
  ? new Redis({
      url: process.env.UPSTASH_REDIS_REST_URL,
      token: process.env.UPSTASH_REDIS_REST_TOKEN,
    })
  : null;

async function checkDb(): Promise<{ status: "ok" | "degraded" | "down"; latencyMs?: number; error?: string }> {
  const start = Date.now();
  try {
    await prisma.$queryRaw`SELECT 1`;
    return { status: "ok", latencyMs: Date.now() - start };
  } catch (e) {
    return { status: "down", error: e instanceof Error ? e.message : "Unknown error" };
  }
}

async function checkRedis(): Promise<{ status: "ok" | "degraded" | "down" | "not_configured"; latencyMs?: number; error?: string }> {
  if (!redis) return { status: "not_configured" };
  const start = Date.now();
  try {
    await redis.ping();
    return { status: "ok", latencyMs: Date.now() - start };
  } catch (e) {
    return { status: "down", error: e instanceof Error ? e.message : "Unknown error" };
  }
}

async function checkResolver(): Promise<{ status: "ok" | "degraded" | "down"; latencyMs?: number; error?: string }> {
  // The resolver is in-process; just check that the module loads
  const start = Date.now();
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { resolveSources } = await import("@repo/sources");
    return { status: "ok", latencyMs: Date.now() - start };
  } catch (e) {
    return { status: "down", error: e instanceof Error ? e.message : "Unknown error" };
  }
}

async function checkEmail(): Promise<{ status: "ok" | "not_configured" }> {
  return isEmailConfigured() ? { status: "ok" } : { status: "not_configured" };
}

export async function GET() {
  const [db, redis, resolver] = await Promise.all([checkDb(), checkRedis(), checkResolver()]);

  const overall = [db.status, redis.status, resolver.status].includes("down") ? "down" :
    [db.status, redis.status, resolver.status].includes("degraded") ? "degraded" : "ok";

  const statusCode = overall === "ok" ? 200 : overall === "degraded" ? 200 : 503;

  return NextResponse.json(
    {
      status: overall,
      timestamp: new Date().toISOString(),
      checks: { db, redis, resolver, email: await checkEmail() },
    },
    { status: statusCode }
  );
}