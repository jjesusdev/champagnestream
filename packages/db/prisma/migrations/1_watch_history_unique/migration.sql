-- DropIndex
DROP INDEX "WatchHistory_userId_mediaId_mediaType_idx";

-- CreateIndex
CREATE UNIQUE INDEX "WatchHistory_userId_mediaId_mediaType_key" ON "WatchHistory"("userId", "mediaId", "mediaType");

