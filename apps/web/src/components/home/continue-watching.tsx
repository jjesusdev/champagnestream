"use client";

import { ChevronLeft, ChevronRight, Play } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useCallback, useRef, useState } from "react";
import { cn } from "@repo/ui/lib/utils";

/**
 * Server-fed rail. The DB decides *which* titles and how far along; this
 * component only owns the horizontal scroll affordances.
 */

export interface ContinueWatchingItem {
  mediaId: string;
  /** URL segment used by /browse. */
  kind: "movie" | "tv" | "anime";
  title: string;
  poster: string | null;
  backdrop: string | null;
  /** 0..1 */
  progress: number;
  currentTime: number;
  duration: number;
  seasonNumber: number | null;
  episodeNumber: number | null;
}

interface ContinueWatchingProps {
  items: ContinueWatchingItem[];
}

function formatClock(seconds: number) {
  const total = Math.max(0, Math.floor(seconds));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  return hours > 0 ? `${hours}h ${minutes}m` : `${minutes}m`;
}

export function ContinueWatching({ items }: ContinueWatchingProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [showLeftArrow, setShowLeftArrow] = useState(false);
  const [showRightArrow, setShowRightArrow] = useState(items.length > 3);

  const scrollBy = useCallback((delta: number) => {
    scrollRef.current?.scrollBy({ left: delta, behavior: "smooth" });
  }, []);

  const handleScroll = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    const { scrollLeft, scrollWidth, clientWidth } = el;
    setShowLeftArrow(scrollLeft > 10);
    setShowRightArrow(scrollLeft + clientWidth < scrollWidth - 10);
  }, []);

  if (items.length === 0) {
    return (
      <section aria-labelledby="continue-watching-heading" className="space-y-3">
        <h2 id="continue-watching-heading" className="font-display text-2xl font-bold text-white">
          Continue Watching
        </h2>
        <div className="rounded-xl border border-watched-border bg-watched-card/40 p-8 text-center">
          <p className="text-white/60">
            Nothing in progress. Play something and it will wait for you here.
          </p>
        </div>
      </section>
    );
  }

  return (
    <section className="relative" aria-labelledby="continue-watching-heading">
      <div className="mb-4 flex items-center justify-between">
        <h2 id="continue-watching-heading" className="font-display text-2xl font-bold text-white">
          Continue Watching
        </h2>
        <span className="text-xs text-white/40">{items.length} in progress</span>
      </div>

      <div className="relative">
        {showLeftArrow ? (
          <button
            type="button"
            onClick={() => scrollBy(-340)}
            aria-label="Scroll left"
            className="absolute left-0 top-1/2 z-10 -translate-x-1/2 -translate-y-1/2 rounded-full border border-watched-border bg-watched-dark/90 p-2 shadow-lg"
          >
            <ChevronLeft className="h-5 w-5 text-white" />
          </button>
        ) : null}

        <div
          ref={scrollRef}
          onScroll={handleScroll}
          className="scrollbar-hide flex gap-4 overflow-x-auto scroll-smooth pb-4"
        >
          {items.map((item) => (
            <ContinueCard key={`${item.mediaId}-${item.kind}`} item={item} />
          ))}
        </div>

        {showRightArrow ? (
          <button
            type="button"
            onClick={() => scrollBy(340)}
            aria-label="Scroll right"
            className="absolute right-0 top-1/2 z-10 -translate-y-1/2 translate-x-1/2 rounded-full border border-watched-border bg-watched-dark/90 p-2 shadow-lg"
          >
            <ChevronRight className="h-5 w-5 text-white" />
          </button>
        ) : null}
      </div>
    </section>
  );
}

function ContinueCard({ item }: { item: ContinueWatchingItem }) {
  const percent = Math.round(Math.min(1, Math.max(0, item.progress)) * 100);
  const remaining = item.duration - item.currentTime;
  const still = item.backdrop ?? item.poster;
  const watchHref = `/browse/${item.kind}/${item.mediaId}/watch`;

  return (
    <div className="group relative w-[280px] shrink-0 sm:w-[320px]">
      <Link href={watchHref} className="block" aria-label={`Resume ${item.title}`}>
        <div className="relative aspect-video overflow-hidden rounded-lg bg-watched-card">
          {still ? (
            <Image
              src={still}
              alt={item.title}
              fill
              sizes="(max-width: 640px) 280px, 320px"
              className="object-cover transition-transform duration-300 group-hover:scale-105"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-watched-card to-black text-white/30">
              {item.kind}
            </div>
          )}

          <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/30 to-transparent" />

          <div className="absolute inset-x-0 bottom-0 p-4">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs font-medium capitalize text-white/80">{item.kind}</span>
              <span className="text-xs text-white/60">
                {remaining > 0 ? `${formatClock(remaining)} left` : "Finished"}
              </span>
            </div>
            <div
              className="h-1.5 w-full overflow-hidden rounded-full bg-white/20"
              role="progressbar"
              aria-valuenow={percent}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label={`${percent}% watched`}
            >
              <div className="h-full rounded-full bg-watched-red" style={{ width: `${percent}%` }} />
            </div>
            <p className="mt-1 text-[11px] text-white/50">
              {percent}% watched
              {item.seasonNumber !== null && item.episodeNumber !== null
                ? ` · S${item.seasonNumber}E${item.episodeNumber}`
                : ""}
            </p>
          </div>

          <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 opacity-0 transition-opacity group-hover:opacity-100">
            <span className="flex items-center gap-2 rounded-full bg-watched-red px-4 py-2 text-sm font-medium text-white shadow-lg">
              <Play className="h-4 w-4" />
              Resume
            </span>
          </div>
        </div>
      </Link>
      <Link
        href={`/browse/${item.kind}/${item.mediaId}`}
        className={cn(
          "mt-3 block truncate font-medium text-white transition-colors hover:text-watched-red"
        )}
      >
        {item.title}
      </Link>
    </div>
  );
}
