// language: TypeScript, file: apps/web/src/app/api/addons/route.ts
// GET /api/addons - list user's Stremio addons
// POST /api/addons - add a new Stremio addon

import { NextRequest, NextResponse } from "next/server";
import { auth } from "@repo/auth";
import { prisma } from "@repo/db/client";
import { z } from "zod";
import { fetchManifest } from "@repo/sources/stremio";
import { invalidateResolverCache } from "@/lib/resolver";

const AddonCreateSchema = z.object({
  manifestUrl: z.string().url(),
  name: z.string().min(1).max(100).optional(),
  priority: z.number().int().default(0),
});

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const addons = await prisma.stremioAddon.findMany({
    where: { userId: session.user.id },
    orderBy: { priority: "desc" },
  });

  return NextResponse.json(addons);
}

export async function POST(request: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = AddonCreateSchema.parse(await request.json());

  // Validate the manifest by fetching it
  let manifest;
  try {
    manifest = await fetchManifest(body.manifestUrl);
  } catch {
    return NextResponse.json({ error: "Invalid or unreachable Stremio manifest" }, { status: 400 });
  }

  // Check if already exists
  const existing = await prisma.stremioAddon.findFirst({
    where: { userId: session.user.id, manifestUrl: body.manifestUrl },
  });
  if (existing) {
    return NextResponse.json({ error: "Addon already added" }, { status: 409 });
  }

  const addon = await prisma.stremioAddon.create({
    data: {
      userId: session.user.id,
      name: body.name ?? manifest.name ?? manifest.id,
      manifestUrl: body.manifestUrl,
      priority: body.priority,
    },
  });

  invalidateResolverCache(session.user.id);
  return NextResponse.json(addon, { status: 201 });
}