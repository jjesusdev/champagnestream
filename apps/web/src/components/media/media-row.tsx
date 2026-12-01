"use client";

import Link from "next/link";
import { useCallback, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { UnifiedMediaItem } from "@repo/catalog";
import { Button } from "@/components/ui/button";
import { PosterCard } from "./poster-card";

interface MediaRowProps {
  title: string;
  items: UnifiedMediaItem[];
  href?: string;
}

export function MediaRow({ title, items, href }: MediaRowProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [showLeft, setShowLeft] = useState(false);
  const [showRight, setShowRight] = useState(items.length > 6);

  const scrollBy = useCallback((delta: number) => {
    scrollRef.current?.scrollBy({ left: delta, behavior: "smooth" });
  }, []);

  const handleScroll = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    setShowLeft(el.scrollLeft > 10);
    setShowRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 10);
  }, []);

  if (items.length === 0) return null;

  return (
    <section className="relative" aria-labelledby={`row-${title.replace(/\s+/g, "-").toLowerCase()}`}>
      <div className="mb-4 flex items-center justify-between">
        <h2 id={`row-${title.replace(/\s+/g, "-").toLowerCase()}`} className="font-display text-2xl font-bold text-white">
          {title}
        </h2>
        {href ? (
          <Link href={href} className="text-sm text-white/60 transition-colors hover:text-white">
            View all →
          </Link>
        ) : null}
      </div>

      <div className="relative">
        {showLeft ? (
          <Button
            variant="ghost"
            size="icon"
            className="absolute left-0 top-1/2 z-10 -translate-x-1/2 -translate-y-1/2 rounded-full border-watched-border bg-watched-dark/80 shadow-lg hover:bg-watched-dark"
            onClick={() => scrollBy(-640)}
            aria-label="Scroll left"
          >
            <ChevronLeft className="h-5 w-5 text-white" />
          </Button>
        ) : null}

        <div
          ref={scrollRef}
          onScroll={handleScroll}
          className="flex gap-4 overflow-x-auto scrollbar-hide pb-4"
        >
          {items.map((item) => (
            <div key={`${item.type}-${item.id}`} className="w-[140px] shrink-0 sm:w-[160px] md:w-[180px]">
              <PosterCard item={item} />
            </div>
          ))}
        </div>

        {showRight ? (
          <Button
            variant="ghost"
            size="icon"
            className="absolute right-0 top-1/2 z-10 translate-x-1/2 -translate-y-1/2 rounded-full border-watched-border bg-watched-dark/80 shadow-lg hover:bg-watched-dark"
            onClick={() => scrollBy(640)}
            aria-label="Scroll right"
          >
            <ChevronRight className="h-5 w-5 text-white" />
          </Button>
        ) : null}
      </div>
    </section>
  );
}
