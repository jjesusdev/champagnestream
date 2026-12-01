import { PrismaClient } from "@prisma/client";
import { hash } from "bcryptjs";

const prisma = new PrismaClient();

const DEMO_EMAIL = "demo@watched.local";
const DEMO_PASSWORD = "watched12345";

async function seedUser() {
  const passwordHash = await hash(DEMO_PASSWORD, 12);

  const user = await prisma.user.upsert({
    where: { email: DEMO_EMAIL },
    update: { passwordHash },
    create: {
      email: DEMO_EMAIL,
      name: "Demo User",
      passwordHash,
      role: "ADMIN",
      plan: "PREMIUM",
      emailVerified: new Date(),
    },
  });

  await prisma.userSettings.upsert({
    where: { userId: user.id },
    update: {},
    create: {
      userId: user.id,
      theme: "DARK",
      language: "en",
      qualityPreference: "HD_1080P",
    },
  });

  await prisma.favorite.upsert({
    where: {
      userId_mediaId_mediaType: {
        userId: user.id,
        mediaId: "693134",
        mediaType: "MOVIE",
      },
    },
    update: {},
    create: {
      userId: user.id,
      mediaId: "693134",
      mediaType: "MOVIE",
    },
  });

  await prisma.watchHistory.upsert({
    where: { id: `seed-history-${user.id}` },
    update: {},
    create: {
      id: `seed-history-${user.id}`,
      userId: user.id,
      mediaId: "1396",
      mediaType: "TV",
      seasonNumber: 4,
      episodeNumber: 6,
      progress: 0.72,
      currentTime: 3600,
      duration: 5000,
    },
  });

  return user;
}

async function seedIptv() {
  const source = await prisma.iPTVSource.upsert({
    where: { id: "seed-iptv-demo" },
    update: {},
    create: {
      id: "seed-iptv-demo",
      name: "Demo M3U",
      type: "M3U",
      url: "https://example.com/demo.m3u",
      isGlobal: true,
      channelCount: 2,
    },
  });

  const channels = [
    {
      externalId: "demo-news",
      name: "Demo News",
      group: "News",
      tvgId: "demo.news",
      streamUrl: "https://example.com/streams/news.m3u8",
    },
    {
      externalId: "demo-sports",
      name: "Demo Sports",
      group: "Sports",
      tvgId: "demo.sports",
      streamUrl: "https://example.com/streams/sports.m3u8",
    },
  ];

  for (const channel of channels) {
    const created = await prisma.iPTVChannel.upsert({
      where: { id: `seed-${channel.externalId}` },
      update: {},
      create: {
        id: `seed-${channel.externalId}`,
        sourceId: source.id,
        externalId: channel.externalId,
        name: channel.name,
        group: channel.group,
        tvgId: channel.tvgId,
        streamUrl: channel.streamUrl,
      },
    });

    const start = new Date();
    const end = new Date(start.getTime() + 60 * 60 * 1000);

    await prisma.ePGEvent.upsert({
      where: { id: `seed-epg-${created.externalId}` },
      update: {},
      create: {
        id: `seed-epg-${created.externalId}`,
        channelId: created.id,
        title: `${channel.name} — Now`,
        description: "Seeded programme entry",
        startTime: start,
        endTime: end,
        category: channel.group,
      },
    });
  }

  return source;
}

async function main() {
  const user = await seedUser();
  const source = await seedIptv();

  console.log(`[seed] user=${user.email} password=${DEMO_PASSWORD}`);
  console.log(`[seed] iptv source=${source.name} channels=${source.channelCount}`);
}

main()
  .catch((error) => {
    console.error("[seed] failed:", error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
