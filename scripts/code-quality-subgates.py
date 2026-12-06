#!/usr/bin/env python3
"""Fail-closed implementations for the dedicated code-quality workflow jobs.

The local CI mirror has equivalent checks, but the named GitHub jobs are also
required branch-protection checks.  They therefore need their own non-vacuity
proofs instead of treating a missing checkout subtree as "zero violations".

Usage:
    python3 scripts/code-quality-subgates.py god-files
    python3 scripts/code-quality-subgates.py unbounded-queries
    python3 scripts/code-quality-subgates.py unbounded-queries --selftest
"""

from __future__ import annotations

from dataclasses import dataclass
import os
from pathlib import Path
import re
import sys
import tempfile
from typing import Iterable


REPO_ROOT = Path(os.environ.get("BRIGHTPATH_GATE_ROOT", ".")).resolve()


class GateFailure(RuntimeError):
    """A deterministic policy or non-vacuity failure."""


def _sources(root: Path, suffixes: tuple[str, ...]) -> list[Path]:
    if not root.is_dir():
        raise GateFailure(f"required source tree is missing: {root}")
    return sorted(path for path in root.rglob("*") if path.is_file() and path.name.endswith(suffixes))


def _require_floor(label: str, files: list[Path], minimum: int) -> None:
    if len(files) < minimum:
        raise GateFailure(
            f"{label}: scanned only {len(files)} files (floor {minimum}); "
            "an absent or shrunken tree is not a pass"
        )


PORTAL_GENERATED = {
    "types/database.types.ts",
    "integrations/supabase/types.ts",
}


@dataclass(frozen=True)
class FileClass:
    label: str
    files: list[Path]
    minimum: int
    limit: int


def source_has_controller_decorator(source: str) -> bool:
    """Identify a live Nest route owner by syntax, never by its filename."""
    return re.search(r"@\s*Controller\s*\(", _mask_non_code(source)) is not None


def backend_controller_sources(backend: Path) -> list[Path]:
    """Return every production TypeScript file containing @Controller(...)."""
    return [
        path
        for path in _sources(backend, (".ts",))
        if not path.name.endswith((".spec.ts", ".test.ts", ".d.ts"))
        and source_has_controller_decorator(
            path.read_text(encoding="utf-8", errors="replace")
        )
    ]


def god_file_classes(repo_root: Path = REPO_ROOT) -> list[FileClass]:
    backend = repo_root / "backend/src"
    portal = repo_root / "apps/portal/src"
    flutter = repo_root / "apps/flutter/lib"

    services = [
        path for path in _sources(backend, (".service.ts",))
        if not path.name.endswith((".spec.ts", ".test.ts"))
    ]
    controllers = backend_controller_sources(backend)
    portal_files = []
    for path in _sources(portal, ("",)):
        relative = path.relative_to(portal).as_posix()
        if ".test." in path.name or ".spec." in path.name:
            continue
        if "tests" in path.relative_to(portal).parts:
            continue
        if relative in PORTAL_GENERATED:
            continue
        portal_files.append(path)
    flutter_files = []
    for path in _sources(flutter, ("",)):
        relative = path.relative_to(flutter).as_posix()
        if path.name.endswith(".g.dart"):
            continue
        if relative.startswith("l10n/app_localizations"):
            continue
        flutter_files.append(path)

    return [
        FileClass("backend services", services, 200, 200),
        FileClass("backend controllers", controllers, 150, 150),
        FileClass("portal source", portal_files, 500, 300),
        FileClass("Flutter source", flutter_files, 200, 200),
    ]


def check_god_files(repo_root: Path = REPO_ROOT) -> tuple[int, list[str]]:
    classes = god_file_classes(repo_root)
    violations: list[str] = []
    total = 0
    for file_class in classes:
        _require_floor(file_class.label, file_class.files, file_class.minimum)
        total += len(file_class.files)
        for path in file_class.files:
            # Match `wc -l`, the historical source of these caps.
            lines = path.read_text(encoding="utf-8", errors="replace").count("\n")
            if lines > file_class.limit:
                violations.append(
                    f"{path.relative_to(repo_root)}: {lines} lines "
                    f"(limit {file_class.limit})"
                )
    return total, violations


