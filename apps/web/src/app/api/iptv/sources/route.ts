// language: TypeScript, file: apps/web/src/app/api/iptv/sources/route.ts
// GET /api/iptv/sources - list user's IPTV sources
// POST /api/iptv/sources - add a new IPTV source (M3U or Xtream)

import { NextRequest, NextResponse } from "next/server";
import { auth } from "@repo/auth";
import { prisma } from "@repo/db/client";
import { z } from "zod";
import { encrypt } from "@/lib/token-crypto";
import { parseM3U, parseM3UEpgUrls } from "@repo/iptv/m3u";
import { xtreamApiUrl, parseXtreamStreams, parseXtreamCategories, mapXtreamChannels, xtreamEpgToEvents, parseXtreamEpg } from "@repo/iptv/xtream";
import { parseXmltv, xmltvToEvents } from "@repo/iptv/xmltv";

const IPTVSourceCreateSchema = z.object({
  name: z.string().min(1).max(100),
  type: z.enum(["M3U", "XTREAM"]),
  url: z.string().url(),
  username: z.string().optional(),
  password: z.string().optional(),
  epgUrl: z.string().url().optional(),
});

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const sources = await prisma.iPTVSource.findMany({
    where: { userId: session.user.id },
    include: { channels: { select: { id: true } } },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json(sources.map((s) => ({ ...s, channelCount: s.channels.length })));
}

async function syncM3U(source: { id: string; url: string; epgUrl?: string | null }, tx: any) {
  // Fetch M3U
  const res = await fetch(source.url);
  if (!res.ok) throw new Error(`Failed to fetch M3U: ${res.status}`);
  const text = await res.text();

  const { channels, groups, errors } = parseM3U(text);
  const epgUrls = source.epgUrl ? [source.epgUrl] : parseM3UEpgUrls(text);

  // Fetch EPG if available
  let epgEvents: any[] = [];
  for (const epgUrl of epgUrls) {
    try {
      const epgRes = await fetch(epgUrl);
      if (epgRes.ok) {
        const epgText = await epgRes.text();
        const { programmes } = parseXmltv(epgText);
        const channelIdByTvgId = new Map<string, string>(channels.map((c) => [c.tvgId, c.id] as [string, string]).filter(([k]) => k));
        epgEvents = xmltvToEvents(programmes, channelIdByTvgId);
        break; // Use first working EPG
      }
    } catch {}
  }

  // Upsert channels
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

  // Upsert EPG events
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

  // Fetch categories
  const catUrl = xtreamApiUrl(source.url, credentials, "get_live_categories");
  const catRes = await fetch(catUrl);
  if (!catRes.ok) throw new Error(`Xtream categories failed: ${catRes.status}`);
  const catData = await catRes.json();
  const categories = parseXtreamCategories(catData);

  // Fetch streams
  const streamsUrl = xtreamApiUrl(source.url, credentials, "get_live_streams");
  const streamsRes = await fetch(streamsUrl);
  if (!streamsRes.ok) throw new Error(`Xtream streams failed: ${streamsRes.status}`);
  const streamsData = await streamsRes.json();
  const streams = parseXtreamStreams(streamsData);

  // Map to channels
  const channels = mapXtreamChannels(streams, { ...credentials, baseUrl: source.url, categories });

  // Fetch EPG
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

  // Upsert channels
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

  // Upsert EPG events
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

export async function POST(request: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = IPTVSourceCreateSchema.parse(await request.json());

  const data: any = {
    userId: session.user.id,
    name: body.name,
    type: body.type,
    url: body.url,
    epgUrl: body.epgUrl,
  };
  if (body.username) data.username = body.username;
  if (body.password) data.password = encrypt(body.password);

  const source = await prisma.iPTVSource.create({ data });

  // Initial sync
  try {
    await prisma.$transaction(async (tx) => {
      if (body.type === "M3U") {
        await syncM3U({ id: source.id, url: body.url, epgUrl: body.epgUrl ?? null }, tx);
      } else {
        await syncXtream({ id: source.id, url: body.url, username: body.username ?? null, password: body.password ?? null, epgUrl: body.epgUrl ?? null }, tx);
      }
      await tx.iPTVSource.update({
        where: { id: source.id },
        data: { lastSync: new Date() },
      });
    });
  } catch (e) {
    // Don't fail the create, just log the error
    console.error("IPTV initial sync failed:", e);
  }

  return NextResponse.json(source, { status: 201 });
}