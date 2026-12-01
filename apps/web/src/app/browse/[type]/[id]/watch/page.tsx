import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { auth } from "@repo/auth";
import { prisma } from "@repo/db";
import { getDemoSources } from "@/lib/demo-stream";
import { loadDetail, parseKind, toMediaTypeEnum } from "@/lib/media-detail";
import { WatchExperience } from "./watch-experience";

export const metadata: Metadata = {
  title: "Player",
};

interface PageProps {
  params: { type: string; id: string };
}

export default async function WatchPage({ params }: PageProps) {
  const kind = parseKind(params.type);
  if (!kind) notFound();

  const [detail, session] = await Promise.all([loadDetail(kind, params.id), auth()]);
  const mediaType = toMediaTypeEnum(kind);

  const history = session?.user
    ? await prisma.watchHistory.findUnique({
        where: {
          userId_mediaId_mediaType: { userId: session.user.id, mediaId: params.id, mediaType },
        },
        select: { currentTime: true, completed: true },
      })
    : null;

  const resumeFrom = history && !history.completed ? history.currentTime : 0;
  const poster = detail?.posterUrl ?? (detail?.posterPath ? `https://image.tmdb.org/t/p/w500${detail.posterPath}` : undefined);

  return (
    <WatchExperience
      mediaId={params.id}
      mediaType={mediaType}
      title={detail?.title ?? `${kind} ${params.id}`}
      poster={poster}
      sources={getDemoSources()}
      resumeFrom={resumeFrom}
      backHref={`/browse/${kind}/${params.id}`}
      canPersist={Boolean(session?.user)}
    />
  );
}
