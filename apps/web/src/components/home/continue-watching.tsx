"use client";

import { ChevronLeft, ChevronRight, PlayCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@repo/ui/lib/utils";
import Image from "next/image";
import Link from "next/link";
import { useState, useRef, useCallback } from "react";

interface ContinueWatchingItem {
  id: string;
  title: string;
  poster_path: string | null;
  backdrop_path: string | null;
  progress: number; // 0-100
  currentTime: number; // seconds
  duration: number; // seconds
  episode?: {
    season: number;
    number: number;
    title: string;
  };
  mediaType: "movie" | "tv" | "anime";
}

const MOCK_CONTINUE: ContinueWatchingItem[] = [
  {
    id: "1",
    title: "Dune: Part Two",
    poster_path: "/4ZQoQ5OeTHI2gsKMwRhb6UStG6y.jpg",
    backdrop_path: "/4ZQoQ5OeTHI2gsKMwRhb6UStG6y.jpg",
    progress: 45,
    currentTime: 5400,
    duration: 12000,
    mediaType: "movie",
  },
  {
    id: "2",
    title: "Breaking Bad",
    poster_path: "/4ZQoQ5OeTHI2gsKMwRhb6UStG6y.jpg",
    backdrop_path: "/4ZQoQ5OeTHI2gsKMwRhb6UStG6y.jpg",
    progress: 72,
    currentTime: 3600,
    duration: 5000,
    episode: { season: 4, number: 6, title: "Cornered" },
    mediaType: "tv",
  },
  {
    id: "3",
    title: "Attack on Titan",
    poster_path: "/4ZQoQ5OeTHI2gsKMwRhb6UStG6y.jpg",
    backdrop_path: "/4ZQoQ5OeTHI2gsKMwRhb6UStG6y.jpg",
    progress: 30,
    currentTime: 1800,
    duration: 6000,
    episode: { season: 4, number: 12, title: "Guides" },
    mediaType: "anime",
  },
  {
    id: "4",
    title: "The Bear",
    poster_path: "/4ZQoQ5OeTHI2gsKMwRhb6UStG6y.jpg",
    backdrop_path: "/4ZQoQ5OeTHI2gsKMwRhb6UStG6y.jpg",
    progress: 88,
    currentTime: 2100,
    duration: 2400,
    episode: { season: 2, number: 8, title: "The Bear" },
    mediaType: "tv",
  },
  {
    id: "5",
    title: "Oppenheimer",
    poster_path: "/4ZQoQ5OeTHI2gsKMwRhb6UStG6y.jpg",
    backdrop_path: "/4ZQoQ5OeTHI2gsKMwRhb6UStG6y.jpg",
    progress: 15,
    currentTime: 2700,
    duration: 18000,
    mediaType: "movie",
  },
];

export function ContinueWatching() {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [showLeftArrow, setShowLeftArrow] = useState(false);
  const [showRightArrow, setShowRightArrow] = useState(true);

  const scrollLeft = useCallback(() => {
    scrollRef.current?.scrollBy({ left: -320, behavior: "smooth" });
  }, []);

  const scrollRight = useCallback(() => {
    scrollRef.current?.scrollBy({ left: 320, behavior: "smooth" });
  }, []);

  const handleScroll = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    const { scrollLeft, scrollWidth, clientWidth } = el;
    setShowLeftArrow(scrollLeft > 10);
    setShowRightArrow(scrollLeft + clientWidth < scrollWidth - 10);
  }, []);

  return (
    <section className="relative" aria-labelledby="continue-watching-heading">
      <div className="flex items-center justify-between mb-4">
        <h2 id="continue-watching-heading" className="font-display text-2xl font-bold text-white">
          Continue Watching
        </h2>
      </div>

      <div className="relative">
        {showLeftArrow && (
          <Button
            variant="ghost"
            size="icon"
            className="absolute left-0 top-1/2 -translate-y-1/2 -translate-x-1/2 z-10 bg-watched-dark/80 hover:bg-watched-dark border-watched-border rounded-full shadow-lg"
            onClick={scrollLeft}
            aria-label="Scroll left"
          >
            <ChevronLeft className="w-5 h-5 text-white" />
          </Button>
        )}

        <div
          ref={scrollRef}
          onScroll={handleScroll}
          className="flex gap-4 overflow-x-auto scrollbar-hide pb-4 scroll-smooth"
          style={{ scrollPaddingLeft: "1rem", scrollPaddingRight: "1rem" }}
        >
          {MOCK_CONTINUE.map((item) => (
            <ContinueCard key={item.id} item={item} />
          ))}
        </div>

        {showRightArrow && (
          <Button
            variant="ghost"
            size="icon"
            className="absolute right-0 top-1/2 -translate-y-1/2 translate-x-1/2 z-10 bg-watched-dark/80 hover:bg-watched-dark border-watched-border rounded-full shadow-lg"
            onClick={scrollRight}
            aria-label="Scroll right"
          >
            <ChevronRight className="w-5 h-5 text-white" />
          </Button>
        )}
      </div>
    </section>
  );
}

interface ContinueCardProps {
  item: ContinueWatchingItem;
}

function ContinueCard({ item }: ContinueCardProps) {
  const formatTime = (seconds: number) => {
    const hrs = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    return hrs > 0 ? `${hrs}h ${mins}m` : `${mins}m`;
  };

  const remaining = item.duration - item.currentTime;
  const remainingStr = remaining > 0 ? `${formatTime(remaining)} left` : "Finished";

  return (
    <Link href={`/browse/${item.mediaType === "tv" ? "tv" : "movie"}/${item.id}`} className="group relative flex-shrink-0 w-[280px] sm:w-[320px]" aria-label={`Continue ${item.title} - ${item.progress}% watched`}>
      <div className="relative aspect-[16/9] rounded-lg overflow-hidden bg-watched-card">
        {item.backdrop_path ? (
          <Image
            src={`https://image.tmdb.org/t/p/w1280${item.backdrop_path}`}
            alt={item.title}
            fill
            className="object-cover transition-transform duration-300 group-hover:scale-105"
            sizes="(max-width: 640px) 280px, 320px"
            loading="lazy"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-white/40">
            <svg className="w-16 h-16" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
            </svg>
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/40 to-transparent" />
        <div className="absolute bottom-0 left-0 right-0 p-4">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium text-white/80 capitalize">{item.mediaType === "anime" ? "Anime" : item.mediaType === "tv" ? "TV Show" : "Movie"}</span>
            <span className="text-xs text-white/60">{remainingStr}</span>
          </div>
          <div className="w-full h-2 bg-white/20 rounded-full overflow-hidden">
            <div
              className="h-full bg-watched-red rounded-full transition-all duration-300"
              style={{ width: `${item.progress}%` }}
            />
          </div>
          <p className="text-xs text-white/60 mt-1">{item.progress}% watched</p>
          {item.episode && (
            <p className="text-xs text-white/70 mt-1">S{item.episode.season}E{item.episode.number} · {item.episode.title}</p>
          )}
        </div>
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 opacity-0 group-hover:opacity-100 transition-opacity">
          <Button size="xl" variant="watched" className="gap-2" asChild>
            <Link href={`/browse/${item.mediaType === "tv" ? "tv" : "movie"}/${item.id}`}>
              <PlayCircle className="w-6 h-6" />
              Resume
            </Link>
          </Button>
        </div>
      </div>
      <div className="mt-3 text-left">
        <h3 className="font-medium text-white truncate group-hover:text-watched-red transition-colors">{item.title}</h3>
      </div>
    </Link>
  );
}