def _mask_non_code(source: str) -> str:
    """Replace comments and string bodies with spaces while preserving offsets."""
    out = list(source)
    i = 0
    state = "code"
    quote = ""
    regex_char_class = False
    while i < len(source):
        char = source[i]
        nxt = source[i + 1] if i + 1 < len(source) else ""
        if state == "code":
            if char == "/" and nxt == "/":
                out[i] = out[i + 1] = " "
                i += 2
                state = "line-comment"
                continue
            if char == "/" and nxt == "*":
                out[i] = out[i + 1] = " "
                i += 2
                state = "block-comment"
                continue
            if char == "/":
                # JavaScript regular-expression literals may contain quotes,
                # comment-shaped text and braces.  Recognise the expression
                # positions in which `/` starts a regex rather than division.
                prefix = source[:i].rstrip()
                previous = prefix[-1:] if prefix else ""
                keyword = re.search(r"(?:^|\b)(?:return|case|throw|yield)\s*$", prefix)
                if not prefix or previous in "=(:,[!&|?{};" or keyword or prefix.endswith("=>"):
                    out[i] = " "
                    i += 1
                    state = "regex"
                    regex_char_class = False
                    continue
            if char in ("'", '"', "`"):
                quote = char
                out[i] = " "
                i += 1
                state = "string"
                continue
        elif state == "line-comment":
            if char == "\n":
                state = "code"
            else:
                out[i] = " "
        elif state == "block-comment":
            if char == "*" and nxt == "/":
                out[i] = out[i + 1] = " "
                i += 2
                state = "code"
                continue
            if char != "\n":
                out[i] = " "
        elif state == "regex":
            if char == "\\":
                out[i] = " "
                if i + 1 < len(source):
                    if source[i + 1] != "\n":
                        out[i + 1] = " "
                    i += 2
                    continue
            if char == "[":
                regex_char_class = True
            elif char == "]":
                regex_char_class = False
            elif char == "/" and not regex_char_class:
                out[i] = " "
                state = "code"
            elif char != "\n":
                out[i] = " "
        else:
            if char == "\\":
                out[i] = " "
                if i + 1 < len(source):
                    if source[i + 1] != "\n":
                        out[i + 1] = " "
                    i += 2
                    continue
            elif char == quote:
                out[i] = " "
                state = "code"
            elif char != "\n":
                out[i] = " "
        i += 1
    if state in ("block-comment", "string", "regex"):
        raise GateFailure("unterminated comment or string while parsing TypeScript")
    return "".join(out)


def _matching_brace(masked: str, start: int) -> int:
    depth = 0
    for index in range(start, len(masked)):
        if masked[index] == "{":
            depth += 1
        elif masked[index] == "}":
            depth -= 1
            if depth == 0:
                return index
    return -1


def _has_top_level_take(masked_body: str) -> bool:
    depth = 0
    index = 0
    while index < len(masked_body):
        char = masked_body[index]
        if char == "{":
            depth += 1
        elif char == "}":
            depth -= 1
        elif depth == 1 and (char.isalpha() or char in "_$"):
            match = re.match(r"[A-Za-z_$][A-Za-z0-9_$]*", masked_body[index:])
            assert match is not None
            token = match.group(0)
            if token == "take":
                tail = masked_body[index + len(token):]
                if re.match(r"\s*[:,}]", tail):
                    return True
            index += len(token)
            continue
        index += 1
    return False


def unbounded_find_many(source: str) -> tuple[int, list[int]]:
    """Return (all findMany calls inspected, violating source lines)."""
    masked = _mask_non_code(source)
    calls = 0
    violations: list[int] = []
    for match in re.finditer(r"\.findMany\s*\(", masked):
        calls += 1
        paren_start = match.end() - 1
        depth = 1
        paren_end = -1
        for index in range(paren_start + 1, len(masked)):
            if masked[index] == "(":
                depth += 1
            elif masked[index] == ")":
                depth -= 1
                if depth == 0:
                    paren_end = index
                    break
        line = source.count("\n", 0, match.start()) + 1
        raw_call = source[paren_start:paren_end + 1 if paren_end >= 0 else len(source)]
        if "prisma-scan-allow-unbounded" in raw_call:
            continue
        if paren_end < 0:
            violations.append(line)
            continue
        argument = masked[paren_start + 1:paren_end].lstrip()
        if not argument.startswith("{"):
            violations.append(line)
            continue
        brace_start = masked.find("{", paren_start + 1, paren_end)
        brace_end = _matching_brace(masked, brace_start)
        if brace_end < 0 or brace_end > paren_end:
            violations.append(line)
            continue
        if not _has_top_level_take(masked[brace_start:brace_end + 1]):
            violations.append(line)
    return calls, violations


