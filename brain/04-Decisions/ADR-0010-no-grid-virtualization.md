---
type: decision
adr: 10
status: accepted
date: 2026-12-01
tags: [adr, catalog, performance]
---

# ADR-0010 — Infinite scroll without grid virtualization

## Context
Sprint 2 planned `@tanstack/react-virtual` for the catalog grids, on the assumption that a catalog page grows to hundreds of cards. Two facts broke that assumption during implementation:

1. The grids live inside different scroll contexts. `/home` wraps content in `main.overflow-y-auto`; `/movies`, `/shows` and `/anime` scroll the window. A virtualizer needs `getScrollElement()` to point at the element that actually scrolls, and the value differs per route.
2. Row virtualization needs a column count. The grid is CSS-responsive (`2 → 3 → 4 → 6 → 7` columns across breakpoints), so the component would have to replicate the media-query table in JavaScript and watch a `ResizeObserver` to keep it in sync with the CSS it is trying to mirror.

Both are solvable. Neither is worth it: the actual page is 24 cards per request, and a user scrolling ten pages holds ~240 cards — a count browsers layout without complaint. The cost of the virtualizer was a class of bugs (measured width vs. CSS width, scroll-container mismatch, spacer height drift) that only appear in production scroll positions.

## Decision
`InfiniteGrid` paginates with `useInfiniteQuery` plus an `IntersectionObserver` sentinel at `rootMargin: 600px`. Page 1 arrives from the RSC render and seeds the query as `initialData`, so the first screen costs zero client requests. `@tanstack/react-virtual` is not a dependency.

## Consequences
- No column-count logic in JavaScript. The grid stays a single Tailwind class string, and the breakpoints live where they already lived.
- Works identically in a nested scroller and on window scroll, because `rootMargin` against the nearest scrolling ancestor is what the observer already computes.
- The tradeoff is DOM size: after ~15 pages the grid holds ~360 `<article>` poster cards. When that becomes measurable, virtualization can return *with* an explicit `scrollElement` prop and a column count derived from `getComputedStyle(grid).gridTemplateColumns` instead of a hardcoded breakpoint table — which is the same information the browser already computed.
- Multiple `GetNextPageParam` calls collapse into one in-flight request (`isFetchingNextPage` guard), so the sentinel cannot double-fetch while the observer fires on every scroll tick.

## Rejected
- **Row-chunked virtualization now** — premature. Ships the bug class described above to solve a problem 24 cards per page does not have.
- **Windowed virtualization via `window` scroll only** — breaks `/home`, which scrolls inside `main`.
- **Infinite scroll without the sentinel (button only)** — measurably worse UX for a browsing surface; the button stays as an accessibility fallback, not the primary path.
