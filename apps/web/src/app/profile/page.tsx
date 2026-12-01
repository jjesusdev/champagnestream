import type { Metadata } from "next";
import Image from "next/image";
import { redirect } from "next/navigation";
import { auth } from "@repo/auth";

export const metadata: Metadata = {
  title: "Profile",
};

export default async function ProfilePage() {
  const session = await auth();

  if (!session?.user) redirect("/auth/signin");

  return (
    <main className="mx-auto max-w-3xl px-4 py-16 md:px-6">
      <div className="flex items-center gap-6">
        <div className="h-20 w-20 overflow-hidden rounded-full bg-watched-red/20 ring-2 ring-watched-red/50">
          {session.user.image ? (
            <Image
              src={session.user.image}
              alt={session.user.name ?? "Avatar"}
              width={80}
              height={80}
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-2xl font-bold text-watched-red">
              {(session.user.name ?? session.user.email ?? "?").slice(0, 1).toUpperCase()}
            </div>
          )}
        </div>
        <div>
          <h1 className="font-display text-3xl font-bold text-white">{session.user.name ?? "Unnamed"}</h1>
          <p className="text-white/60">{session.user.email}</p>
        </div>
      </div>

      <div className="mt-10 grid gap-4 sm:grid-cols-3">
        {[
          { label: "Favorites", body: "Sprint 2" },
          { label: "Watch history", body: "Sprint 2" },
          { label: "Watch parties", body: "Sprint 4" },
        ].map((card) => (
          <div key={card.label} className="rounded-xl border border-watched-border bg-watched-card/60 p-5">
            <p className="font-medium text-white">{card.label}</p>
            <p className="mt-1 text-sm text-white/50">{card.body}</p>
          </div>
        ))}
      </div>
    </main>
  );
}
