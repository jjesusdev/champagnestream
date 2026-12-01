import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { loadDetail, parseKind } from "@/lib/media-detail";

interface PageProps {
  params: { type: string; id: string };
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const kind = parseKind(params.type);
  if (!kind) return { title: "Not found" };
  const detail = await loadDetail(kind, params.id);
  return {
    title: detail?.title ?? "Detail",
    description: detail?.overview?.slice(0, 160),
  };
}

export default async function BrowseDetailPage({ params }: PageProps) {
  const kind = parseKind(params.type);
  if (!kind) notFound();

  const detail = await loadDetail(kind, params.id);
  const backdrop = detail?.backdropUrl ?? (detail?.backdropPath ? `https://image.tmdb.org/t/p/w1280${detail.backdropPath}` : null);
  const poster = detail?.posterUrl ?? (detail?.posterPath ? `https://image.tmdb.org/t/p/w500${detail.posterPath}` : null);
  const year = (detail?.releaseDate ?? detail?.firstAirDate ?? "").slice(0, 4);
  const playable = kind !== "anime" || Boolean(detail?.anilistId);

  return (
    <main className="pb-16">
      <section className="relative h-[45vh] min-h-[320px] w-full overflow-hidden">
        {backdrop ? (
          <Image src={backdrop} alt={detail?.title ?? "Backdrop"} fill priority sizes="100vw" className="object-cover" />
        ) : (
          <div className="h-full w-full bg-watched-card" />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-watched-dark via-watched-dark/60 to-transparent" />
      </section>

      <div className="relative mx-auto -mt-40 flex max-w-6xl flex-col gap-8 px-4 md:flex-row md:px-6 lg:px-8">
        <div className="w-44 shrink-0 overflow-hidden rounded-xl border border-watched-border bg-watched-card">
          {poster ? (
            <div className="relative aspect-[2/3]">
              <Image src={poster} alt={detail?.title ?? "Poster"} fill sizes="176px" className="object-cover" />
            </div>
          ) : (
            <div className="flex aspect-[2/3] items-center justify-center text-xs text-white/40">No poster</div>
          )}
        </div>

        <div className="flex-1 space-y-4 pt-4 md:pt-24">
          <h1 className="font-display text-3xl font-bold text-white md:text-4xl">
            {detail?.title ?? "Catalog unavailable"}
          </h1>

          <div className="flex flex-wrap items-center gap-2 text-sm text-white/60">
            {year ? <span>{year}</span> : null}
            {detail?.voteAverage ? <span>★ {detail.voteAverage.toFixed(1)}</span> : null}
            {detail?.runtime ? <span>{detail.runtime} min</span> : null}
            {detail?.numberOfSeasons ? <span>{detail.numberOfSeasons} seasons</span> : null}
            {detail?.numberOfEpisodes ? <span>{detail.numberOfEpisodes} episodes</span> : null}
            <span className="rounded-full bg-white/10 px-2 py-0.5 capitalize">{kind}</span>
          </div>

          {detail?.tagline ? <p className="italic text-white/50">{detail.tagline}</p> : null}

          <p className="max-w-3xl whitespace-pre-line leading-relaxed text-white/80">
            {detail?.overview || "No synopsis available. Set TMDB_API_KEY to load metadata."}
          </p>

          <div className="flex flex-wrap gap-3 pt-2">
            {playable ? (
              <Link
                href={`/browse/${kind}/${params.id}/watch`}
                className="rounded-lg bg-watched-red px-6 py-3 font-medium text-white transition-colors hover:bg-watched-red/90"
              >
                Play
              </Link>
            ) : null}
            <Link
              href={kind === "movie" ? "/movies" : kind === "anime" ? "/anime" : "/shows"}
              className="rounded-lg border border-watched-border px-6 py-3 text-white/80 transition-colors hover:text-white"
            >
              Back to catalog
            </Link>
          </div>
        </div>
      </div>

      {detail?.seasons && detail.seasons.length > 0 ? (
        <section className="mx-auto mt-12 max-w-6xl px-4 md:px-6 lg:px-8">
          <h2 className="mb-4 font-display text-xl font-semibold text-white">Seasons</h2>
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {detail.seasons.map((season) => (
              <li
                key={season.id}
                className="rounded-lg border border-watched-border bg-watched-card/60 p-4"
              >
                <p className="font-medium text-white">{season.name}</p>
                <p className="text-sm text-white/50">
                  {season.episodeCount} episodes
                  {season.airDate ? ` · ${season.airDate.slice(0, 4)}` : ""}
                </p>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </main>
  );
}
