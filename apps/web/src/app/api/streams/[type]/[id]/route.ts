// language: TypeScript, file: apps/web/src/app/api/streams/[type]/[id]/route.ts
// GET /api/streams/[type]/[id]?season=1&episode=2&imdbId=tt123&tmdbId=123
// Returns { sources: StreamSource[], failures: ResolveFailure[] }
// 503 when user has no addons and no debrid configured.

import { NextRequest, NextResponse } from "next/server";
import { auth } from "@repo/auth";
import { prisma } from "@repo/db/client";
import { resolveForUser } from "@/lib/resolver";
import { z } from "zod";

const ParamsSchema = z.object({
  type: z.enum(["movie", "series", "anime"]),
  id: z.string(),
});

const QuerySchema = z.object({
  season: z.coerce.number().int().positive().optional(),
  episode: z.coerce.number().int().positive().optional(),
  allowUncached: z.coerce.boolean().optional(),
  imdbId: z.string().optional(),
  tmdbId: z.coerce.number().int().positive().optional(),
  title: z.string().optional(),
});

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ type: string; id: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(request.url);
  const query = QuerySchema.parse(Object.fromEntries(searchParams));
  const { type, id } = ParamsSchema.parse(await params);

  const input = {
    imdbId: query.imdbId,
    tmdbId: query.tmdbId ? String(query.tmdbId) : undefined,
    mediaType: (type === "anime" ? "anime" : type === "movie" ? "movie" : "tv") as "movie" | "tv" | "anime",
    season: query.season,
    episode: query.episode,
    title: query.title,
  };

  const result = await resolveForUser(input, session.user.id, {
    allowUncached: query.allowUncached ?? false,
    timeoutMs: 15_000,
  });

  // Check if we have any sources and no config
  const hasAddons = await prisma.stremioAddon.count({ where: { userId: session.user.id, isEnabled: true } });
  const hasDebrid = await prisma.debridAccount.count({ where: { userId: session.user.id, isActive: true } });

  if (result.sources.length === 0 && hasAddons === 0 && hasDebrid === 0) {
    return NextResponse.json(
      { sources: [], failures: [{ provider: "config", message: "No Stremio addons or debrid accounts configured" }] },
      { status: 503 }
    );
  }

  return NextResponse.json(result);
}