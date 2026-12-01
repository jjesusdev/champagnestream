#!/usr/bin/env python3
"""Vault integrity check for the watched-clone brain.

Enforces the contract in ADR-0008:
  1. every note has YAML frontmatter with a `type` from the allowed set
  2. every `type` note is reachable from 00-Index.md by wikilinks
  3. every wikilink resolves to a real note
  4. no duplicate note names (wikilinks resolve by basename)

Usage: python3 brain/scripts/check-vault.py [--verbose]
Exit code 0 = clean, 1 = violations found.
"""

from __future__ import annotations

import re
import sys
from collections import deque
from pathlib import Path

VAULT = Path(__file__).resolve().parent.parent
ROOT_NOTE = "00-Index"
SKIP_DIRS = {"Templates", ".obsidian", ".trash", "Attachments", "scripts"}
ALLOWED_TYPES = {"index", "state", "architecture", "sprint", "decision", "ops", "reference"}
LINK_RE = re.compile(r"!?\[\[([^\]|#]+)(?:#[^\]|]*)?(?:\|[^\]]*)?\]\]")
FENCE_RE = re.compile(r"```.*?```|~~~.*?~~~", re.DOTALL)

errors: list[str] = []
warnings: list[str] = []


def note_files() -> list[Path]:
    out = []
    for path in sorted(VAULT.rglob("*.md")):
        rel = path.relative_to(VAULT)
        if any(part in SKIP_DIRS for part in rel.parts):
            continue
        out.append(path)
    return out


def split_note(path: Path) -> tuple[dict[str, str], str]:
    text = path.read_text(encoding="utf-8")
    if not text.startswith("---"):
        return {}, text
    end = text.find("\n---", 3)
    if end == -1:
        return {}, text
    raw = text[3:end]
    body = text[end + 4 :]
    meta: dict[str, str] = {}
    for line in raw.strip().splitlines():
        if ":" in line and not line.startswith((" ", "\t", "-")):
            key, _, value = line.partition(":")
            meta[key.strip()] = value.strip()
    return meta, body


def links_in(body: str) -> set[str]:
    body = FENCE_RE.sub("", body)
    found = set()
    for match in LINK_RE.finditer(body):
        target = match.group(1).strip()
        if not target or "<" in target or "%" in target:
            continue
        found.add(target)
    return found


def main() -> int:
    verbose = "--verbose" in sys.argv
    notes = note_files()
    by_name: dict[str, Path] = {}

    for path in notes:
        rel = path.relative_to(VAULT).with_suffix("")
        name = rel.name
        if name in by_name:
            warnings.append(
                f"duplicate note name '{name}': {rel.as_posix()}.md and "
                f"{by_name[name].relative_to(VAULT).with_suffix('')}.md — wikilinks are ambiguous"
            )
        by_name[name] = path

    graph: dict[str, set[str]] = {}

    for path in notes:
        rel = path.relative_to(VAULT)
        stem = rel.with_suffix("").name
        meta, body = split_note(path)

        if not meta:
            errors.append(f"{rel}: missing frontmatter")
        else:
            ntype = meta.get("type", "")
            if ntype not in ALLOWED_TYPES:
                errors.append(f"{rel}: type '{ntype}' not in {sorted(ALLOWED_TYPES)}")
            for required in ("type", "updated") if ntype != "decision" else ("type", "date"):
                if required not in meta:
                    errors.append(f"{rel}: frontmatter missing '{required}'")

        targets = links_in(body)
        resolved: set[str] = set()
        for target in targets:
            base = target.split("/")[-1]
            if base not in by_name:
                errors.append(f"{rel}: broken wikilink [[{target}]]")
            else:
                resolved.add(base)
        graph[stem] = resolved

    if ROOT_NOTE not in graph:
        errors.append(f"root note '{ROOT_NOTE}.md' not found")
    else:
        seen = {ROOT_NOTE}
        queue = deque([ROOT_NOTE])
        while queue:
            current = queue.popleft()
            for nxt in graph.get(current, ()):  # noqa: B007
                if nxt not in seen and nxt in graph:
                    seen.add(nxt)
                    queue.append(nxt)
        for name in sorted(set(graph) - seen):
            errors.append(f"{name}.md: unreachable from {ROOT_NOTE} (no inbound path)")

    print(f"notes:    {len(notes)}")
    print(f"links:    {sum(len(v) for v in graph.values())}")
    print(f"types:    {len({split_note(p)[0].get('type') for p in notes})}")
    if warnings:
        print(f"\nwarnings ({len(warnings)}):")
        for w in warnings:
            print(f"  ! {w}")
    if errors:
        print(f"\nERRORS ({len(errors)}):")
        for err in errors:
            print(f"  x {err}")
        return 1
    if verbose:
        for name in sorted(graph):
            print(f"  ok {name}")
    print("\nvault clean")
    return 0


if __name__ == "__main__":
    sys.exit(main())
