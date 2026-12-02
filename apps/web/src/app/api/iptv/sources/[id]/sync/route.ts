// language: TypeScript, file: apps/web/src/app/api/iptv/sources/[id]/sync/route.ts
// POST /api/iptv/sources/[id]/sync - manually trigger sync for an IPTV source

import { NextRequest, NextResponse } from "next/server";
import { auth } from "@repo/auth";
import { prisma } from "@repo/db/client";
import { parseM3U, parseM3UEpgUrls } from "@repo/iptv/m3u";
import { xtreamApiUrl, parseXtreamStreams, parseXtreamCategories, mapXtreamChannels, xtreamEpgToEvents, parseXtreamEpg } from "@repo/iptv/xtream";
import { parseXmltv, xmltvToEvents } from "@repo/iptv/xmltv";

async function syncM3U(source: { id: string; url: string; epgUrl?: string | null }, tx: any) {
  const res = await fetch(source.url);
  if (!res.ok) throw new Error(`Failed to fetch M3U: ${res.status}`);
  const text = await res.text();

  const { channels, groups, errors } = parseM3U(text);
  const epgUrls = source.epgUrl ? [source.epgUrl] : parseM3UEpgUrls(text);

  let epgEvents: any[] = [];
  for (const epgUrl of epgUrls) {
    try {
      const epgRes = await fetch(epgUrl);
      if (epgRes.ok) {
        const epgText = await epgRes.text();
        const { programmes } = parseXmltv(epgText);
        const channelIdByTvgId = new Map<string, string>(channels.map((c) => [c.tvgId, c.id] as [string, string]).filter(([k]) => k));
        epgEvents = xmltvToEvents(programmes, channelIdByTvgId);
        break;
      }
    } catch {}
  }

  for (const ch of channels) {
    await tx.iPTVChannel.upsert({
      where: { id: ch.id },
      update: {
        name: ch.name,
        group: ch.group,
        logo: ch.logo,
        tvgId: ch.tvgId,
        tvgName: ch.tvgName,
        tvgLogo: ch.tvgLogo,
        tvgShift: ch.tvgShift,
        isLive: ch.isLive,
        streamUrl: ch.streamUrl,
        referrer: ch.referrer,
        userAgent: ch.userAgent,
      },
      create: {
        id: ch.id,
        sourceId: source.id,
        name: ch.name,
        group: ch.group,
        logo: ch.logo,
        tvgId: ch.tvgId,
        tvgName: ch.tvgName,
        tvgLogo: ch.tvgLogo,
        tvgShift: ch.tvgShift,
        isLive: ch.isLive,
        streamUrl: ch.streamUrl,
        referrer: ch.referrer,
        userAgent: ch.userAgent,
      },
    });
  }

  for (const ev of epgEvents) {
    await tx.ePGEvent.upsert({
      where: { id: ev.id },
      update: {
        title: ev.title,
        description: ev.description,
        start: new Date(ev.start),
        end: new Date(ev.end),
        category: ev.category,
        icon: ev.icon,
        season: ev.season,
        episode: ev.episode,
      },
      create: {
        id: ev.id,
        channelId: ev.channelId,
        title: ev.title,
        description: ev.description,
        start: new Date(ev.start),
        end: new Date(ev.end),
        category: ev.category,
        icon: ev.icon,
        season: ev.season,
        episode: ev.episode,
      },
    });
  }

  return { channelCount: channels.length, groups, epgEvents: epgEvents.length, errors };
}

async function syncXtream(source: { id: string; url: string; username?: string | null; password?: string | null; epgUrl?: string | null }, tx: any) {
  if (!source.username || !source.password) throw new Error("Xtream requires username and password");

  const credentials = { username: source.username, password: source.password };

  const catUrl = xtreamApiUrl(source.url, credentials, "get_live_categories");
  const catRes = await fetch(catUrl);
  if (!catRes.ok) throw new Error(`Xtream categories failed: ${catRes.status}`);
  const catData = await catRes.json();
  const categories = parseXtreamCategories(catData);

  const streamsUrl = xtreamApiUrl(source.url, credentials, "get_live_streams");
  const streamsRes = await fetch(streamsUrl);
  if (!streamsRes.ok) throw new Error(`Xtream streams failed: ${streamsRes.status}`);
  const streamsData = await streamsRes.json();
  const streams = parseXtreamStreams(streamsData);

  const channels = mapXtreamChannels(streams, { ...credentials, baseUrl: source.url, categories });

  let epgEvents: any[] = [];
  const epgUrl = source.epgUrl ?? xtreamApiUrl(source.url, credentials, "get_simple_data_table");
  try {
    const epgRes = await fetch(epgUrl);
    if (epgRes.ok) {
      const epgData = await epgRes.json();
      const rows = parseXtreamEpg(epgData);
      const channelIdByTvgId = new Map<string, string>(channels.map((c) => [c.tvgId, c.id] as [string, string]).filter(([k]) => k));
      epgEvents = xtreamEpgToEvents(rows, channelIdByTvgId);
    }
  } catch {}

  for (const ch of channels) {
    await tx.iPTVChannel.upsert({
      where: { id: ch.id },
      update: {
        name: ch.name,
        group: ch.group,
        logo: ch.logo,
        tvgId: ch.tvgId,
        tvgName: ch.tvgName,
        isLive: ch.isLive,
        streamUrl: ch.streamUrl,
        sortOrder: ch.sortOrder,
      },
      create: {
        id: ch.id,
        sourceId: source.id,
        name: ch.name,
        group: ch.group,
        logo: ch.logo,
        tvgId: ch.tvgId,
        tvgName: ch.tvgName,
        isLive: ch.isLive,
        streamUrl: ch.streamUrl,
        sortOrder: ch.sortOrder,
      },
    });
  }

  for (const ev of epgEvents) {
    await tx.ePGEvent.upsert({
      where: { id: ev.id },
      update: {
        title: ev.title,
        description: ev.description,
        start: new Date(ev.start),
        end: new Date(ev.end),
        category: ev.category,
        icon: ev.icon,
        season: ev.season,
        episode: ev.episode,
      },
      create: {
        id: ev.id,
        channelId: ev.channelId,
        title: ev.title,
        description: ev.description,
        start: new Date(ev.start),
        end: new Date(ev.end),
        category: ev.category,
        icon: ev.icon,
        season: ev.season,
        episode: ev.episode,
      },
    });
  }

  return { channelCount: channels.length, groups: categories.map((c) => c.category_name), epgEvents: epgEvents.length, errors: [] };
}

export async function POST(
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

  try {
    const result = await prisma.$transaction(async (tx) => {
      if (source.type === "M3U") {
        return syncM3U({ id: source.id, url: source.url, epgUrl: source.epgUrl ?? undefined }, tx);
      } else {
        return syncXtream(
          { id: source.id, url: source.url, username: source.username ?? undefined, password: source.password ?? undefined, epgUrl: source.epgUrl ?? undefined },
          tx
        );
      }
    });

    await prisma.iPTVSource.update({
      where: { id },
      data: { lastSync: new Date(), channelCount: result.channelCount },
    });

    return NextResponse.json({ ok: true, ...result });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "Sync failed" }, { status: 500 });
  }
}