---
type: decision
adr: 8
status: accepted
date: 2026-12-01
tags: [adr, process, obsidian]
---

# ADR-0008 — Native-only Obsidian vault as the project brain

## Context
Work happens in sessions that start cold: an agent (or a human) opens the repo with no memory of why anything is the way it is. The expensive knowledge is not the code — it is the traps (toolchain pins, the offline-migrated baseline, the portable Postgres recipe, the `declaration: false` fix). Rediscovering those costs hours. They must be written down where the *next* session will look, in a format a machine can query and a human can read.

## Decision
A first-class Obsidian vault at `watched-clone/brain/`, committed to the repo, using **native Obsidian features only**:

- **Wikilinks** as the graph, so backlinks reveal what a change touches.
- **Typed frontmatter** (`type`, `status`, `sprint`, `adr`, `updated`) — the query substrate.
- **Bases** (`.base`) for live tables over those properties; no Dataview plugin required.
- **Canvas** for the one-page picture.
- **Templates core plugin** for new ADRs and sprints — installed by default, no download.
- **`AGENTS.md` at the project root** as the machine entry point, pointing at [[01-Session-State]].

## Consequences
- Zero plugin installs: the vault is fully functional when cloned. Community plugins would break that promise on a fresh machine.
- The vault is versioned with the code, so a branch carries its own reasoning.
- Discipline is required: [[01-Session-State]] is rewritten each session and a decision gets an ADR the day it is made. A vault that drifts is worse than no vault.
- `scripts/check-vault.py` enforces the contract: frontmatter present, `type` in the allowed set, every wikilink resolves, every note reachable from [[00-Index]]. Run it before committing.

## Rejected
- **Dataview-dependent dashboards** — one plugin install between the next session and the data.
- **`/docs` markdown next to the code** — no links, no graph, no properties; a graveyard of stale READMEs.
- **Notion / Confluence** — outside the repo, outside the branch, unreadable by an agent without an API key.
- **A vault per sprint** — fragments the graph exactly where continuity matters.
