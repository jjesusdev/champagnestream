"use client";

import { useCallback, useMemo } from "react";
import Link from "next/link";
import type { StreamSource } from "@repo/player";
import { VideoPlayer, useProgressReporter } from "@repo/player";

interface WatchExperienceProps {
  mediaId: string;
  mediaType: "MOVIE" | "TV" | "ANIME";
  title: string;
  poster?: string;
  sources: StreamSource[];
  resumeFrom: number;
  backHref: string;
  canPersist: boolean;
}

export function WatchExperience({
  mediaId,
  mediaType,
  title,
  poster,
  sources,
  resumeFrom,
  backHref,
  canPersist,
}: WatchExperienceProps) {
  const persist = useCallback(
    (currentTime: number, duration: number) => {
      if (!canPersist || duration <= 0) return;
      const body = JSON.stringify({
        mediaId,
        mediaType,
        currentTime,
        duration,
        completed: currentTime / duration >= 0.95,
      });

      // keepalive lets the request survive a tab close or a route change.
      void fetch("/api/history", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body,
        keepalive: true,
      }).catch(() => undefined);
    },
    [canPersist, mediaId, mediaType]
  );

  const report = useProgressReporter(persist, 10_000);
  const onProgress = useCallback(
    (ratio: number, currentTime: number) => {
      if (!Number.isFinite(ratio)) return;
      const duration = ratio > 0 ? currentTime / ratio : 0;
      report(currentTime, duration);
    },
    [report]
  );

  const playerSources = useMemo(() => sources, [sources]);

  return (
    <main className="mx-auto flex max-w-5xl flex-col gap-5 px-4 py-8">
      <div className="flex items-center justify-between gap-4">
        <h1 className="font-display text-2xl font-bold text-white">{title}</h1>
        <Link href={backHref} className="text-sm text-white/60 transition-colors hover:text-white">
          ← Details
        </Link>
      </div>

      <VideoPlayer
        sources={playerSources}
        poster={poster ?? ""}
        title={title}
        autoPlay
        resumeFrom={resumeFrom}
        onProgress={onProgress}
      />

      <p className="text-sm text-white/50">
        {canPersist
          ? `Progress saved to your account. Last position: ${Math.floor(resumeFrom / 60)}m ${Math.floor(resumeFrom % 60)}s.`
          : "Sign in to save your progress across devices."}
      </p>
    </main>
  );
}
