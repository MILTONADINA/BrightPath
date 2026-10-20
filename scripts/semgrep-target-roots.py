#!/usr/bin/env python3
"""Derive Semgrep's target roots from the invariant rules' own ``paths.include``.

The command line and the rule file used to be maintained independently, and
they disagreed in BOTH directions at once:

* ``apps/flutter/lib`` was passed on the command line while every rule in the
  file is ``languages: [ts]``. Semgrep collects targets per rule, so not one
  ``.dart`` byte was ever parsed — the argument made the invocation READ as if
  the Flutter money surface were covered while contributing 0 scanned files.
  (Dart money is covered by ``scripts/check-flutter-money-scale.py`` instead,
  the same way Prisma needs its own parser inside the ratchet.)
* ``supabase/functions`` was on no rule's ``include`` AND not on the command
  line, so widening either one alone would still have scanned nothing.

Both are the same defect: two independent lists that must agree, with nothing
checking that they do. So one is now DERIVED from the other. A root reaches the
command line exactly when some rule claims to cover it, and the ratchet then
asserts that every derived root actually contributed scanned files.

Usage:
    python3 scripts/semgrep-target-roots.py <config.yml>
    python3 scripts/semgrep-target-roots.py --assert-scanned <report.json> <root>...
    python3 scripts/semgrep-target-roots.py --selftest
"""

from __future__ import annotations

from pathlib import Path
import json
import re
import sys

GLOB_CHARS = "*?["
QUOTED = re.compile(r"""["']([^"']+)["']""")

# Measured from the rule-filtered Semgrep report, not from filesystem totals.
# Each root has its own ratchet so a large sibling cannot conceal a shrunken or
# misconfigured surface. Floors sit below the 2026-08-25 counts
# (marketing=22, portal=2774, prisma=2, backend=3703, edge=469).
ROOT_SCAN_FLOORS = {
    "apps/marketing/src": 15,
    "apps/portal/src": 2500,
    "backend/prisma": 2,
    "backend/src": 3000,
    "supabase/functions": 350,
}


def _indent(line: str) -> int:
    return len(line) - len(line.lstrip())


def include_entries(text: str) -> list[str]:
    """Every ``paths.include`` entry, in document order, flow or block style."""
    lines = text.splitlines()
    entries: list[str] = []
    index = 0
    while index < len(lines):
        line = lines[index]
        stripped = line.strip()
        if stripped.startswith("#") or not re.fullmatch(r"paths:\s*", stripped):
            index += 1
            continue
        paths_indent = _indent(line)
        index += 1
        # Everything more-indented than `paths:` belongs to that mapping.
        while index < len(lines):
            inner = lines[index]
            if inner.strip() and _indent(inner) <= paths_indent:
                break
            inner_stripped = inner.strip()
            if inner_stripped.startswith("#") or not inner_stripped.startswith("include:"):
                index += 1
                continue
            include_indent = _indent(inner)
            flow = inner_stripped[len("include:") :].strip()
            if flow:
                entries.extend(match.group(1) for match in QUOTED.finditer(flow))
                index += 1
                continue
            index += 1
            while index < len(lines):
                item = lines[index]
                if item.strip() and _indent(item) <= include_indent:
                    break
                item_stripped = item.strip()
                if item_stripped.startswith("- "):
                    value = item_stripped[2:].strip()
                    match = QUOTED.fullmatch(value)
                    entries.append(match.group(1) if match else value)
                index += 1
    return entries


def glob_root(entry: str) -> str:
    """The literal directory prefix of a path pattern.

    ``backend/src/**/*.service.ts`` is a claim about ``backend/src``; handing
    the pattern itself to Semgrep as a target would scan one glob, not a tree.
    """
    parts = []
    for part in entry.split("/"):
        if any(char in part for char in GLOB_CHARS):
            break
        parts.append(part)
    return "/".join(parts).rstrip("/")


def target_roots(text: str) -> list[str]:
    """Deduplicated, non-nested target roots, sorted for a stable command line."""
    roots = {glob_root(entry) for entry in include_entries(text)}
    roots.discard("")
    minimal = sorted(
        root
        for root in roots
        if not any(other != root and root.startswith(f"{other}/") for other in roots)
    )
    return minimal


def unscanned_roots(roots: list[str], scanned: list[str]) -> list[str]:
    """Roots that contributed no scanned file.

    The aggregate ``MIN_TARGETS`` floor cannot see this: one healthy tree keeps
    the total above the floor while a sibling contributes nothing, which is how
    ``apps/flutter/lib`` stayed on the command line, unparsable, for the life of
    the gate.
    """
    return [
        root
        for root in roots
        if not any(path == root or path.startswith(f"{root}/") for path in scanned)
    ]


def underscanned_roots(
    roots: list[str],
    scanned: list[str],
    floors: dict[str, int] | None = None,
) -> list[tuple[str, int, int]]:
    """Return each root whose own scanned count is below its floor."""
    effective_floors = ROOT_SCAN_FLOORS if floors is None else floors
    failures = []
    for root in roots:
        seen = sum(
            1
            for path in scanned
            if path == root or path.startswith(f"{root}/")
        )
        floor = effective_floors.get(root, 1)
        if seen < floor:
            failures.append((root, seen, floor))
    return failures


