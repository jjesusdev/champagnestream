// language: TypeScript, file: apps/web/src/app/api/parties/route.ts
// GET /api/parties - list user's parties (hosted + joined)
// POST /api/parties - create a new party

import { NextRequest, NextResponse } from "next/server";
import { auth } from "@repo/auth";
import { prisma } from "@repo/db/client";
import { z } from "zod";

const PartyCreateSchema = z.object({
  mediaId: z.string(),
  mediaType: z.enum(["MOVIE", "TV", "ANIME"]),
  episodeId: z.string().optional(),
  isPublic: z.boolean().default(false),
  maxUsers: z.number().int().min(2).max(50).default(10),
  password: z.string().optional(),
});

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const [hosted, joined] = await Promise.all([
    prisma.party.findMany({
      where: { hostId: session.user.id },
      include: { participants: { select: { userId: true } } },
      orderBy: { createdAt: "desc" },
    }),
    prisma.partyParticipant.findMany({
      where: { userId: session.user.id, leftAt: null },
      include: { party: { include: { participants: { select: { userId: true } } } } },
      orderBy: { joinedAt: "desc" },
    }),
  ]);

  const joinedParties = joined.map((p) => p.party).filter((p): p is typeof p => p !== null);

  return NextResponse.json({
    hosted: hosted.map((p) => ({ ...p, role: "host" })),
    joined: joinedParties.map((p) => ({ ...p, role: "guest" })),
  });
}

export async function POST(request: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = PartyCreateSchema.parse(await request.json());

  const party = await prisma.party.create({
    data: {
      hostId: session.user.id,
      mediaId: body.mediaId,
      mediaType: body.mediaType,
      episodeId: body.episodeId,
      isPublic: body.isPublic,
      maxUsers: body.maxUsers,
      password: body.password,
    },
  });

  // Add host as participant
  await prisma.partyParticipant.create({
    data: { partyId: party.id, userId: session.user.id, isSynced: true },
  });

  return NextResponse.json(party, { status: 201 });
}