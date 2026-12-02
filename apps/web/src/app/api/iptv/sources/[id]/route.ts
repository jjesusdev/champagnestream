// language: TypeScript, file: apps/web/src/app/api/iptv/sources/[id]/route.ts
// PATCH /api/iptv/sources/[id] - update source
// DELETE /api/iptv/sources/[id] - remove source

import { NextRequest, NextResponse } from "next/server";
import { auth } from "@repo/auth";
import { prisma } from "@repo/db/client";
import { z } from "zod";
import { encrypt } from "@/lib/token-crypto";

const IPTVSourceUpdateSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  isEnabled: z.boolean().optional(),
  epgUrl: z.string().url().optional().nullable(),
  username: z.string().optional().nullable(),
  password: z.string().optional().nullable(), // if provided, re-encrypt
});

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const body = IPTVSourceUpdateSchema.parse(await request.json());

  const source = await prisma.iPTVSource.findFirst({
    where: { id, userId: session.user.id },
  });
  if (!source) return NextResponse.json({ error: "IPTV source not found" }, { status: 404 });

  const data: any = { ...body };
  if (body.password) data.password = encrypt(body.password);

  const updated = await prisma.iPTVSource.update({
    where: { id },
    data,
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

  const source = await prisma.iPTVSource.findFirst({
    where: { id, userId: session.user.id },
  });
  if (!source) return NextResponse.json({ error: "IPTV source not found" }, { status: 404 });

  await prisma.iPTVSource.delete({ where: { id } });

  return NextResponse.json({ ok: true });
}