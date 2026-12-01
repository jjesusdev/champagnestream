import Image from "next/image";
import Link from "next/link";
import type { UnifiedMediaItem } from "@repo/catalog";

interface PosterCardProps {
  item: UnifiedMediaItem;
  priority?: boolean;
}

function tmdb(path: string, size: "w342" | "w780") {
  return `https://image.tmdb.org/t/p/${size}${path}`;
}

export function PosterCard({ item, priority = false }: PosterCardProps) {
  const href = `/browse/${item.type}/${item.id}`;
  const year = (item.releaseDate ?? item.firstAirDate ?? "").slice(0, 4);
  const rating = item.voteAverage ? item.voteAverage.toFixed(1) : "—";
  const poster = item.posterUrl ?? (item.posterPath ? tmdb(item.posterPath, "w342") : null);

  return (
    <Link
      href={href}
      className="group relative block overflow-hidden rounded-lg bg-watched-card"
      aria-label={item.title}
    >
      <div className="relative aspect-[2/3] w-full">
        {poster ? (
          <Image
            src={poster}
            alt={item.title}
            fill
            sizes="(max-width: 640px) 45vw, (max-width: 1024px) 25vw, 180px"
            className="object-cover transition-transform duration-300 group-hover:scale-105"
            priority={priority}
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-watched-border/40 text-xs text-white/40">
            No poster
          </div>
        )}
        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 to-transparent p-2">
          <div className="flex items-center justify-between text-xs text-white">
            <span className="flex items-center gap-1">★ {rating}</span>
            {year ? <span className="text-white/50">{year}</span> : null}
          </div>
        </div>
      </div>
      <div className="mt-2">
        <h3 className="truncate text-sm font-medium text-white transition-colors group-hover:text-watched-red">
          {item.title}
        </h3>
        <p className="text-xs capitalize text-white/50">{item.type}</p>
      </div>
    </Link>
  );
}
