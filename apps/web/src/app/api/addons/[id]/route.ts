// language: TypeScript, file: apps/web/src/app/api/addons/[id]/route.ts
// PATCH /api/addons/[id] - update addon (priority, enabled)
// DELETE /api/addons/[id] - remove addon

import { NextRequest, NextResponse } from "next/server";
import { auth } from "@repo/auth";
import { prisma } from "@repo/db/client";
import { z } from "zod";
import { invalidateResolverCache } from "@/lib/resolver";

const AddonUpdateSchema = z.object({
  priority: z.number().int().optional(),
  isEnabled: z.boolean().optional(),
});

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const body = AddonUpdateSchema.parse(await request.json());

  const addon = await prisma.stremioAddon.findFirst({
    where: { id, userId: session.user.id },
  });
  if (!addon) return NextResponse.json({ error: "Addon not found" }, { status: 404 });

  const updated = await prisma.stremioAddon.update({
    where: { id },
    data: body,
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

  const addon = await prisma.stremioAddon.findFirst({
    where: { id, userId: session.user.id },
  });
  if (!addon) return NextResponse.json({ error: "Addon not found" }, { status: 404 });

  await prisma.stremioAddon.delete({ where: { id } });
  invalidateResolverCache(session.user.id);

  return NextResponse.json({ ok: true });
}