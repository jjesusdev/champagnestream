// language: TypeScript, file: apps/web/src/app/api/iptv/stream/[id]/route.ts
// GET /api/iptv/stream/[id] - get stream URL for an IPTV channel (with headers)

import { NextRequest, NextResponse } from "next/server";
import { auth } from "@repo/auth";
import { prisma } from "@repo/db/client";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;

  const channel = await prisma.iPTVChannel.findFirst({
    where: { id },
    include: { source: true },
  });
  if (!channel) return NextResponse.json({ error: "Channel not found" }, { status: 404 });

  // Check ownership (global sources are accessible to all)
  if (channel.source.userId && channel.source.userId !== session.user.id) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  return NextResponse.json({
    url: channel.streamUrl,
    headers: {
      ...(channel.referrer ? { Referer: channel.referrer } : {}),
      ...(channel.userAgent ? { "User-Agent": channel.userAgent } : {}),
    },
  });
}