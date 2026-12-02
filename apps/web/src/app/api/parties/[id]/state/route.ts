// language: TypeScript, file: apps/web/src/app/api/parties/[id]/state/route.ts
// PATCH /api/parties/[id]/state - update party state (host only, fallback for non-WebSocket clients)

import { NextRequest, NextResponse } from "next/server";
import { auth } from "@repo/auth";
import { prisma } from "@repo/db/client";
import { z } from "zod";

const StateUpdateSchema = z.object({
  currentTime: z.number().int().optional(),
  isPlaying: z.boolean().optional(),
});

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const body = StateUpdateSchema.parse(await request.json());

  const party = await prisma.party.findUnique({ where: { id } });
  if (!party) return NextResponse.json({ error: "Party not found" }, { status: 404 });

  if (party.hostId !== session.user.id) {
    return NextResponse.json({ error: "Only host can update state" }, { status: 403 });
  }

  const updated = await prisma.party.update({
    where: { id },
    data: body,
  });

  return NextResponse.json(updated);
}