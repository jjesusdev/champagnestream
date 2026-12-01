"use client";

import { Button } from "@/components/ui/button";
import { Play, ChevronRight } from "lucide-react";
import Image from "next/image";
import Link from "next/link";

interface HeroProps {
  title?: string;
  description?: string;
  backdrop?: string;
  mediaId?: string;
  mediaType?: "movie" | "tv";
}

export function Hero({ title = "Dune: Part Two", description, backdrop = "/4ZQoQ5OeTHI2gsKMwRhb6UStG6y.jpg", mediaId = "693134", mediaType = "movie" }: HeroProps) {
  return (
    <section className="relative h-[60vh] min-h-[400px] max-h-[700px] rounded-2xl overflow-hidden">
      <div className="absolute inset-0 z-0">
        <Image
          src={`https://image.tmdb.org/t/p/w1280${backdrop}`}
          alt={title}
          fill
          priority
          sizes="100vw"
          className="object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-watched-dark/90 via-watched-dark/50 to-transparent" />
        <div className="absolute bottom-0 left-0 right-0 h-1/2 bg-gradient-to-t from-watched-dark to-transparent" />
      </div>

      <div className="relative z-10 flex items-end h-full p-6 md:p-10 lg:p-16">
        <div className="max-w-3xl animate-in">
          <div className="flex flex-wrap gap-2 mb-4">
            <span className="px-2 py-1 text-xs font-medium bg-watched-red/20 text-watched-red rounded-full">
              2024
            </span>
            <span className="px-2 py-1 text-xs font-medium bg-white/10 text-white/80 rounded-full">
              Sci-Fi
            </span>
            <span className="px-2 py-1 text-xs font-medium bg-white/10 text-white/80 rounded-full">
              Adventure
            </span>
            <span className="px-2 py-1 text-xs font-medium bg-yellow-500/20 text-yellow-400 rounded-full">
              8.5 ★
            </span>
          </div>

          <h1 className="font-display text-4xl md:text-5xl lg:text-6xl font-bold text-white mb-4">
            {title}
          </h1>

          <p className="text-white/80 text-lg md:text-xl max-w-2xl mb-6 line-clamp-3">
            {description || "Paul Atreides unites with Chani and the Fremen while on a warpath of revenge against the conspirators who destroyed his family. Facing a choice between the love of his life and the fate of the known universe, he endeavors to prevent a terrible future only he can foresee."}
          </p>

          <div className="flex flex-wrap items-center gap-4">
            <Button size="lg" className="gap-2 bg-watched-red hover:bg-watched-red/90 text-white px-8 py-3" asChild>
              <Link href={`/browse/${mediaType}/${mediaId}`}>
                <Play className="w-5 h-5" />
                Play
              </Link>
            </Button>
            <Button size="lg" variant="outline" className="gap-2 border-white/20 text-white hover:bg-white/10 px-8 py-3" asChild>
              <Link href={`/browse/${mediaType}/${mediaId}`}>
                More Info
                <ChevronRight className="w-5 h-5" />
              </Link>
            </Button>
            <Button size="lg" variant="ghost" className="gap-2 text-white/80 hover:text-white px-4 py-3">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 5a2 2 0 012-2h10a2 2 0 012 2v16l-7-3.5L5 21V5z" />
              </svg>
              <span className="hidden sm:inline">My List</span>
            </Button>
          </div>
        </div>
      </div>
    </section>
  );
}