def check_unbounded_queries(
    repo_root: Path = REPO_ROOT,
    minimum_files: int = 400,
    minimum_calls: int = 600,
) -> tuple[int, int, list[str]]:
    backend = repo_root / "backend/src"
    files = [
        path for path in _sources(backend, (".ts",))
        if not path.name.endswith((".spec.ts", ".test.ts"))
    ]
    _require_floor("backend TypeScript", files, minimum_files)
    calls = 0
    violations: list[str] = []
    for path in files:
        source = path.read_text(encoding="utf-8", errors="replace")
        inspected, lines = unbounded_find_many(source)
        calls += inspected
        violations.extend(f"{path.relative_to(repo_root)}:{line}" for line in lines)
    if calls < minimum_calls:
        raise GateFailure(
            f"Prisma findMany corpus: inspected only {calls} calls "
            f"(floor {minimum_calls}); absence was not proven possible"
        )
    return len(files), calls, violations


# INV-VERIFY-001: the unbounded-queries detector must be observed failing.
# Each case is (name, {relative path: source}, expected outcome) written into a
# throwaway backend tree.  The outcome is "accept", "reject" (one violation
# line per listed number) or "gate-failure" (the scan refuses to certify).
UNBOUNDED_SELFTEST_CASES: list[tuple[str, dict[str, str] | None, object]] = [
    # --- hostile: every rule the checker enforces must reject ---
    ("empty object, no take", {"a.ts": "db.rows.findMany({});\n"}, [1]),
    ("no argument at all", {"a.ts": "db.rows.findMany();\n"}, [1]),
    ("variable argument", {"a.ts": "const args = {};\ndb.rows.findMany(args);\n"}, [2]),
    ("spread-only argument", {"a.ts": "db.rows.findMany({ ...args });\n"}, [1]),
    ("take only inside nested include",
     {"a.ts": "db.rows.findMany({\n  where: { a: 1 },\n  include: { kids: { take: 5 } },\n});\n"}, [1]),
    ("take only in a comment", {"a.ts": "db.rows.findMany({ where: {} /* take: 10 */ });\n"}, [1]),
    ("take only in a string", {"a.ts": "db.rows.findMany({ where: { note: 'take: 10' } });\n"}, [1]),
    ("take-prefixed key is not take", {"a.ts": "db.rows.findMany({ taken: 10 });\n"}, [1]),
    ("whitespace before paren", {"a.ts": "db.rows.findMany ({ where: {} });\n"}, [1]),
    ("marker outside the call does not exempt it",
     {"a.ts": "// prisma-scan-allow-unbounded\ndb.rows.findMany({ where: {} });\n"}, [2]),
    ("unterminated call", {"a.ts": "db.rows.findMany({ take: 1 }\n"}, [1]),
    ("one bad call among good ones",
     {"a.ts": "db.a.findMany({ take: 1 });\ndb.b.findMany({ where: {} });\ndb.c.findMany({ take: 2 });\n"}, [2]),
    ("unterminated string refuses to certify", {"a.ts": "const s = 'oops;\ndb.rows.findMany({ take: 1 });\n"},
     "gate-failure"),
    ("file floor: shrunken tree", {"a.ts": "db.rows.findMany({ take: 1 });\n"}, "gate-failure"),
    ("call floor: no findMany inspected", {"a.ts": "export const x = 1;\n"}, "gate-failure"),
    ("missing backend tree", None, "gate-failure"),
    # --- clean: the checker must accept ---
    ("top-level take", {"a.ts": "db.rows.findMany({ where: { a: 1 }, take: 10 });\n"}, "accept"),
    ("shorthand take", {"a.ts": "const take = 5;\ndb.rows.findMany({ where: {}, take });\n"}, "accept"),
    ("multi-line with nested take too",
     {"a.ts": "db.rows.findMany({\n  include: { kids: { take: 2 } },\n  take: 50,\n  skip: 0,\n});\n"},
     "accept"),
    ("marker inside the call", {"a.ts": "db.rows.findMany({ where: {} /* prisma-scan-allow-unbounded */ });\n"},
     "accept"),
    ("regex literal with braces and quotes",
     {"a.ts": "const re = /[{'\"]/;\ndb.rows.findMany({ take: 3, where: { k: re } });\n"}, "accept"),
    ("findMany text in comment and string is not a call",
     {"a.ts": "// db.x.findMany({})\nconst s = 'db.y.findMany({})';\ndb.rows.findMany({ take: 1 });\n"},
     "accept"),
    ("spec files are out of scope",
     {"a.ts": "db.rows.findMany({ take: 1 });\n", "a.spec.ts": "db.rows.findMany({});\n"}, "accept"),
]


