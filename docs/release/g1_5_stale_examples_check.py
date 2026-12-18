#!/usr/bin/env python3
"""G1.5 stale-example check (run from the repository root).

Every stale client-access / role-authority example in editable, non-historical
docs must sit within 15 lines below a `SUPERSEDED (preflight G1.5` marker.
Files under audit/architecture/product/release are excluded (history, bound or
canonical sources; see docs/release/G1_5_SUPERSEDED_EXAMPLES.md).
Outside docs/ the agent, app, backend, native and package Markdown (AGENTS.md,
CLAUDE.md, .claude/agents, apps/**, backend/**, ...) is scanned too; in a git work
tree only tracked and untracked non-ignored files count, and vendored, generated
and nested-worktree folders (PRUNE) never do.
"""
import os, pathlib, re, subprocess, sys

PAT = re.compile(r"supabase\.(from|rpc|channel|storage|functions\.invoke)\(|tenant_id from header"
                 r"|RolesGuard \+ @Roles|hooks \+ `@/lib/api`|\.from\(\"students\"\)")
EXCL = re.compile(r"^docs/(audit|architecture|product|release)/|/ADR/")
BANNER = re.compile(r"(?i)supersed|historical|retired|archiv")
MARK = "SUPERSEDED (preflight G1.5"
bad = []
PRUNE = {".git", "node_modules", "worktrees", ".dart_tool", "build", "dist",
         "coverage", ".next", ".vercel", "Pods", ".pnpm-store", "test-results"}


def markdown_files():
    """Inside a git work tree: tracked plus untracked, non-ignored files, so local
    tool clones, caches and other ignored copies never decide the result.
    Elsewhere (a bare fixture tree): a walk that skips PRUNE folders."""
    git = subprocess.run(["git", "ls-files", "-z", "-co", "--exclude-standard", "--", "*.md"],
                         capture_output=True)
    if git.returncode == 0:
        found = [pathlib.Path(n) for n in git.stdout.decode("utf-8").split("\0") if n]
    else:
        found = []
        for top, dirs, files in os.walk("."):
            dirs[:] = [d for d in dirs if d not in PRUNE]
            found += [pathlib.Path(os.path.relpath(pathlib.Path(top, f))) for f in files if f.endswith(".md")]
    return sorted(p for p in found if not PRUNE.intersection(p.parts) and p.is_file())


for p in markdown_files():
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
