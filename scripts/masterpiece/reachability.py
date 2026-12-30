#!/usr/bin/env python3
"""Compute which source files are reachable from a production entry point.

A file-scoped audit of every file on disk spends most of its effort on code no
user can run: an FP-rate sample came back 56% false, and 7 of 9 refutations were
"this component has no production caller" — legacy duplicates, orphaned route
chains, dialogs no capability can open. Auditing those manufactures plausible
findings at scale.

This walks the import graph from the real entry points so the sweep can be
partitioned over reachable code only. Unreachable files are not discarded: they
are reported separately as dead-code candidates, which is its own finding.

Deliberately conservative — it over-approximates reachability (a file pulled in
by any reachable importer counts) so a real file is never dropped from the audit
just because the resolver was imperfect.
"""
import json, os, re, subprocess, sys

# Resolve from this script, not the caller's cwd or one developer's checkout.
# Every worktree therefore reads and writes its own audit denominator.
ROOT = os.path.realpath(os.path.join(os.path.dirname(__file__), "..", ".."))
MANIFEST = os.path.join(ROOT, "scripts", "masterpiece", "reachable_files.json")

ENTRIES = [
    "apps/portal/src/main.tsx",
    "apps/marketing/src/app/layout.tsx",
    "apps/flutter/lib/main.dart",
    "backend/src/main.ts",
]
MIN_REACHABLE_FILES = 4500

TS_EXT = [".ts", ".tsx", ".js", ".jsx", ""]
IMPORT_RE = re.compile(
    r"""(?:^|\n)\s*(?:import|export)\s+(?:[^'"]*?\s+from\s+)?['"]([^'"]+)['"]"""
    r"""|import\(\s*['"]([^'"]+)['"]\s*\)""",
    re.M,
)
DART_RE = re.compile(r"""^\s*(?:import|export|part)\s+['"]([^'"]+)['"]""", re.M)


def resolve_ts(spec, importer):
    """Resolve a relative or alias import to a file on disk."""
    if spec.startswith("."):
        base = os.path.normpath(os.path.join(os.path.dirname(importer), spec))
    elif spec.startswith("@/"):
        # portal + marketing both alias @/ to their own src root
        top = importer.split("/src/")[0] if "/src/" in importer else None
        if not top:
            return None
        base = os.path.join(top, "src", spec[2:])
    else:
        return None  # bare package specifier: not our source
    for ext in TS_EXT:
        p = base + ext
        if os.path.isfile(os.path.join(ROOT, p)):
            return p
    for idx in ("index.ts", "index.tsx", "index.js"):
        p = os.path.join(base, idx)
        if os.path.isfile(os.path.join(ROOT, p)):
            return p
    return None


def resolve_dart(spec, importer):
    if spec.startswith("package:brightpath/"):
        return "apps/flutter/lib/" + spec[len("package:brightpath/"):]
    if spec.startswith(("dart:", "package:")):
        return None
    base = os.path.normpath(os.path.join(os.path.dirname(importer), spec))
    return base if os.path.isfile(os.path.join(ROOT, base)) else None


def source_inventory():
    """Paths git treats as source: tracked or untracked-but-not-ignored.

    Gate steps (Flutter build_runner, Xcode package resolution) write ignored
    generated files such as `*.g.dart` into the tree mid-run. Counting them made
    the denominator depend on whether a prior step had run, so the manifest
    could never match both a clean checkout and a post-build tree. Ignored
    files are not source and are never audited. Returns None only for a tree
    with no git metadata at all; a repository whose git state cannot be read
    fails closed instead of silently widening the denominator.
    """
    if not os.path.exists(os.path.join(ROOT, ".git")):
        return None
    result = subprocess.run(
        ["git", "-C", ROOT, "--git-dir", os.path.join(ROOT, ".git"),
         "--work-tree", ROOT, "ls-files", "-z", "--cached", "--others",
         "--exclude-standard"],
        stdout=subprocess.PIPE, stderr=subprocess.PIPE, check=False,
    )
    if result.returncode != 0:
        raise RuntimeError(
            "cannot read the git source inventory: "
            + result.stderr.decode("utf-8", "replace").strip()
        )
    return {
        path.decode("utf-8", "surrogateescape")
        for path in result.stdout.split(b"\0") if path
    }