# Floors per case: the file-floor case keeps the production file floor; every
# other case lowers it to the synthetic tree so the rule under test is isolated
# (the call floor stays at 1, so a tree with zero findMany calls still fails).
SELFTEST_FLOORS = {"file floor: shrunken tree": (400, 1)}


def _selftest_outcome(files: dict[str, str] | None, name: str) -> object:
    with tempfile.TemporaryDirectory(prefix="g62-unbounded-") as tmp:
        root = Path(tmp)
        backend = root / "backend/src"
        if files is not None:
            backend.mkdir(parents=True)
            for relative, source in files.items():
                (backend / relative).write_text(source, encoding="utf-8")
        minimum_files, minimum_calls = SELFTEST_FLOORS.get(name, (1, 1))
        try:
            _, _, violations = check_unbounded_queries(root, minimum_files, minimum_calls)
        except GateFailure:
            return "gate-failure"
    if not violations:
        return "accept"
    return [int(item.rsplit(":", 1)[1]) for item in violations]


def unbounded_selftest() -> int:
    failures: list[str] = []
    kinds = {"reject": 0, "accept": 0}
    for name, files, expected in UNBOUNDED_SELFTEST_CASES:
        kinds["accept" if expected == "accept" else "reject"] += 1
        actual = _selftest_outcome(files, name)
        if actual != expected:
            failures.append(f"{name}: expected {expected}, got {actual}")
    if kinds["reject"] < 16 or kinds["accept"] < 7:
        failures.append(f"selftest table shrank: {kinds}")
    if failures:
        for failure in failures:
            print(f"FAIL selftest: {failure}")
        return 1
    print(
        f"PASS: unbounded-queries selftest ({kinds['reject']} hostile rejected, "
        f"{kinds['accept']} clean accepted)"
    )
    return 0


def _print_violations(header: str, violations: Iterable[str]) -> int:
    items = list(violations)
    if not items:
        return 0
    print(f"FAIL: {header}")
    for item in items:
        print(f"  {item}")
    return 1


def main(argv: list[str]) -> int:
    if argv == ["god-files"]:
        try:
            total, violations = check_god_files()
        except (GateFailure, OSError) as error:
            print(f"FAIL: {error}")
            return 1
        if _print_violations("god-file line limits exceeded", violations):
            return 1
        print(f"PASS: {total} source files scanned with four per-tree floors")
        return 0
    if argv == ["unbounded-queries", "--selftest"]:
        return unbounded_selftest()
    if argv == ["unbounded-queries"]:
        try:
            files, calls, violations = check_unbounded_queries()
        except (GateFailure, OSError) as error:
            print(f"FAIL: {error}")
            return 1
        if _print_violations("unbounded findMany queries (no top-level `take`)", violations):
            return 1
        print(f"PASS: {files} backend files, {calls} findMany calls, zero unbounded")
        return 0
    print("Usage: code-quality-subgates.py {god-files|unbounded-queries [--selftest]}")
    return 2


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))
