---
type: reference
status: active
updated: 2026-12-01
tags: [reference, recon, upstream]
---

# Upstream watched.cx — recon notes

Findings from `recon-output/` (network capture, bundles, `anime-map.json`, `watched.har`). The product we are cloning. **It hosts nothing** — it aggregates.

## Stack

- Next.js 14 with React Server Components, served behind `m.voltality.xyz`
- `x-opennext: 1` header → deployed via OpenNext / Cloudflare
- Cloudflare Turnstile on registration, ddos-guard in front
- TMDB images (`image.tmdb.org`) as the catalog image source

## Endpoints observed

| Endpoint | Purpose |
|---|---|
| `/api/catalog/cam` | catalog feed payload (cursor/page based) |
| `/api/party/public` | public watch-party listing |
| `/anime-map.json` | static map of anime ids → TMDB/AniList ids and type codes |
| `/_r/track` | analytics beacon |

## Anime map type codes

```
0 = TV
1 = Movie
2 = OVA
3 = Special
4 = ONA
5 = Music
6 = Other
```

That is the AniList `format` vocabulary. Use it directly in the mapper — do not invent a parallel enum.

## Source strategy

Aggregation over four channels:

1. **Stremio addons** — user-supplied manifests, resolved by priority
2. **Debrid** — Real-Debrid / AllDebrid / Premiumize for cached torrents
3. **Direct embeds** — third-party host pages, scraped server-side
4. **IPTV** — M3U / Xtream for live channels

Mirrored in our schema as `StremioAddon`, `DebridAccount`, `IPTVSource`, `IPTVChannel`, `EPGEvent`.

## What we deliberately do differently

| Upstream | Us | Why |
|---|---|---|
| Cursor-paginated `/api/catalog/cam` | Page-based TMDB + infinite scroll | simpler, and TMDB already pages |
| Cloudflare Turnstile from day one | deferred to Sprint 4 | nothing to protect while there are no users |
| OpenNext on Cloudflare | plain Node / Vercel | no platform constraint forced on us yet |
| Anime map as a static JSON | AniList API + same format codes | no need to ship a 5 MB lookup table |

## Legal posture

Aggregator, no hosted media. Same as upstream. Any debrid or addon integration is a user-supplied credential path — the app never holds content.

Related: [[Player-and-Sources]], [[Sprint-02-Catalog-and-Player]].
