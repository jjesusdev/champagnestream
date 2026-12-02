// language: TypeScript, file: apps/web/src/app/api/parties/[id]/leave/route.ts
// POST /api/parties/[id]/leave - leave a party

import { NextRequest, NextResponse } from "next/server";
import { auth } from "@repo/auth";
import { prisma } from "@repo/db/client";

export async function POST(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;

  const party = await prisma.party.findUnique({
    where: { id },
    include: { participants: true },
  });

  if (!party) return NextResponse.json({ error: "Party not found" }, { status: 404 });

  const participant = party.participants.find((p) => p.userId === session.user.id);
  if (!participant) return NextResponse.json({ error: "Not a participant" }, { status: 400 });

  if (party.hostId === session.user.id) {
    // Host leaving: transfer to next participant or delete
    const otherParticipants = party.participants.filter((p) => p.userId !== session.user.id);
    if (otherParticipants.length > 0) {
      const newHost = otherParticipants[0];
      if (newHost) {
        await prisma.party.update({
          where: { id },
          data: { hostId: newHost.userId },
        });
      }
    } else {
      await prisma.party.delete({ where: { id } });
      return NextResponse.json({ ok: true, deleted: true });
    }
  }

  await prisma.partyParticipant.update({
    where: { id: participant.id },
    data: { leftAt: new Date() },
  });

  return NextResponse.json({ ok: true, left: true });
}