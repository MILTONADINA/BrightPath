#!/usr/bin/env python3
"""Parse the Semgrep scalar baseline without discarding provenance comments.

INV-VERIFY-001/011: the same parser serves the live ratchet and its self-test.
Keeping a second fixture-only implementation would let the production parser
regress to ``text.isdigit()`` while the self-test remained green.
"""

from pathlib import Path
import sys


def parse_scalar(text: str) -> int:
    values = [
        line.strip()
        for line in text.splitlines()
        if line.strip() and not line.lstrip().startswith("#")
    ]
    if len(values) != 1 or not values[0].isdigit():
        raise ValueError("expected exactly one numeric baseline record")
    return int(values[0])


def selftest() -> int:
    valid = [
        ("34\n", 34),
        ("85\n# detector-fix provenance\n", 85),
        ("# reviewed detector widening\n85\n# drive down only\n", 85),
    ]
    invalid = ["", "# comment only\n", "85\n86\n", "85 findings\n", "-1\n"]
    failures: list[str] = []
    for text, wanted in valid:
        try:
            actual = parse_scalar(text)
        except ValueError as error:
            failures.append(f"valid fixture rejected: {error}")
        else:
            if actual != wanted:
                failures.append(f"valid fixture parsed as {actual}, wanted {wanted}")
    for text in invalid:
        try:
            parse_scalar(text)
        except ValueError:
            pass
        else:
            failures.append(f"invalid fixture accepted: {text!r}")
    if failures:
        for failure in failures:
            print(f"FAIL selftest: {failure}")
        return 1
    print(f"PASS: semgrep baseline parser selftest ({len(valid) + len(invalid)} cases)")
    return 0


def main() -> int:
    if sys.argv[1:] == ["--selftest"]:
        return selftest()
    if len(sys.argv) != 2:
        print("Usage: semgrep-baseline.py <baseline-file>|--selftest")
        return 1
    try:
        value = parse_scalar(Path(sys.argv[1]).read_text(encoding="utf-8"))
    except (OSError, ValueError) as error:
        print(f"FAIL: cannot parse {sys.argv[1]}: {error}")
        return 1
    print(value)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
