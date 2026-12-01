import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@repo/auth";

export const metadata: Metadata = {
  title: "Settings",
};

export default async function SettingsPage() {
  const session = await auth();

  if (!session?.user) redirect("/auth/signin");

  return (
    <main className="mx-auto max-w-3xl px-4 py-16 md:px-6">
      <h1 className="mb-8 font-display text-3xl font-bold text-white">Settings</h1>

      <section className="space-y-4 rounded-xl border border-watched-border bg-watched-card/60 p-6">
        <h2 className="font-display text-xl font-semibold text-white">Account</h2>
        <dl className="grid gap-3 text-sm">
          <div className="flex justify-between gap-4">
            <dt className="text-white/50">Name</dt>
            <dd className="text-white">{session.user.name ?? "—"}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-white/50">Email</dt>
            <dd className="text-white">{session.user.email}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-white/50">Role</dt>
            <dd className="capitalize text-white">{session.user.role.toLowerCase()}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-white/50">Plan</dt>
            <dd className="capitalize text-white">{session.user.plan.toLowerCase()}</dd>
          </div>
        </dl>
      </section>

      <section className="mt-6 space-y-3 rounded-xl border border-watched-border bg-watched-card/60 p-6">
        <h2 className="font-display text-xl font-semibold text-white">Playback</h2>
        <p className="text-sm text-white/60">
          Player preferences (subtitle language, quality cap, autoplay) land with the player in Sprint 2.
        </p>
        <Link href="/profile" className="inline-block text-sm text-watched-red hover:underline">
          View profile →
        </Link>
      </section>
    </main>
  );
}
