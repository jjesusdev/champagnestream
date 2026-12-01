---
type: architecture
status: active
updated: 2026-12-01
tags: [architecture, database, prisma]
---

# Data model

Source of truth: `packages/db/prisma/schema.prisma`. 15 models, 7 enums, PostgreSQL. This note is the *why*; the schema is the *what*.

## Models by domain

### Identity
| Model | Purpose | Key constraints |
|---|---|---|
| `User` | Account, `passwordHash` for credentials, `role`, `plan` | `email` unique |
| `Account` | OAuth provider links (NextAuth adapter) | `@@unique([provider, providerAccountId])` |
| `Session` | Adapter sessions — **unused**, JWT strategy is active | `sessionToken` unique |
| `VerificationToken` | Email verification / magic links | `@@unique([identifier, token])` |

### Preferences
| Model | Purpose |
|---|---|
| `UserSettings` | One row per user: theme, language, subtitle styling, autoplay, quality cap, data saver |

`UserSettings` is created with the user in `registerUser()`, not lazily. Avoids null-checks everywhere downstream.

### Library
| Model | Purpose | Key constraints |
|---|---|---|
| `Favorite` | Media bookmark | `@@unique([userId, mediaId, mediaType])` |
| `WatchHistory` | Progress + resume | **unique** on `[userId, mediaId, mediaType]`, indexed on `watchedAt` |

`WatchHistory` carries both `progress` (0..1 float, for UI bars) and `currentTime`/`duration` (seconds, for resume). Both are written; they serve different consumers.

The composite `[userId, mediaId, mediaType]` became **unique** so progress can be a single `upsert` instead of find-then-write. Migration `1_watch_history_unique` drops the plain index and creates the unique one.

### Sources
| Model | Purpose |
|---|---|
| `DebridAccount` | Real-Debrid / AllDebrid / Premiumize tokens, one per type per user |
| `StremioAddon` | Manifest URL, `priority` for resolution order, `isEnabled` |
| `IPTVSource` | M3U or Xtream, optional per-user or global, `epgUrl`, `lastSync` |
| `IPTVChannel` | Parsed channel: `tvgId`, `streamUrl`, `referrer`, `userAgent`, `sortOrder` |
| `EPGEvent` | Programme window: `startTime`/`endTime`, `season`/`episode`, `category` |

`IPTVChannel.referrer` and `.userAgent` exist because many IPTV streams reject requests without them. That is a real-world constraint baked into the schema.

### Watch party
| Model | Purpose |
|---|---|
| `Party` | `hostId`, `mediaId`, `currentTime`, `isPlaying`, `isPublic`, `maxUsers`, optional `password` |
| `PartyParticipant` | Membership, `isSynced` flag, `leftAt` |

`Party` stores playback position rather than broadcasting deltas — a late joiner syncs from a single read.

## Enums

| Enum | Values |
|---|---|
| `Role` | `USER`, `MODERATOR`, `ADMIN` |
| `Plan` | `FREE`, `PREMIUM` |
| `DebridType` | `REAL_DEBRID`, `ALLDEBRID`, `PREMIUMIZE` |
| `MediaType` | `MOVIE`, `TV`, `ANIME` |
| `Theme` | `LIGHT`, `DARK`, `SYSTEM` |
| `Quality` | `AUTO`, `UHD_4K`, `HD_1080P`, `HD_720P`, `SD` |
| `IPTVSourceType` | `M3U`, `XTREAM` |

`Quality` was originally `FOUR_K`/`1080P`; renamed to `UHD_4K`/`HD_1080P`/`HD_720P`/`SD` so it sorts and reads consistently. Any code that persisted the old literals is stale.

## Migrations

- `prisma/migrations/0_init/migration.sql` — 379 lines, generated offline via `prisma migrate diff --from-empty --to-schema-datamodel` because no database was available at authoring time.
- `prisma/migrations/1_watch_history_unique/migration.sql` — drop index, create unique index on `WatchHistory`.
- `migration_lock.toml` declares `postgresql`.
- Later deltas are generated with `migrate diff --from-schema-datasource --to-schema-datamodel` against the live DB, then applied with `migrate deploy`.
- This baseline was later **applied for real** to PostgreSQL 19 and the schema verified by seeding. See [[Sprint-01-Foundation]].

Rule: from now on, migrations are generated with `prisma migrate dev --name <thing>`, never by hand-editing `0_init`.

## Known gaps

- No `Media` table. Catalog metadata is fetched live from TMDB and not persisted. Deliberate for now — caching metadata is a Sprint 3 concern when the worker exists.
- No soft deletes anywhere. `IPTVChannel.isActive` and `IPTVSource.isEnabled` are the closest thing.
- `Party` has no `endedAt`. Cleanup will be a scheduled job, not a column.

See also: [[Auth-Flow]], [[ADR-0005-prisma-postgres]].
