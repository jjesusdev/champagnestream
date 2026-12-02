// language: TypeScript, file: apps/web/src/app/api/user/settings/route.ts
// PATCH /api/user/settings - update user settings
// GET /api/user/settings - get user settings (already available via session, but explicit endpoint for consistency)

import { NextRequest, NextResponse } from "next/server";
import { auth } from "@repo/auth";
import { prisma } from "@repo/db/client";
import { z } from "zod";

const SettingsUpdateSchema = z.object({
  theme: z.enum(["LIGHT", "DARK", "SYSTEM"]).optional(),
  language: z.string().optional(),
  autoplay: z.boolean().optional(),
  skipIntro: z.boolean().optional(),
  skipCredits: z.boolean().optional(),
  subtitleLanguage: z.string().optional(),
  subtitleSize: z.number().int().min(50).max(200).optional(),
  subtitleColor: z.string().optional(),
  subtitleBackground: z.string().optional(),
  audioLanguage: z.string().optional(),
  playbackSpeed: z.number().min(0.5).max(3).optional(),
  qualityPreference: z.enum(["AUTO", "UHD_4K", "HD_1080P", "HD_720P", "SD"]).optional(),
  dataSaver: z.boolean().optional(),
  notificationsEnabled: z.boolean().optional(),
  emailNotifications: z.boolean().optional(),
});

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const settings = await prisma.userSettings.findUnique({ where: { userId: session.user.id } });
  if (!settings) {
    // Return defaults
    return NextResponse.json({
      theme: "SYSTEM",
      language: "en",
      autoplay: true,
      skipIntro: false,
      skipCredits: false,
      subtitleLanguage: "en",
      subtitleSize: 100,
      subtitleColor: "white",
      subtitleBackground: "transparent",
      audioLanguage: "original",
      playbackSpeed: 1.0,
      qualityPreference: "AUTO",
      dataSaver: false,
      notificationsEnabled: true,
      emailNotifications: true,
    });
  }

  return NextResponse.json(settings);
}

export async function PATCH(request: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = SettingsUpdateSchema.parse(await request.json());

  const settings = await prisma.userSettings.upsert({
    where: { userId: session.user.id },
    update: body,
    create: { userId: session.user.id, ...body },
  });

  return NextResponse.json(settings);
}