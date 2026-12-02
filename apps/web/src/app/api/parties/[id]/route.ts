// language: TypeScript, file: apps/web/src/app/api/parties/[id]/route.ts
// GET /api/parties/[id] - get party details
// PATCH /api/parties/[id] - update party (host only)
// DELETE /api/parties/[id] - delete party (host only)

import { NextRequest, NextResponse } from "next/server";
import { auth } from "@repo/auth";
import { prisma } from "@repo/db/client";
import { z } from "zod";

const PartyUpdateSchema = z.object({
  isPublic: z.boolean().optional(),
  maxUsers: z.number().int().min(2).max(50).optional(),
  password: z.string().nullable().optional(),
  currentTime: z.number().int().optional(),
  isPlaying: z.boolean().optional(),
});

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;

  const party = await prisma.party.findUnique({
    where: { id },
    include: {
      participants: true,
    },
  });

  if (!party) return NextResponse.json({ error: "Party not found" }, { status: 404 });

  // Check access: host, participant, or public
  const isHost = party.hostId === session.user.id;
  const isParticipant = party.participants.some((p: { userId: string }) => p.userId === session.user.id);
  if (!isHost && !isParticipant && !party.isPublic) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  return NextResponse.json({ ...party, userRole: isHost ? "host" : "guest" });
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const body = PartyUpdateSchema.parse(await request.json());

  const party = await prisma.party.findUnique({ where: { id } });
  if (!party) return NextResponse.json({ error: "Party not found" }, { status: 404 });

  if (party.hostId !== session.user.id) {
    return NextResponse.json({ error: "Only host can update party" }, { status: 403 });
  }

  const updated = await prisma.party.update({
    where: { id },
    data: body,
  });

  return NextResponse.json(updated);
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;

  const party = await prisma.party.findUnique({ where: { id } });
  if (!party) return NextResponse.json({ error: "Party not found" }, { status: 404 });

  if (party.hostId !== session.user.id) {
    return NextResponse.json({ error: "Only host can delete party" }, { status: 403 });
  }

  await prisma.party.delete({ where: { id } });

  return NextResponse.json({ ok: true });
}