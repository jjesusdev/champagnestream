// language: TypeScript, file: apps/web/src/app/settings/page.tsx
// Settings page with Debrid, Addons, IPTV, and User Preferences

import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@repo/auth";
import { prisma } from "@repo/db/client";
import SettingsClient from "./SettingsClient";

export const metadata: Metadata = {
  title: "Settings",
};

interface DebridAccount {
  id: string;
  type: "REAL_DEBRID" | "ALLDEBRID" | "PREMIUMIZE";
  username: string | null;
  email: string | null;
  isActive: boolean;
  expiresAt: string | null;
  createdAt: string;
}

interface Addon {
  id: string;
  name: string;
  manifestUrl: string;
  isEnabled: boolean;
  priority: number;
  healthScore: number;
  lastChecked: string | null;
  createdAt: string;
}

interface IPTVSource {
  id: string;
  name: string;
  type: "M3U" | "XTREAM";
  url: string;
  username: string | null;
  password: string | null;
  epgUrl: string | null;
  isEnabled: boolean;
  isGlobal: boolean;
  lastSync: string | null;
  channelCount: number;
  createdAt: string;
}

interface UserSettings {
  id: string;
  theme: "LIGHT" | "DARK" | "SYSTEM";
  language: string;
  autoplay: boolean;
  skipIntro: boolean;
  skipCredits: boolean;
  subtitleLanguage: string;
  subtitleSize: number;
  subtitleColor: string;
  subtitleBackground: string;
  audioLanguage: string;
  playbackSpeed: number;
  qualityPreference: string;
  dataSaver: boolean;
  notificationsEnabled: boolean;
  emailNotifications: boolean;
}

function toISOString(date: Date | null): string | null {
  return date ? date.toISOString() : null;
}

async function getSettingsData(userId: string) {
  const [debridAccounts, addons, iptvSources, userSettings] = await Promise.all([
    prisma.debridAccount.findMany({
      where: { userId },
      select: { id: true, type: true, username: true, email: true, isActive: true, expiresAt: true, createdAt: true },
    }),
    prisma.stremioAddon.findMany({
      where: { userId },
      orderBy: { priority: "desc" },
    }),
    prisma.iPTVSource.findMany({
      where: { userId },
      include: { channels: { select: { id: true } } },
      orderBy: { createdAt: "desc" },
    }),
    prisma.userSettings.findUnique({ where: { userId } }),
  ]);

  return {
    debridAccounts: debridAccounts.map((a) => ({ ...a, expiresAt: toISOString(a.expiresAt), createdAt: toISOString(a.createdAt) })) as DebridAccount[],
    addons: addons.map((a) => ({ ...a, lastChecked: toISOString(a.lastChecked), createdAt: toISOString(a.createdAt) })) as Addon[],
    iptvSources: iptvSources.map((s) => ({ ...s, lastSync: toISOString(s.lastSync), createdAt: toISOString(s.createdAt), channelCount: s.channels.length })) as IPTVSource[],
    userSettings: userSettings ? ({ ...userSettings, qualityPreference: userSettings.qualityPreference } as UserSettings) : null,
  };
}

export default async function SettingsPage() {
  const session = await auth();
  if (!session?.user) redirect("/auth/signin");

  const data = await getSettingsData(session.user.id);

  return <SettingsClient initialData={data} userId={session.user.id} />;
}