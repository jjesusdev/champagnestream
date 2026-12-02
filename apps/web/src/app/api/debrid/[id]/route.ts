// language: TypeScript, file: apps/web/src/app/api/debrid/[id]/route.ts
// PATCH /api/debrid/[id] - update debrid (enable/disable)
// DELETE /api/debrid/[id] - remove debrid account

import { NextRequest, NextResponse } from "next/server";
import { auth } from "@repo/auth";
import { prisma } from "@repo/db/client";
import { z } from "zod";
import { invalidateResolverCache } from "@/lib/resolver";

const DebridUpdateSchema = z.object({
  isActive: z.boolean().optional(),
});

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const body = DebridUpdateSchema.parse(await request.json());

  const account = await prisma.debridAccount.findFirst({
    where: { id, userId: session.user.id },
  });
  if (!account) return NextResponse.json({ error: "Debrid account not found" }, { status: 404 });

  const updated = await prisma.debridAccount.update({
    where: { id },
    data: body,
    select: { id: true, type: true, username: true, email: true, isActive: true, expiresAt: true },
  });

  invalidateResolverCache(session.user.id);
  return NextResponse.json(updated);
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;

  const account = await prisma.debridAccount.findFirst({
    where: { id, userId: session.user.id },
  });
  if (!account) return NextResponse.json({ error: "Debrid account not found" }, { status: 404 });

  await prisma.debridAccount.delete({ where: { id } });
  invalidateResolverCache(session.user.id);

  return NextResponse.json({ ok: true });
}