#!/usr/bin/env python3
"""G1.5 stale-example check (run from the repository root).

Every stale client-access / role-authority example in editable, non-historical
docs must sit within 15 lines below a `SUPERSEDED (preflight G1.5` marker.
Files under audit/architecture/product/release are excluded (history, bound or
canonical sources; see docs/release/G1_5_SUPERSEDED_EXAMPLES.md), and so is a file
whose first 15 lines hold a banner declaration: a blockquote line whose first word
(optionally bold) is SUPERSEDED, HISTORICAL, RETIRED or ARCHIVED, in any case.
A passing mention of those words (a title, a sentence) does not exclude a file.
"""
import pathlib, re, sys

PAT = re.compile(r"supabase\.(from|rpc|channel|storage|functions\.invoke)\(|tenant_id from header"
                 r"|RolesGuard \+ @Roles|hooks \+ `@/lib/api`|\.from\(\"students\"\)")
EXCL = re.compile(r"^docs/(audit|architecture|product|release)/|/ADR/")
BANNER = re.compile(r"(?im)^[ \t]*>[ \t]*(?:\*\*)?[ \t]*(?:superseded|historical|retired|archived)\b")
MARK = "SUPERSEDED (preflight G1.5"
bad = []
for p in sorted(pathlib.Path("docs").rglob("*.md")):
    rel = p.as_posix()
    if EXCL.search(rel):
        continue
    lines = p.read_text(encoding="utf-8").splitlines()
    if BANNER.search("\n".join(lines[:15])):
        continue
    last = None
    for n, line in enumerate(lines, 1):
        if MARK in line:
            last = n
        if PAT.search(line) and MARK not in line and not (last and n - last <= 15):
            bad.append(f"{rel}:{n}: {line.strip()[:120]}")
print("\n".join(bad))
print(f"G1.5 unmarked stale examples: {len(bad)}")
sys.exit(1 if bad else 0)
