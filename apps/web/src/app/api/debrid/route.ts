// language: TypeScript, file: apps/web/src/app/api/debrid/route.ts
// GET /api/debrid - list user's debrid accounts
// POST /api/debrid - add a new debrid account (token only, OAuth handled client-side)

import { NextRequest, NextResponse } from "next/server";
import { auth } from "@repo/auth";
import { prisma } from "@repo/db/client";
import { z } from "zod";
import { encrypt } from "@/lib/token-crypto";
import { createDebridClient, type DebridKind } from "@repo/sources/debrid";
import { invalidateResolverCache } from "@/lib/resolver";

const DebridCreateSchema = z.object({
  type: z.enum(["REAL_DEBRID", "ALLDEBRID", "PREMIUMIZE"]),
  token: z.string().min(10),
});

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const accounts = await prisma.debridAccount.findMany({
    where: { userId: session.user.id },
    select: { id: true, type: true, username: true, email: true, isActive: true, expiresAt: true, createdAt: true },
  });

  return NextResponse.json(accounts);
}

export async function POST(request: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = DebridCreateSchema.parse(await request.json());

  // Validate token by calling the provider's account endpoint
  let client;
  try {
    client = createDebridClient({ type: body.type as DebridKind, token: body.token });
    const account = await client.account();
    if (!account.premium) {
      return NextResponse.json({ error: "Debrid account is not premium" }, { status: 400 });
    }
  } catch {
    return NextResponse.json({ error: "Invalid token or provider error" }, { status: 400 });
  }

  // Upsert (one per user per type)
  const encryptedToken = encrypt(body.token);
  const accountInfo = await client.account();
  const account = await prisma.debridAccount.upsert({
    where: { userId_type: { userId: session.user.id, type: body.type } },
    update: {
      token: encryptedToken,
      username: accountInfo.username ?? undefined,
      email: accountInfo.email ?? undefined,
      expiresAt: accountInfo.expiresAt ? new Date(accountInfo.expiresAt) : undefined,
      isActive: true,
    },
    create: {
      userId: session.user.id,
      type: body.type,
      token: encryptedToken,
      isActive: true,
    },
  });

  invalidateResolverCache(session.user.id);

  return NextResponse.json(
    { id: account.id, type: account.type, username: account.username, email: account.email, isActive: account.isActive },
    { status: 201 }
  );
}