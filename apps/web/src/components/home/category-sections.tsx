"use client";

import Link from "next/link";
import { TrendingRow } from "./trending-row";

const CATEGORIES = [
  { id: "popular", label: "Popular" },
  { id: "top_rated", label: "Top Rated" },
  { id: "upcoming", label: "Upcoming" },
  { id: "now_playing", label: "Now Playing" },
];

export function CategorySections() {
  return (
    <section className="space-y-8" aria-labelledby="categories-heading">
      <h2 id="categories-heading" className="sr-only">
        Browse by Category
      </h2>
      <div className="grid gap-8 md:grid-cols-2 lg:grid-cols-4">
        {CATEGORIES.map((cat) => (
          <CategoryCard key={cat.id} {...cat} />
        ))}
      </div>

      <div className="space-y-8 pt-4 border-t border-watched-border">
        <TrendingRow title="Popular Movies" type="movie" href="/movies?sort=popularity.desc" />
        <TrendingRow title="Top Rated Shows" type="tv" href="/shows?sort=vote_average.desc" />
        <TrendingRow title="Popular Anime" type="anime" href="/anime?sort=popularity.desc" />
      </div>
    </section>
  );
}

interface CategoryCardProps {
  id: string;
  label: string;
}

function CategoryCard({ id, label }: CategoryCardProps) {
  const icons: Record<string, React.ReactNode> = {
    popular: (
      <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" />
      </svg>
    ),
    top_rated: (
      <svg className="w-8 h-8" fill="currentColor" viewBox="0 0 20 20">
        <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
      </svg>
    ),
    upcoming: (
      <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
      </svg>
    ),
    now_playing: (
      <svg className="w-8 h-8" fill="currentColor" viewBox="0 0 20 20">
        <path d="M6.3 7.275A47.384 47.384 0 018 4.5c.809 0 1.595.147 2.32.411.632-.118 1.107-.38 1.68-.38 1.314 0 2.43.793 2.835 1.865.075.199.28.199.355 0 .208-.778.63-1.17 1.292-1.17h.032c.66 0 1.082.392 1.29 1.17.075.199.28.199.354 0C17.37 5.293 18.485 4.5 19.8 4.5c.574 0 1.049.262 1.384.655.279.328.398.784.398 1.282 0 1.307-1.9 2.53-5.083 2.53h-.008c-3.27 0-5.078-1.223-5.078-2.53 0-.498.118-.954.398-1.282.335-.393.81-.655 1.384-.655z" />
        <path d="M7.39 12.253c-.582 0-1.053.552-1.053 1.232 0 .67.467 1.23 1.053 1.23.594 0 1.062-.55 1.062-1.23 0-.68-.468-1.232-1.062-1.232zM14.13 10.287c-.594 0-1.062.55-1.062 1.23 0 .68.468 1.232 1.062 1.232.594 0 1.053-.55 1.053-1.232 0-.67-.459-1.23-1.053-1.23z" />
      </svg>
    ),
  };

  return (
    <Link href={`/movies?category=${id}`} className="group relative p-6 rounded-xl bg-watched-card border border-watched-border hover:border-watched-red/50 transition-colors">
      <div className="flex items-center justify-between mb-4">
        <div className="w-14 h-14 rounded-xl bg-watched-red/10 flex items-center justify-center text-watched-red group-hover:bg-watched-red/20 transition-colors">
          {icons[id]}
        </div>
      </div>
      <h3 className="font-display text-xl font-bold text-white group-hover:text-watched-red transition-colors">{label}</h3>
      <p className="text-sm text-white/50 mt-1">Browse {label.toLowerCase()} movies</p>
    </Link>
  );
}