def walk(entries, inventory=None):
    seen, stack = set(), list(entries)
    while stack:
        cur = stack.pop()
        if cur in seen:
            continue
        if inventory is not None and cur not in inventory:
            continue
        full = os.path.join(ROOT, cur)
        if not os.path.isfile(full):
            continue
        seen.add(cur)
        try:
            src = open(full, encoding="utf-8", errors="ignore").read()
        except OSError:
            continue
        if cur.endswith(".dart"):
            for m in DART_RE.finditer(src):
                nxt = resolve_dart(m.group(1), cur)
                if nxt:
                    stack.append(nxt)
        else:
            for m in IMPORT_RE.finditer(src):
                spec = m.group(1) or m.group(2)
                nxt = resolve_ts(spec, cur)
                if nxt:
                    stack.append(nxt)
    return seen


def production_entries():
    missing_entries = [
        entry for entry in ENTRIES
        if not os.path.isfile(os.path.join(ROOT, entry))
    ]
    if missing_entries:
        raise RuntimeError(
            "declared production entry point(s) are missing: "
            + ", ".join(missing_entries)
        )
    entries = list(ENTRIES)
    # Every edge function is independently invoked; each index.ts is an entry.
    for d in sorted(os.listdir(os.path.join(ROOT, "supabase/functions"))):
        p = f"supabase/functions/{d}/index.ts"
        if os.path.isfile(os.path.join(ROOT, p)):
            entries.append(p)
    # NestJS resolves modules by decorator metadata, not by a single import
    # chain; treat every *.module.ts as an entry so no wired module is missed.
    for dirpath, _, names in os.walk(os.path.join(ROOT, "backend/src")):
        for n in names:
            if n.endswith(".module.ts"):
                entries.append(
                    os.path.relpath(os.path.join(dirpath, n), ROOT))
    return entries


def compute_reachable():
    entries = production_entries()
    reach = walk(entries, source_inventory())
    if len(reach) < MIN_REACHABLE_FILES:
        raise RuntimeError(
            f"reachable source corpus shrank to {len(reach)} files "
            f"(floor {MIN_REACHABLE_FILES})"
        )
    print(f"entry points: {len(entries)}")
    print(f"reachable files: {len(reach)}")
    return reach


def write_manifest(reach):
    with open(MANIFEST, "w", encoding="utf-8") as output:
        json.dump(sorted(reach), output, indent=0)


def check_manifest(reach, manifest=None):
    manifest = MANIFEST if manifest is None else manifest
    try:
        with open(manifest, encoding="utf-8") as source:
            recorded = json.load(source)
    except (OSError, json.JSONDecodeError) as error:
        raise RuntimeError(f"reachable manifest cannot be read: {error}") from error
    if not isinstance(recorded, list) or any(
            not isinstance(path, str) for path in recorded):
        raise RuntimeError("reachable manifest must be an array of paths")

    expected = sorted(reach)
    if recorded != expected:
        recorded_paths = set(recorded)
        expected_paths = set(expected)
        missing = sorted(expected_paths - recorded_paths)
        extra = sorted(recorded_paths - expected_paths)
        details = [
            f"expected {len(expected)} paths but recorded {len(recorded)}",
            f"missing {len(missing)}",
            f"extra {len(extra)}",
        ]
        if missing:
            details.append(f"first missing: {missing[0]}")
        if extra:
            details.append(f"first extra: {extra[0]}")
        if not missing and not extra:
            details.append("path order or duplicate entries are noncanonical")
        raise RuntimeError(
            "reachable manifest is stale (" + "; ".join(details) + "). "
            "Regenerate it with `python3 scripts/masterpiece/reachability.py --write`."
        )
    print("reachable manifest: exact current-tree match")


def main(argv=None):
    arguments = list(sys.argv[1:] if argv is None else argv)
    if arguments not in ([], ["--write"], ["--check"]):
        raise RuntimeError("usage: reachability.py [--write|--check]")
    reach = compute_reachable()
    if arguments == ["--check"]:
        check_manifest(reach)
    else:
        write_manifest(reach)
    return reach


if __name__ == "__main__":
    main()
