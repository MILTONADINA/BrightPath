#!/usr/bin/env python3
"""INV-MONEY-002 on the Flutter surface: money is never ONLY an IEEE-754 double.

Every Semgrep rule in ``.claude/semgrep/brightpath-invariants.yml`` is
``languages: [ts]``. Passing ``apps/flutter/lib`` on the scan command line
therefore contributed zero scanned files while making the invocation read as if
the Flutter ledger were covered — and the clause's own rationale is the Flutter
ledger losing cents through ``double``. Prisma already needed its own parser
inside the ratchet for exactly this reason (``amount Float``, not
``amount: Float``); Dart needs one too.

The invariant this encodes is the one the app already implements: a ``double``
money field is a display convenience, and the EXACT value must exist beside it
as scale-2 integer minor units, parsed by
``apps/flutter/lib/features/payments/domain/fixed_scale_money.dart``. So a
``double totalAmount`` is admissible only when ``totalAmountScale2`` exists in
the same library. Deleting the scale-2 companions — leaving money as a bare
double — is the falsification, and it fails here.

Usage:
    python3 scripts/check-flutter-money-scale.py [root]
    python3 scripts/check-flutter-money-scale.py --selftest
"""

from pathlib import Path
import re
import sys

DEFAULT_ROOT = "apps/flutter/lib"
# The floor exists because an absence claim over an unwalked tree is not a pass
# (INV-VERIFY-002/012): apps/flutter/lib currently holds ~360 non-generated
# Dart files, and a relocated tree must fail rather than certify silence.
MIN_DART_FILES = 200

# The same unambiguous money roots the TypeScript rule uses. `total` and
# `salary` are deliberately absent: they match counters (totalRecords,
# totalStudents) far more often than currency.
MONEY_TOKENS = {"amount", "amounts", "price", "prices", "fee", "fees", "balance", "balances"}

DECLARATION = re.compile(r"\bdouble\s*\??\s+(_?[A-Za-z][A-Za-z0-9_]*)\b")
TOKEN = re.compile(r"[A-Z]+(?=[A-Z][a-z]|\b)|[A-Z]?[a-z]+|\d+")


def is_money_name(name: str) -> bool:
    tokens = {token.lower() for token in TOKEN.findall(name.replace("_", " "))}
    return not MONEY_TOKENS.isdisjoint(tokens)


def exact_companion(name: str) -> str:
    """`_totalAmount` and `totalAmount` share the companion `totalAmountScale2`."""
    return f"{name.lstrip('_')}Scale2"


def violations_in(source: str) -> list[tuple[int, str, str]]:
    """(line, field, companion) for each double money field with no exact twin."""
    found = []
    for number, line in enumerate(source.splitlines(), 1):
        code = line.split("//")[0]
        if "justified:" in line:
            continue
        for match in DECLARATION.finditer(code):
            name = match.group(1)
            if not is_money_name(name):
                continue
            companion = exact_companion(name)
            if re.search(rf"\b{re.escape(companion)}\b", source):
                continue
            found.append((number, name, companion))
    return found


def dart_sources(root: Path) -> list[Path]:
    return sorted(
        path
        for path in root.rglob("*.dart")
        if not path.name.endswith((".g.dart", ".freezed.dart"))
    )


SELFTEST_CASES = [
    # (source, expected violating field names)
    (
        "class Invoice {\n"
        "  final double totalAmount;\n"
        "  final int? _totalAmountScale2;\n"
        "  int get totalAmountScale2 => _totalAmountScale2 ?? 0;\n"
        "}\n",
        [],
    ),
    ("class Invoice {\n  final double totalAmount;\n}\n", ["totalAmount"]),
    ("class Invoice {\n  final double? balance;\n}\n", ["balance"]),
    ("class Line {\n  final double amount;\n  final int amountScale2;\n}\n", []),
    ("class Line {\n  final double amount; // justified: display-only mirror\n}\n", []),
    # Not money, and not a false positive.
    ("class Chart {\n  final double heightFactor;\n  final double progress;\n}\n", []),
    # A comment mentioning a double money field is not a declaration.
    ("// final double totalAmount; historical note\nclass A {}\n", []),
    # Underscored private field shares the public companion.
    ("class Invoice {\n  final double _feeAmount;\n  int feeAmountScale2 = 0;\n}\n", []),
]


def selftest() -> int:
    failures: list[str] = []
    for index, (source, expected) in enumerate(SELFTEST_CASES, 1):
        actual = [name for _, name, _ in violations_in(source)]
        if actual != expected:
            failures.append(f"case {index}: expected {expected}, got {actual}")
    if not is_money_name("totalAmount") or not is_money_name("balance"):
        failures.append("money roots are not recognised as suffixes")
    if is_money_name("studentCount"):
        failures.append("a counter was treated as money")
    if failures:
        for failure in failures:
            print(f"FAIL selftest: {failure}")
        return 1
    print(f"PASS: flutter money-scale selftest ({len(SELFTEST_CASES) + 2} cases)")
    return 0


def main() -> int:
    if sys.argv[1:] == ["--selftest"]:
        return selftest()
    root = Path(sys.argv[1] if len(sys.argv) > 1 else DEFAULT_ROOT)
    if not root.is_dir():
        print(f"FAIL: {root} is not a directory — the Flutter money check is wired to nothing.")
        return 1

    files = dart_sources(root)
    if len(files) < MIN_DART_FILES:
        print(
            f"FAIL: scanned only {len(files)} Dart files under {root} "
            f"(floor {MIN_DART_FILES}) — an empty walk is not a clean ledger."
        )
        return 1

    problems: list[str] = []
    for path in files:
        source = path.read_text(encoding="utf-8", errors="replace")
        for number, name, companion in violations_in(source):
            problems.append(
                f"       {path}:{number}: `double {name}` has no exact `{companion}`"
            )

    if problems:
        print(
            "FAIL: Flutter money must carry exact scale-2 minor units beside the "
            "double (see features/payments/domain/fixed_scale_money.dart):"
        )
        for problem in problems:
            print(problem)
        return 1

    print(f"flutter money scale-2: {len(files)} Dart files, 0 bare-double money fields")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
