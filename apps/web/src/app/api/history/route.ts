import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@repo/auth";
import { prisma } from "@repo/db";

const bodySchema = z.object({
  mediaId: z.string().min(1),
  mediaType: z.enum(["MOVIE", "TV", "ANIME"]),
  seasonNumber: z.number().int().nonnegative().optional(),
  episodeNumber: z.number().int().nonnegative().optional(),
  currentTime: z.number().nonnegative().max(86_400),
  duration: z.number().positive().max(86_400),
  completed: z.boolean().optional(),
});

/** Progress is stored twice on purpose: a 0..1 ratio for UI bars, seconds for resume. */
export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid payload", issues: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const { mediaId, mediaType, seasonNumber, episodeNumber, currentTime, duration, completed } = parsed.data;
  const progress = Math.min(1, Math.max(0, currentTime / duration));
  const finished = completed ?? progress >= 0.95;

  const key = { userId: session.user.id, mediaId, mediaType };

  const history = await prisma.watchHistory.upsert({
    where: { userId_mediaId_mediaType: key },
    update: {
      currentTime: Math.round(currentTime),
      duration: Math.round(duration),
      progress,
      completed: finished,
      watchedAt: new Date(),
      ...(seasonNumber !== undefined ? { seasonNumber } : {}),
      ...(episodeNumber !== undefined ? { episodeNumber } : {}),
    },
    create: {
      ...key,
      currentTime: Math.round(currentTime),
      duration: Math.round(duration),
      progress,
      completed: finished,
      seasonNumber,
      episodeNumber,
    },
  });

  return NextResponse.json({ history });
}

export async function GET(request: Request) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const mediaId = searchParams.get("mediaId");
  const mediaType = searchParams.get("mediaType");

  if (!mediaId || !mediaType || !["MOVIE", "TV", "ANIME"].includes(mediaType)) {
    return NextResponse.json({ error: "mediaId and mediaType are required" }, { status: 400 });
  }

  const history = await prisma.watchHistory.findUnique({
    where: {
      userId_mediaId_mediaType: {
        userId: session.user.id,
        mediaId,
        mediaType: mediaType as "MOVIE" | "TV" | "ANIME",
      },
    },
  });

  return NextResponse.json({ history });
}
