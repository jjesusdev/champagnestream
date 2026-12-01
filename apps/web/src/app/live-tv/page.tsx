import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Live TV",
  description: "IPTV channels with EPG guide",
};

const CHANNEL_SLOTS = [
  { group: "News", channels: ["BBC News", "Al Jazeera", "DW", "France 24"] },
  { group: "Sports", channels: ["ESPN", "Sky Sports", "DAZN", "TNT Sports"] },
  { group: "Entertainment", channels: ["Comedy Central", "E!", "Bravo", "TLC"] },
  { group: "Movies", channels: ["HBO", "Starz", "Cinemax", "AMC"] },
];

export default function LiveTvPage() {
  return (
    <main className="px-4 pb-16 pt-8 md:px-6 lg:px-8">
      <header className="mb-8">
        <h1 className="font-display text-3xl font-bold text-white">Live TV</h1>
        <p className="mt-2 text-white/60">
          IPTV sources (M3U / Xtream) arrive in Sprint 3. Channel slots below are placeholders for the
          guide layout.
        </p>
      </header>

      <div className="space-y-10">
        {CHANNEL_SLOTS.map((slot) => (
          <section key={slot.group}>
            <h2 className="mb-4 font-display text-xl font-semibold text-white">{slot.group}</h2>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
              {slot.channels.map((channel) => (
                <div
                  key={channel}
                  className="rounded-lg border border-watched-border bg-watched-card/60 p-4"
                >
                  <div className="flex aspect-video items-center justify-center rounded-md bg-black/40 text-sm text-white/40">
                    No signal
                  </div>
                  <p className="mt-3 truncate text-sm text-white/80">{channel}</p>
                </div>
              ))}
            </div>
          </section>
        ))}
      </div>
    </main>
  );
}
