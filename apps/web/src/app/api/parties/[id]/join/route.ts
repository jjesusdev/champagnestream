// language: TypeScript, file: apps/web/src/app/api/parties/[id]/join/route.ts
// POST /api/parties/[id]/join - join a party

import { NextRequest, NextResponse } from "next/server";
import { auth } from "@repo/auth";
import { prisma } from "@repo/db/client";
import { z } from "zod";

const JoinSchema = z.object({
  password: z.string().optional(),
});

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const body = JoinSchema.parse(await request.json());

  const party = await prisma.party.findUnique({
    where: { id },
    include: { participants: true },
  });

  if (!party) return NextResponse.json({ error: "Party not found" }, { status: 404 });

  if (party.password && party.password !== body.password) {
    return NextResponse.json({ error: "Invalid password" }, { status: 401 });
  }

  if (party.participants.length >= party.maxUsers) {
    return NextResponse.json({ error: "Party is full" }, { status: 409 });
  }

  // Check if already participant
  const existing = party.participants.find((p) => p.userId === session.user.id);
  if (existing) {
    if (existing.leftAt) {
      await prisma.partyParticipant.update({
        where: { id: existing.id },
        data: { leftAt: null, isSynced: true },
      });
    }
    return NextResponse.json({ partyId: party.id, rejoined: true });
  }

  await prisma.partyParticipant.create({
    data: { partyId: party.id, userId: session.user.id, isSynced: true },
  });

  return NextResponse.json({ partyId: party.id, joined: true });
}