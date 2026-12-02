// language: TypeScript, file: apps/web/src/app/live-tv/page.tsx
// Live TV page - reads IPTV sources from database, groups by group, shows EPG now/next

import type { Metadata } from "next";
import { auth } from "@repo/auth";
import { prisma } from "@repo/db/client";
import { redirect } from "next/navigation";
import LiveTvClient from "./LiveTvClient";

export const metadata: Metadata = {
  title: "Live TV",
  description: "IPTV channels with EPG guide",
};

async function getLiveTvData(userId: string) {
  const sources = await prisma.iPTVSource.findMany({
    where: { userId, isEnabled: true },
    include: {
      channels: {
        where: { isLive: true },
        orderBy: [{ group: "asc" }, { sortOrder: "asc" }, { name: "asc" }],
        include: {
          epgEvents: {
            where: {
              startTime: { lte: new Date() },
              endTime: { gte: new Date() },
            },
            orderBy: { startTime: "asc" },
            take: 2,
          },
        },
      },
    },
  });

  // Group channels by group
  const groups = new Map<string, any[]>();
  for (const source of sources) {
    for (const channel of source.channels) {
      const group = channel.group || "Ungrouped";
      if (!groups.has(group)) groups.set(group, []);
      groups.get(group)!.push({
        ...channel,
        sourceId: source.id,
        sourceName: source.name,
        now: channel.epgEvents[0] ?? null,
        next: channel.epgEvents[1] ?? null,
      });
    }
  }

  return Array.from(groups.entries())
    .map(([group, channels]) => ({ group, channels }))
    .sort((a, b) => a.group.localeCompare(b.group));
}

export default async function LiveTvPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/auth/signin?callbackUrl=/live-tv");

  const groups = await getLiveTvData(session.user.id);

  return (
    <LiveTvClient initialGroups={groups} userId={session.user.id} />
  );
}