#!/usr/bin/env python3
"""Deterministic candidate-list generators for masterpiece-loop detection.

Each class below is a bug family that produced CONFIRMED findings in past
rounds. Running these BEFORE dispatching agents replaces the expensive
open-ended discovery phase (which stalled/killed 9 broad agents in R75) with a
pre-computed candidate list a short, budgeted agent can adjudicate.

Usage:
  python3 scripts/audit-candidates.py <class> [<class> ...]
  python3 scripts/audit-candidates.py all

Classes: edge-unchecked | counters | jsonb-set | raw-sql-tenant | dto-max
Output: one candidate per line, `path:line: excerpt` — ADJUDICATION IS THE
AGENT'S JOB; presence on this list is NOT a finding.
"""

import re
import sys
import glob


def _read(fn):
    return open(fn, encoding="utf-8", errors="replace").read()


def edge_unchecked():
    """Edge functions: statements starting `await supabase...` (result discarded)
    on a write/rpc. R74 onboarding + R75 webhook class."""
    for fn in sorted(glob.glob("supabase/functions/**/*.ts", recursive=True)):
        if fn.endswith("_test.ts"):
            continue
        lines = _read(fn).splitlines()
        for i, l in enumerate(lines):
            s = l.strip()
            if not re.match(r"^await\s+(supabase|admin|supabaseAdmin|client)\b", s):
                continue
            stmt, j = s, i
            while j + 1 < len(lines) and not stmt.rstrip().endswith(";") and j - i < 25:
                j += 1
                stmt += " " + lines[j].strip()
            if re.search(r"\.(insert|update|upsert|delete|rpc)\s*\(", stmt):
                print(f"{fn}:{i + 1}: {' '.join(stmt.split())[:140]}")


def counters():
    """Backend: prisma increment/decrement (check for LEAST/GREATEST/CAS guard).
    R74 library available_copies class."""
    for fn in sorted(glob.glob("backend/src/**/*.ts", recursive=True)):
        if fn.endswith((".spec.ts", ".repo-contract.test.ts")):
            continue
        for i, l in enumerate(_read(fn).splitlines()):
            if re.search(r"\b(increment|decrement):", l):
                print(f"{fn}:{i + 1}: {l.strip()[:140]}")


def jsonb_set():
    """Backend: whole-Json-column sets in update/upsert data blocks (merge
    intended?). R59/R74/R75 metadata/settings lost-update class. High noise —
    adjudicate against other writers of the same column."""
    cols = r"(metadata|settings|features|preferences|channels|usage_limits|permission_scope)"
    for fn in sorted(glob.glob("backend/src/**/*.ts", recursive=True)):
        if fn.endswith((".spec.ts", ".repo-contract.test.ts")):
            continue
        src = _read(fn)
        if ".update(" not in src and ".upsert(" not in src:
            continue
        for i, l in enumerate(src.splitlines()):
            if re.match(rf"^\s*{cols}:\s*(?!true|undefined|null)\S", l) and "select" not in l:
                print(f"{fn}:{i + 1}: {l.strip()[:140]}")


def raw_sql_tenant():
    """Backend: $queryRaw/$executeRaw blocks with no tenant_id token. Most hits
    are legitimately non-tenant (feature_flags, pg_catalog, auth) — the list is
    for adjudication, not alarm. service_role bypasses RLS, so a real miss here
    is CRITICAL."""
    for fn in sorted(glob.glob("backend/src/**/*.ts", recursive=True)):
        if fn.endswith((".spec.ts", ".repo-contract.test.ts")):
            continue
        src = _read(fn)
        if "$queryRaw" not in src and "$executeRaw" not in src:
            continue
        lines = src.splitlines()
        for i, l in enumerate(lines):
            if not re.search(r"\$(queryRaw|executeRaw)", l):
                continue
            blk, j = [l], i
            while j + 1 < len(lines) and "\n".join(blk).count("`") < 2 and j - i < 45:
                j += 1
                blk.append(lines[j])
            stmt = "\n".join(blk).upper()
            if not re.search(r"\b(SELECT|UPDATE|INSERT|DELETE)\b", stmt):
                continue
            if "TENANT_ID" in stmt:
                continue
            print(f"{fn}:{i + 1}: {' '.join(l.split())[:120]}")


def dto_max():
    """Backend DTOs: page/limit-ish numeric fields without @Max (CLAUDE.md: max
    100/page)."""
    for fn in sorted(glob.glob("backend/src/**/*.dto.ts", recursive=True)):
        lines = _read(fn).splitlines()
        for i, l in enumerate(lines):
            m = re.match(r"\s*(limit|pageSize|page_size|perPage|per_page|take|size)\??\s*:\s*number", l)
            if not m:
                continue
            if "@Max(" not in "\n".join(lines[max(0, i - 12):i + 1]):
                print(f"{fn}:{i + 1}: ({m.group(1)}) {l.strip()[:100]}")


CLASSES = {
    "edge-unchecked": edge_unchecked,
    "counters": counters,
    "jsonb-set": jsonb_set,
    "raw-sql-tenant": raw_sql_tenant,
    "dto-max": dto_max,
}

if __name__ == "__main__":
    args = sys.argv[1:] or ["all"]
    names = list(CLASSES) if args == ["all"] else args
    for n in names:
        if n not in CLASSES:
            print(f"unknown class: {n} (valid: {', '.join(CLASSES)})", file=sys.stderr)
            sys.exit(2)
        print(f"\n===== {n} =====")
        CLASSES[n]()