SELFTEST_CONFIG = """
rules:
  - id: flow-style
    paths:
      include: ["apps/portal/src", "apps/marketing/src"]
      exclude: ["*.test.*", "**/tests/**"]
  - id: block-style
    paths:
      # a comment inside the mapping
      include:
        - "backend/src/**/*.service.ts"
        - backend/prisma
      exclude:
        - "*.spec.ts"
  - id: nested-root
    paths:
      include: ["apps/portal/src/lib"]
"""


def selftest() -> int:
    failures: list[str] = []

    roots = target_roots(SELFTEST_CONFIG)
    if roots != ["apps/marketing/src", "apps/portal/src", "backend/prisma", "backend/src"]:
        failures.append(f"unexpected roots: {roots}")

    entries = include_entries(SELFTEST_CONFIG)
    if "*.test.*" in entries or "*.spec.ts" in entries:
        failures.append("exclude entries leaked into the target list")
    if "backend/src/**/*.service.ts" not in entries:
        failures.append("block-style include entries were not collected")

    if glob_root("backend/src/**/*.controller.ts") != "backend/src":
        failures.append("glob_root did not reduce a ** pattern to its literal prefix")
    if glob_root("supabase/functions") != "supabase/functions":
        failures.append("glob_root mangled a plain directory")

    if target_roots("rules:\n  - id: none\n") != []:
        failures.append("a config with no include produced roots")

    # A rule that adds a surface must reach the command line with no second edit.
    widened = SELFTEST_CONFIG + '  - id: edge\n    paths:\n      include: ["supabase/functions"]\n'
    if "supabase/functions" not in target_roots(widened):
        failures.append("a newly included surface did not reach the target list")

    scanned = ["backend/src/a.ts", "apps/portal/src/b.tsx"]
    if unscanned_roots(["backend/src", "apps/portal/src"], scanned):
        failures.append("a covered root was reported unscanned")
    if unscanned_roots(["apps/flutter/lib"], scanned) != ["apps/flutter/lib"]:
        failures.append("a root that contributed nothing was not reported")
    # An aggregate count would pass here; a per-root floor must not.
    if unscanned_roots(["backend/src", "apps/flutter/lib"], scanned) != ["apps/flutter/lib"]:
        failures.append("a healthy sibling concealed an unscanned root")
    # A prefix that is not a path boundary is not coverage.
    if unscanned_roots(["backend/srcx"], scanned) != ["backend/srcx"]:
        failures.append("a non-boundary prefix was treated as coverage")
    numeric_shortfalls = underscanned_roots(
        ["backend/src", "apps/portal/src"],
        ["backend/src/a.ts", "backend/src/b.ts", "apps/portal/src/a.tsx"],
        {"backend/src": 2, "apps/portal/src": 2},
    )
    if numeric_shortfalls != [("apps/portal/src", 1, 2)]:
        failures.append(
            f"a shrunken nonempty root escaped its numeric floor: {numeric_shortfalls}"
        )

    if failures:
        for failure in failures:
            print(f"FAIL selftest: {failure}")
        return 1
    print("PASS: semgrep target-root derivation selftest (12 cases)")
    return 0


def assert_scanned(report_path: str, roots: list[str]) -> int:
    if not roots:
        print("FAIL: --assert-scanned was given no roots to verify.")
        return 1
    try:
        report = json.loads(Path(report_path).read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as error:
        print(f"FAIL: cannot read the Semgrep report {report_path}: {error}")
        return 1
    scanned = report.get("paths", {}).get("scanned")
    if not isinstance(scanned, list):
        print(
            "FAIL: the Semgrep report has no paths.scanned[] — what was walked "
            "cannot be established, so zero findings prove nothing."
        )
        return 1
    shortfalls = underscanned_roots(roots, scanned)
    if shortfalls:
        print(
            "FAIL: Semgrep's per-root scan floor failed; a healthy sibling "
            "cannot absorb a missing or shrunken surface:"
        )
        for root, seen, floor in shortfalls:
            print(f"  {root}: scanned {seen}, floor {floor}")
        return 1
    counts = {
        root: sum(
            1
            for path in scanned
            if path == root or path.startswith(f"{root}/")
        )
        for root in roots
    }
    print(
        "semgrep roots scanned: "
        + ", ".join(f"{root}={counts[root]}" for root in sorted(roots))
    )
    return 0


def main() -> int:
    if sys.argv[1:] == ["--selftest"]:
        return selftest()
    if len(sys.argv) > 2 and sys.argv[1] == "--assert-scanned":
        return assert_scanned(sys.argv[2], sys.argv[3:])
    if len(sys.argv) != 2:
        print(
            "Usage: semgrep-target-roots.py <config.yml>"
            " | --assert-scanned <report.json> <root>... | --selftest"
        )
        return 1
    config = Path(sys.argv[1])
    try:
        text = config.read_text(encoding="utf-8")
    except OSError as error:
        print(f"FAIL: cannot read {config}: {error}")
        return 1

    roots = target_roots(text)
    if not roots:
        print(
            f"FAIL: no paths.include entry in {config} — the rules claim to cover "
            "nothing, so an empty scan would report 0 findings for the wrong reason."
        )
        return 1
    missing = [root for root in roots if not Path(root).exists()]
    if missing:
        print(
            "FAIL: rules include path(s) that do not exist: "
            + ", ".join(missing)
            + ". A rule scoped to a missing tree can never fire."
        )
        return 1
    print(" ".join(roots))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
