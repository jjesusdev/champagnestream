import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { Episode } from "@repo/catalog";
import { loadDetail, loadSeasonEpisodes, parseKind } from "@/lib/media-detail";

interface PageProps {
  params: { type: string; id: string };
  searchParams: { season?: string };
}

const TMDB_IMAGE = "https://image.tmdb.org/t/p";

function posterOf(detail: { posterUrl?: string | null; posterPath: string | null } | null) {
  if (!detail) return null;
  return detail.posterUrl ?? (detail.posterPath ? `${TMDB_IMAGE}/w500${detail.posterPath}` : null);
}

function backdropOf(detail: { backdropUrl?: string | null; backdropPath: string | null } | null) {
  if (!detail) return null;
  return detail.backdropUrl ?? (detail.backdropPath ? `${TMDB_IMAGE}/w1280${detail.backdropPath}` : null);
}

function stillOf(episode: Episode) {
  if (episode.stillUrl) return episode.stillUrl;
  return episode.stillPath ? `${TMDB_IMAGE}/w300${episode.stillPath}` : null;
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

export default async function BrowseDetailPage({ params, searchParams }: PageProps) {
  const kind = parseKind(params.type);
  if (!kind) notFound();

  const detail = await loadDetail(kind, params.id);

  // Season selection is a URL state: ?season=2. Default to the first real season,
  // which is 1 for almost everything (season 0 is TMDB's "Specials" bucket).
  const requestedSeason = Number.parseInt(searchParams.season ?? "", 10);
  const seasons = detail?.seasons ?? [];
  const defaultSeason =
    seasons.find((season) => season.seasonNumber !== 0)?.seasonNumber ?? 1;
  const activeSeason = Number.isFinite(requestedSeason) ? requestedSeason : defaultSeason;

  const episodes =
    kind === "tv"
      ? await loadSeasonEpisodes(params.id, activeSeason)
      : detail?.episodes ?? [];

  const trailer = detail?.videos?.find(
    (video) => video.site === "YouTube" && (video.type === "Trailer" || video.type === "Teaser")
  );

  const backdrop = backdropOf(detail);
  const poster = posterOf(detail);
  const year = (detail?.releaseDate ?? detail?.firstAirDate ?? "").slice(0, 4);
  const cast = detail?.credits?.cast?.slice(0, 12) ?? [];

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
            <Link
              href={`/browse/${kind}/${params.id}/watch`}
              className="rounded-lg bg-watched-red px-6 py-3 font-medium text-white transition-colors hover:bg-watched-red/90"
            >
              Play
            </Link>
            <Link
              href={kind === "movie" ? "/movies" : kind === "anime" ? "/anime" : "/shows"}
              className="rounded-lg border border-watched-border px-6 py-3 text-white/80 transition-colors hover:text-white"
            >
              Back to catalog
            </Link>
          </div>
        </div>
      </div>

      {trailer ? (
        <section className="mx-auto mt-12 max-w-6xl px-4 md:px-6 lg:px-8">
          <h2 className="mb-4 font-display text-xl font-semibold text-white">Trailer</h2>
          <div className="aspect-video w-full overflow-hidden rounded-xl border border-watched-border bg-black">
            <iframe
              src={`https://www.youtube-nocookie.com/embed/${trailer.key}?rel=0`}
              title={`${detail?.title ?? "Title"} trailer`}
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
              loading="lazy"
              className="h-full w-full"
            />
          </div>
        </section>
      ) : null}

      {cast.length > 0 ? (
        <section className="mx-auto mt-12 max-w-6xl px-4 md:px-6 lg:px-8">
          <h2 className="mb-4 font-display text-xl font-semibold text-white">Cast</h2>
          <ul className="flex gap-4 overflow-x-auto pb-2">
            {cast.map((member) => (
              <li key={`${member.id}-${member.character}`} className="w-28 shrink-0">
                <div className="relative aspect-[2/3] overflow-hidden rounded-lg border border-watched-border bg-watched-card">
                  {member.profilePath ? (
                    <Image
                      src={`${TMDB_IMAGE}/w185${member.profilePath}`}
                      alt={member.name}
                      fill
                      sizes="112px"
                      className="object-cover"
                    />
                  ) : (
                    <div className="flex h-full items-center justify-center text-[10px] text-white/30">No photo</div>
                  )}
                </div>
                <p className="mt-2 truncate text-sm text-white">{member.name}</p>
                <p className="truncate text-xs text-white/50">{member.character}</p>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {episodes.length > 0 ? (
        <section className="mx-auto mt-12 max-w-6xl px-4 md:px-6 lg:px-8">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display text-xl font-semibold text-white">
              {kind === "anime" ? "Streaming episodes" : `Episodes · Season ${activeSeason}`}
            </h2>
            {kind === "anime" ? <span className="text-xs text-white/40">via AniList</span> : null}
          </div>

          {kind === "tv" && seasons.length > 1 ? (
            <nav className="mb-4 flex flex-wrap gap-2" aria-label="Seasons">
              {seasons.map((season) => {
                const active = season.seasonNumber === activeSeason;
                return (
                  <Link
                    key={season.id}
                    href={`/browse/tv/${params.id}?season=${season.seasonNumber}`}
                    className={
                      active
                        ? "rounded-full bg-watched-red px-3 py-1 text-sm font-medium text-white"
                        : "rounded-full border border-watched-border px-3 py-1 text-sm text-white/60 transition-colors hover:text-white"
                    }
                    aria-current={active ? "page" : undefined}
                  >
                    {season.name}
                  </Link>
                );
              })}
            </nav>
          ) : null}

          <ul className="divide-y divide-watched-border overflow-hidden rounded-xl border border-watched-border bg-watched-card/40">
            {episodes.map((episode) => {
              const still = stillOf(episode);
              return (
                <li key={`${episode.seasonNumber}-${episode.episodeNumber}-${episode.id}`} className="flex gap-4 p-4">
                  <div className="relative aspect-video w-40 shrink-0 overflow-hidden rounded-lg bg-black/40">
                    {still ? (
                      <Image
                        src={still}
                        alt={episode.name}
                        fill
                        sizes="160px"
                        className="object-cover"
                        // AniList thumbnails come from arbitrary streaming CDNs
                        // (Crunchyroll, HIDIVE, YouTube). Not worth an allowlist
                        // entry per provider for a 300px still.
                        unoptimized
                      />
                    ) : (
                      <div className="flex h-full items-center justify-center text-[10px] text-white/30">
                        No still
                      </div>
                    )}
                  </div>
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-baseline gap-2">
                      <span className="text-sm font-semibold text-watched-red">
                        E{episode.episodeNumber}
                      </span>
                      <h3 className="truncate font-medium text-white">{episode.name}</h3>
                    </div>
                    <p className="text-xs text-white/40">
                      {episode.airDate ? episode.airDate.slice(0, 10) : "Air date unknown"}
                      {episode.runtime ? ` · ${episode.runtime} min` : ""}
                    </p>
                    {episode.overview ? (
                      <p className="line-clamp-2 text-sm text-white/60">{episode.overview}</p>
                    ) : null}
                  </div>
                  <div className="flex shrink-0 items-center">
                    {episode.url ? (
                      <a
                        href={episode.url}
                        target="_blank"
                        rel="noreferrer noopener"
                        className="rounded-md border border-watched-border px-3 py-1.5 text-xs text-white/70 transition-colors hover:text-white"
                      >
                        Official stream
                      </a>
                    ) : (
                      <Link
                        href={`/browse/${kind}/${params.id}/watch`}
                        className="rounded-md border border-watched-border px-3 py-1.5 text-xs text-white/70 transition-colors hover:text-white"
                      >
                        Play
                      </Link>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      ) : kind === "tv" ? (
        <section className="mx-auto mt-12 max-w-6xl px-4 md:px-6 lg:px-8">
          <h2 className="mb-2 font-display text-xl font-semibold text-white">Episodes</h2>
          <p className="text-sm text-white/50">
            No episode data for season {activeSeason}. Set TMDB_API_KEY to load the full episode list.
          </p>
        </section>
      ) : null}
    </main>
  );
}
