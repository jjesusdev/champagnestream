"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@repo/ui/lib/utils";
import Image from "next/image";
import Link from "next/link";
import { useState, useRef, useCallback } from "react";

interface MediaItem {
  id: number;
  title?: string;
  name?: string;
  poster_path: string | null;
  vote_average: number;
  media_type?: "movie" | "tv";
  release_date?: string;
  first_air_date?: string;
}

interface TrendingRowProps {
  title: string;
  type: "movie" | "tv" | "anime";
  items?: MediaItem[];
  href?: string;
}

const MOCK_DATA: Record<string, MediaItem[]> = {
  movie: Array.from({ length: 20 }, (_, i) => ({
    id: 1000 + i,
    title: `Movie ${i + 1}`,
    poster_path: "/4ZQoQ5OeTHI2gsKMwRhb6UStG6y.jpg",
    vote_average: 7.5 + Math.random() * 2,
    release_date: "2024-01-01",
    media_type: "movie",
  })),
  tv: Array.from({ length: 20 }, (_, i) => ({
    id: 2000 + i,
    name: `Show ${i + 1}`,
    poster_path: "/4ZQoQ5OeTHI2gsKMwRhb6UStG6y.jpg",
    vote_average: 7.0 + Math.random() * 2,
    first_air_date: "2024-01-01",
    media_type: "tv",
  })),
  anime: Array.from({ length: 20 }, (_, i) => ({
    id: 3000 + i,
    title: `Anime ${i + 1}`,
    poster_path: "/4ZQoQ5OeTHI2gsKMwRhb6UStG6y.jpg",
    vote_average: 8.0 + Math.random() * 1.5,
    release_date: "2024-01-01",
    media_type: "movie",
  })),
};

export function TrendingRow({ title, type, items, href }: TrendingRowProps) {
  const source = items ?? MOCK_DATA[type] ?? [];
  const scrollRef = useRef<HTMLDivElement>(null);
  const [scrollPosition, setScrollPosition] = useState(0);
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
    setScrollPosition(scrollLeft);
    setShowLeftArrow(scrollLeft > 10);
    setShowRightArrow(scrollLeft + clientWidth < scrollWidth - 10);
  }, []);

  const displayItems = source.slice(0, 15);

  return (
    <section className="relative" aria-labelledby={`${type}-heading`}>
      <div className="flex items-center justify-between mb-4">
        <h2 id={`${type}-heading`} className="font-display text-2xl font-bold text-white">
          {title}
        </h2>
        {href && (
          <Link href={href} className="text-sm text-white/60 hover:text-white transition-colors">
            View all →
          </Link>
        )}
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
          {displayItems.map((item) => (
            <MediaCard key={item.id} item={item} type={type} />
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

interface MediaCardProps {
  item: MediaItem;
  type: "movie" | "tv" | "anime";
}

function MediaCard({ item, type }: MediaCardProps) {
  const mediaTitle = item.title || item.name || "Unknown";
  const mediaId = item.id;
  const posterPath = item.poster_path;
  const rating = item.vote_average?.toFixed(1) || "—";
  const year = item.release_date || item.first_air_date ? new Date(item.release_date || item.first_air_date!).getFullYear() : "";
  const routeType = type === "anime" ? "anime" : type;
  const detailPath = `/browse/${routeType === "tv" ? "tv" : "movie"}/${mediaId}`;

  return (
    <Link href={detailPath} className="group relative flex-shrink-0 w-[140px] sm:w-[160px] md:w-[180px]" aria-label={mediaTitle}>
      <div className="relative aspect-[2/3] rounded-lg overflow-hidden bg-watched-card">
        {posterPath ? (
          <Image
            src={`https://image.tmdb.org/t/p/w500${posterPath}`}
            alt={mediaTitle}
            fill
            className="object-cover transition-transform duration-300 group-hover:scale-105"
            sizes="(max-width: 640px) 140px, (max-width: 1024px) 160px, 180px"
            loading="lazy"
            placeholder="blur"
            blurDataURL="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=="
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-white/40">
            <svg className="w-12 h-12" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
            </svg>
          </div>
        )}
        <div className="absolute bottom-0 left-0 right-0 p-2 bg-gradient-to-t from-black/90 to-transparent">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-white flex items-center gap-1">
              <svg className="w-3 h-3 text-yellow-400" fill="currentColor" viewBox="0 0 20 20">
                <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
              </svg>
              {rating}
            </span>
            {year && <span className="text-xs text-white/50">{year}</span>}
          </div>
        </div>
        <div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition-colors rounded-lg" />
      </div>
      <div className="mt-2 text-left">
        <h3 className="text-sm font-medium text-white truncate group-hover:text-watched-red transition-colors">
          {mediaTitle}
        </h3>
        <p className="text-xs text-white/50 capitalize">{type === "anime" ? "Anime" : type === "tv" ? "TV Show" : "Movie"}</p>
      </div>
    </Link>
  );
}