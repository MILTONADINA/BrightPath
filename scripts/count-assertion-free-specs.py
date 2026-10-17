#!/usr/bin/env python3
"""Count assertion-free catch blocks with corpus and detector floors."""

from __future__ import annotations

import re
import sys
from pathlib import Path


ASSERTION_FREE_CATCH = re.compile(
    r"catch\s*(?:\([^)]*\))?\s*\{\s*"
    r"(?://[^\n]*\s*|/\*(?:[^*]|\*(?!/))*\*/\s*)*"
    r"\}"
)


def count_source(source: str) -> int:
    return len(ASSERTION_FREE_CATCH.findall(source))


def scan(root: Path) -> tuple[int, int]:
    files = 0
    blocks = 0
    for spec in root.rglob("*.spec.ts"):
        files += 1
        blocks += count_source(spec.read_text(encoding="utf-8", errors="replace"))
    return files, blocks


def selftest() -> int:
    cases = (
        ("catch (_) {}", 1),
        ("catch (error) { /* expected to throw */ }", 1),
        ("catch { // expected\n }", 1),
        ("catch (error) { expect(error).toBeDefined(); }", 0),
        ("try { work(); } finally {}", 0),
    )
    failures = [
        (source, expected, count_source(source))
        for source, expected in cases
        if count_source(source) != expected
    ]
    if failures:
        for source, expected, actual in failures:
            print(
                f"FAIL: detector classified {source!r} as {actual}, expected {expected}",
                file=sys.stderr,
            )
        return 1
    print("PASS: assertion-free detector selftest (3 positive, 2 negative shapes)")
    return 0


def main() -> int:
    if sys.argv[1:] == ["--selftest"]:
        return selftest()
    if len(sys.argv) != 4:
        print(
            "usage: count-assertion-free-specs.py <root> <minimum-files> <minimum-blocks>",
            file=sys.stderr,
        )
        return 2
    root = Path(sys.argv[1])
    try:
        minimum_files = int(sys.argv[2])
        minimum_blocks = int(sys.argv[3])
    except ValueError:
        print("FAIL: assertion-free floors must be integers", file=sys.stderr)
        return 2
    files, blocks = scan(root)
    if files < minimum_files:
        print(
            f"FAIL: scanned only {files} backend spec files (floor {minimum_files})",
            file=sys.stderr,
        )
        return 1
    if blocks < minimum_blocks:
        print(
            f"FAIL: detector found only {blocks} assertion-free blocks "
            f"(floor {minimum_blocks}); the pattern may be blind",
            file=sys.stderr,
        )
        return 1
    print(blocks)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
