#!/bin/sh
# INV-VERIFY-038-SHRINK-ONLY: the paired scalar/fingerprint transition is
# mutation-covered by scripts/tests/semgrep-gates-regression.sh.
# Semgrep custom-invariant RATCHET (2026-07-25).
#
# `.claude/semgrep/brightpath-invariants.yml` holds 6 hand-written architecture
# invariants and is named in CLAUDE.md and as check S4 in
# docs/audit/VERIFICATION.md — but originally NOTHING ran it. The CI semgrep
# job (.github/workflows/security.yml) passed only registry rulesets
# (p/typescript, p/nodejs, …) and ended in `|| true`, so the repo's own rules
# were dead weight: a rule could be broken, or a new violation introduced, and
# no gate would ever notice.
#
# The current machine state is a hard zero. Historical nonzero debt demonstrated
# why one scalar cannot establish identity: removing one finding could pay for a
# new violation elsewhere. The scalar remains only as a human-readable total;
# the gate uses
# scripts/semgrep-invariants-baseline.json as a multiset of stable fingerprints
# derived from rule + repo-relative path + source position + normalized match.
# Position churn requires a reviewed baseline update, but no old occurrence —
# even an identical short match in the same file — can pay for a new one.
#
# Prisma needs a separate zero gate below. The Semgrep rule is TypeScript-only,
# and Prisma fields use `amount Float` rather than `amount: Float`; merely
# adding backend/prisma to Semgrep's target list would still silently skip it.
# DART needs the same treatment for the same reason: every rule in the config is
# `languages: [ts]`, so `apps/flutter/lib` sat on the command line contributing
# 0 scanned files while making the invocation read as though the Flutter ledger
# — the clause's own worked example — were covered. It is now checked by
# scripts/check-flutter-money-scale.py, and the command line is DERIVED from the
# rules' own paths.include (scripts/semgrep-target-roots.py) so the two lists
# can never disagree again in either direction: a surface no rule includes can
# no longer decorate the command line, and a surface a rule DOES include reaches
# the scan with no second edit. Every derived root must then contribute scanned
# files, so an unparsable or missing target fails instead of reading as clean.
#
# Usage: sh scripts/semgrep-invariants-ratchet.sh            # gate
#        sh scripts/semgrep-invariants-ratchet.sh --update   # tighten baseline
#        sh scripts/semgrep-invariants-ratchet.sh --selftest # baseline parser
# POSIX sh, not bash: this also runs inside the Alpine-based
# returntocorp/semgrep CI container, which has no bash. No pipefail (no pipes
# whose exit status matters), no arrays, no [[ ]].
set -u

cd "$(dirname "$0")/.." || { echo "FAIL: repo root not found"; exit 1; }
BASELINE_FILE=".semgrep-baseline"
FINGERPRINT_BASELINE_FILE="scripts/semgrep-invariants-baseline.json"
ERROR_BASELINE_FILE="scripts/semgrep-errors-baseline.json"
# The engine that measured the baselines; the workflow pins the same version.
ENGINE_FILE=".semgrep-engine-version"
CONFIG=".claude/semgrep/brightpath-invariants.yml"
PRISMA_SCHEMA="backend/prisma/schema.prisma"

if [ "${1:-}" != "" ] \
    && [ "${1:-}" != "--update" ] \
    && [ "${1:-}" != "--selftest" ]; then
  echo "FAIL: unknown argument: $1"
  echo "Usage: sh $0 [--update|--selftest]"
  exit 1
fi

# R120-16 widened a detector that had been blind to 51 live `amount!:` /
# `amount?:` fields. The scalar baseline must carry provenance for that upward
# jump, but the old parser required the WHOLE file to be digits. A review note
# therefore made the gate fail, while omitting it made an 34 -> 85 reset look
# like ordinary debt. INV-VERIFY-001/011: accept comments while requiring
# exactly one numeric record, and exercise malformed/multi-total cases before
# trusting that parser in the live ratchet below.
if [ "${1:-}" = "--selftest" ]; then
  SELFTEST_STATUS=0
  python3 scripts/semgrep-baseline.py --selftest || SELFTEST_STATUS=1
  python3 scripts/semgrep-target-roots.py --selftest || SELFTEST_STATUS=1
  python3 scripts/check-flutter-money-scale.py --selftest || SELFTEST_STATUS=1
  exit "$SELFTEST_STATUS"
fi

# Maintenance mode is not a bootstrap path: it must parse the reviewed scalar
# before the identity manifest may be compared or replaced.
BASELINE_TOTAL=$(python3 scripts/semgrep-baseline.py "$BASELINE_FILE") || exit 1

OUT=$(mktemp)
trap 'rm -f "$OUT"' EXIT

# This is intentionally parsed as Prisma syntax instead of grep. Restricting
# checks to model/type fields prevents comments, generators, and datasource
# configuration from becoming false positives while covering snake_case and
# camelCase money names such as purchase_price and remainingBalance.
python3 - "$PRISMA_SCHEMA" <<'PY'
import re
import sys

schema_path = sys.argv[1]
try:
    lines = open(schema_path, encoding="utf-8").read().splitlines()
except OSError as error:
    print(f"FAIL: cannot read Prisma schema: {error}")
    raise SystemExit(2)

money_tokens = {
    "amount", "amounts",
    "price", "prices",
    "fee", "fees",
    "balance", "balances",
    "total", "totals", "subtotal", "subtotals",
    "salary", "salaries",
}
violations = []
in_data_block = False
pending_data_block = False

for line_number, raw_line in enumerate(lines, 1):
    code, _, _comment = raw_line.partition("//")
    stripped = code.strip()
    if not in_data_block:
        declaration = re.match(r"^(model|type|view)\s+\w+\b(.*)$", stripped)
        if declaration:
            pending_data_block = True
            if "{" in declaration.group(2):
                in_data_block = True
                pending_data_block = False
        elif pending_data_block and stripped == "{":
            in_data_block = True
            pending_data_block = False
        elif pending_data_block and stripped:
            # A non-comment token between a declaration and its opening brace
            # is not valid Prisma; do not let it arm a later unrelated block.
            pending_data_block = False
        continue
    if stripped == "}":
        in_data_block = False
        continue
    if not stripped or stripped.startswith("@@"):
        continue

    fields = stripped.split()
    if len(fields) < 2:
        continue
    field_name, field_type = fields[:2]
    name_tokens = {
        token.lower()
        for token in re.findall(
            r"[A-Z]+(?=[A-Z][a-z]|\b)|[A-Z]?[a-z]+|\d+",
            field_name.replace("_", " "),
        )
    }
    if money_tokens.isdisjoint(name_tokens):
        continue
    if re.fullmatch(r"Float(?:\?|\[\])?", field_type):
        violations.append((line_number, stripped))

if violations:
    print("FAIL: Prisma monetary fields must use Decimal, never Float:")
    for line_number, source in violations:
        print(f"       {schema_path}:{line_number}: {source}")
    raise SystemExit(1)
PY
PRISMA_STATUS=$?
if [ "$PRISMA_STATUS" -ne 0 ]; then
  exit "$PRISMA_STATUS"
fi

# Dart, for the same reason as Prisma: no Semgrep rule here can parse it, so a
# target on the command line proved nothing. INV-MONEY-002 names apps/flutter as
# a surface and its rationale IS the Flutter ledger losing cents to `double`.
python3 scripts/check-flutter-money-scale.py
FLUTTER_MONEY_STATUS=$?
if [ "$FLUTTER_MONEY_STATUS" -ne 0 ]; then
  exit "$FLUTTER_MONEY_STATUS"
fi

if ! command -v semgrep >/dev/null 2>&1; then
  # A skip is acceptable on a developer laptop and NEVER acceptable in CI.
  # R121: no workflow installed semgrep, so this branch was taken on every CI
  # run — gate [8] printed a clean line and scanned nothing, for as long as the
  # gate has existed. A check that silently downgrades to "not evaluated" in the
  # one environment that gates merges is indistinguishable from no check at all
  # (INV-VERIFY-007). CI must fail loudly instead.
  if [ -n "${CI:-}" ] || [ -n "${SEMGREP_REQUIRED:-}" ]; then
    echo "FAIL: semgrep is not installed, but CI/SEMGREP_REQUIRED is set." >&2
    echo "      The TypeScript invariant ratchet cannot be skipped in CI." >&2
    exit 1
  fi
  echo "SKIP: semgrep not installed (pip install semgrep) — TypeScript invariant ratchet not evaluated"
  exit 0
fi

# Parsers differ between engine releases, so a baseline means something only
# for the engine that measured it (CI 1.172.0 reported 30 parse errors that a
# later engine does not). Refuse any other engine by name instead of comparing.
RECORDED_ENGINE=$(cat "$ENGINE_FILE" 2>/dev/null)
RUNNING_ENGINE=$(SEMGREP_ENABLE_VERSION_CHECK=0 semgrep --version 2>/dev/null)
if [ -z "$RECORDED_ENGINE" ] || [ "$RUNNING_ENGINE" != "$RECORDED_ENGINE" ]; then
  echo "FAIL: semgrep engine is ${RUNNING_ENGINE:-unknown}, but the baselines were measured with ${RECORDED_ENGINE:-no recorded version} ($ENGINE_FILE)."
  echo "      Install that version, or change it in one reviewed commit together with the pins in .github/workflows/."
  exit 1
fi

# Capture semgrep's exit status. Exit 0 = clean, 1 = findings; anything else
# (config error, crash, OOM) means the scan did NOT happen. Previously the
# status was discarded, so a broken rule file produced an empty/absent result
# set that read as "0 findings" — BELOW the baseline, which this script would
# then report as an improvement and invite you to tighten. A scan that did not
# run must never look like a clean scan.
# This is a local-config scan; a network version check adds no signal and can
# turn an otherwise valid offline gate into a timeout or CA-store failure.
SEMGREP_TARGETS=$(python3 scripts/semgrep-target-roots.py "$CONFIG") || exit 1
echo "semgrep targets (derived from paths.include): $SEMGREP_TARGETS"

# Word splitting on $SEMGREP_TARGETS is intended: POSIX sh has no arrays, and
# every root is a repo-relative path with no spaces (asserted by the deriver).
# The two exact exclusions are generated Supabase type maps, not executable
# client code. Semgrep's TypeScript parser rejects generated keys such as
# `abstract` and collapses thousands of valid declarations into one
# PartialParsing error. Their database contract is checked from the canonical
# Prisma/migration sources; every hand-authored portal file remains in this
# scan and any parser error there is rejected by check-semgrep-errors.py.
# shellcheck disable=SC2086
# SEC-039: the shared host produced three 5-second rule/file timeouts. Give
# the unchanged corpus/rules more time and bound worker concurrency; scan-error
# accounting still requires zero and the timeout-threshold is not relaxed.
semgrep scan --disable-version-check --no-git-ignore --jobs=3 --timeout=30 --config "$CONFIG" \
  $SEMGREP_TARGETS \
  --exclude apps/portal/src/integrations/supabase/types.ts \
  --exclude apps/portal/src/types/database.types.ts \
  --metrics=off --quiet --json >"$OUT" 2>/dev/null
SEMGREP_STATUS=$?
if [ "$SEMGREP_STATUS" -ne 0 ] && [ "$SEMGREP_STATUS" -ne 1 ]; then
  echo "FAIL: semgrep exited $SEMGREP_STATUS — the scan did not run, so its"
  echo "      result cannot be compared against the baseline."
  echo "      Reproduce: semgrep scan --disable-version-check --config $CONFIG backend/src --metrics=off"
  exit 1
fi

# A floor PER ROOT, not just in aggregate. `apps/flutter/lib` rode this command
# line for the life of the gate while every rule was `languages: [ts]`, and the
# 6,305 files from the TypeScript surfaces kept the aggregate MIN_TARGETS floor
# satisfied the whole time — one healthy tree concealing a sibling that
# contributed nothing is exactly the aggregate-walk hole INV-VERIFY-002 names.
# A root that no rule can parse, or a tree that moved, must fail loudly rather
# than make the invocation read as covered.
if ! python3 scripts/semgrep-target-roots.py --assert-scanned "$OUT" $SEMGREP_TARGETS; then
  exit 1
fi

# A parser error means the scan is incomplete. Keep scan-error accounting
# separate from finding accounting and pinned at zero, so a new parse gap or
# timeout can never make an unread source file look clean.
if ! python3 scripts/check-semgrep-errors.py "$OUT" "$ERROR_BASELINE_FILE"; then
  exit 1
fi

python3 - \
  "$OUT" \
  "$BASELINE_FILE" \
  "$FINGERPRINT_BASELINE_FILE" \
  "${1:-}" \
  "$BASELINE_TOTAL" <<'PY'
from collections import Counter
import hashlib
import json
import pathlib
import re
import sys

from scripts.shrink_only_ratchet import (
    publish_prepared_bundle,
    read_existing_snapshot,
)

(
    report_path,
    baseline_path,
    fingerprint_baseline_path,
    mode,
    baseline_text,
) = sys.argv[1:]
repo_root = pathlib.Path.cwd().resolve()
algorithm = "sha256-v2:rule-null-posix-path-null-line-col-null-collapsed-match"

scalar_snapshot = read_existing_snapshot(pathlib.Path(baseline_path))
fingerprint_snapshot = read_existing_snapshot(
    pathlib.Path(fingerprint_baseline_path)
)
snapshot_scalar_records = [
    line.strip()
    for line in scalar_snapshot.contents.decode("utf-8").splitlines()
    if line.strip() and not line.lstrip().startswith("#")
]
if snapshot_scalar_records != [baseline_text]:
    print(
        "FAIL: scalar baseline changed between the shell parser and the "
        "identity publication snapshot."
    )
    raise SystemExit(1)

try:
    report = json.loads(pathlib.Path(report_path).read_text(encoding="utf-8"))
except (OSError, json.JSONDecodeError) as error:
    print(f"FAIL: semgrep produced no parseable JSON: {error}")
    raise SystemExit(1)

results = report.get("results")
errors = report.get("errors")
if not isinstance(results, list) or not isinstance(errors, list):
    print(
        "FAIL: semgrep JSON has no results[] or errors[] array — "
        "the scan is incomplete."
    )
    raise SystemExit(1)

# A FLOOR on how much was actually scanned.
#
# Every other tree-walking gate in this repo pins a minimum, because a walk
# that covers nothing reports zero findings and the ratchet reads that as
# compliance. This one delegated its walk to a SUBPROCESS, so the regex-based
# meta-check could not see the omission either: a bad --include, a moved tree
# or a config typo would have printed "PASS (improved)".
MIN_TARGETS = 2000
scanned = report.get("paths", {}).get("scanned")
if not isinstance(scanned, list):
    print(
        "FAIL: semgrep JSON has no paths.scanned[] — cannot tell what was "
        "scanned, so zero findings prove nothing."
    )
    raise SystemExit(1)
if len(scanned) < MIN_TARGETS:
    print(
        f"FAIL: semgrep scanned only {len(scanned)} targets "
        f"(expected >= {MIN_TARGETS}) — a shrunken walk reports 0 findings "
        "for the wrong reason."
    )
    raise SystemExit(1)

def rule_id(result):
    value = result.get("check_id", "")
    return value.rsplit(".", 1)[-1]

def finding_identity(result):
    rule = rule_id(result)
    raw_path = result.get("path")
    if not rule or not isinstance(raw_path, str):
        raise ValueError("finding has no check_id or path")

    normalized_path = pathlib.PurePosixPath(raw_path.replace("\\", "/"))
    if normalized_path.is_absolute() or ".." in normalized_path.parts:
        raise ValueError(f"finding path is outside the repository: {raw_path}")
    path = normalized_path.as_posix()
    source_path = (repo_root / pathlib.Path(*normalized_path.parts)).resolve()
    try:
        source_path.relative_to(repo_root)
    except ValueError as error:
        raise ValueError(f"finding path escapes the repository: {raw_path}") from error

    try:
        source_lines = source_path.read_text(encoding="utf-8").splitlines(
            keepends=True
        )
        start_line = result["start"]["line"]
        start_col = result["start"]["col"]
        end_line = result["end"]["line"]
        end_col = result["end"]["col"]
    except (OSError, KeyError, TypeError) as error:
        raise ValueError(f"cannot read matched source for {path}") from error
    if (
        not all(
            isinstance(value, int)
            for value in (start_line, start_col, end_line, end_col)
        )
        or start_line < 1
        or end_line < start_line
        or end_line > len(source_lines)
        or start_col < 1
        or end_col < 1
        or start_col > len(source_lines[start_line - 1]) + 1
        or end_col > len(source_lines[end_line - 1]) + 1
        or (start_line == end_line and end_col <= start_col)
    ):
        raise ValueError(f"invalid match span for {path}")

    if start_line == end_line:
        matched_source = source_lines[start_line - 1][start_col - 1:end_col - 1]
    else:
        matched_source = "".join(
            [
                source_lines[start_line - 1][start_col - 1:],
                *source_lines[start_line:end_line - 1],
                source_lines[end_line - 1][:end_col - 1],
            ]
        )
    normalized_source = re.sub(r"\s+", " ", matched_source).strip()
    if not normalized_source:
        raise ValueError(f"matched source is empty for {path}")

    source_hash = hashlib.sha256(normalized_source.encode()).hexdigest()
    fingerprint = hashlib.sha256(
        f"{rule}\0{path}\0{start_line}:{start_col}\0{normalized_source}".encode()
    ).hexdigest()
    return {
        "fingerprint": fingerprint,
        "rule": rule,
        "path": path,
        "line": start_line,
        "col": start_col,
        "source_sha256": source_hash,
    }

try:
    findings = [finding_identity(result) for result in results]
except ValueError as error:
    print(f"FAIL: cannot fingerprint Semgrep results: {error}")
    raise SystemExit(1)

current = Counter(finding["fingerprint"] for finding in findings)
current_metadata = {
    finding["fingerprint"]: {
        key: finding[key]
        for key in ("fingerprint", "rule", "path", "line", "col", "source_sha256")
    }
    for finding in findings
}

try:
    manifest = json.loads(
        fingerprint_snapshot.contents.decode("utf-8")
    )
except (UnicodeDecodeError, json.JSONDecodeError) as error:
    print(f"FAIL: cannot read fingerprint baseline: {error}")
    raise SystemExit(1)

if (
    not isinstance(manifest, dict)
    or manifest.get("version") != 1
    or manifest.get("algorithm") != algorithm
    or not isinstance(manifest.get("entries"), list)
):
    print(f"FAIL: unsupported fingerprint manifest: {fingerprint_baseline_path}")
    raise SystemExit(1)

baseline = Counter()
for index, entry in enumerate(manifest["entries"], 1):
    if not isinstance(entry, dict):
        print(f"FAIL: invalid fingerprint manifest entry {index}.")
        raise SystemExit(1)
    fingerprint = entry.get("fingerprint")
    count = entry.get("count")
    if (
        not isinstance(fingerprint, str)
        or re.fullmatch(r"[0-9a-f]{64}", fingerprint) is None
        or not isinstance(count, int)
        or isinstance(count, bool)
        or count <= 0
        or fingerprint in baseline
    ):
        print(f"FAIL: invalid fingerprint manifest entry {index}.")
        raise SystemExit(1)
    baseline[fingerprint] = count

baseline_total = sum(baseline.values())
if manifest.get("total") != baseline_total:
    print(
        f"FAIL: fingerprint manifest total {manifest.get('total')} "
        f"does not match its entries ({baseline_total})."
    )
    raise SystemExit(1)
if int(baseline_text) != baseline_total:
    print(
        f"FAIL: scalar baseline {baseline_text} does not match fingerprint "
        f"manifest total {baseline_total}."
    )
    raise SystemExit(1)

print(
    f"semgrep invariants: {sum(current.values())} findings / "
    f"{len(current)} fingerprints "
    f"(baseline {baseline_total} / {len(baseline)})"
)

new_fingerprints = current - baseline
if new_fingerprints:
    print(
        "FAIL: custom invariant findings contain new fingerprints; "
        "removed findings cannot offset them:"
    )
    seen = Counter()
    shown = 0
    for finding in findings:
        fingerprint = finding["fingerprint"]
        seen[fingerprint] += 1
        if seen[fingerprint] <= baseline[fingerprint] or shown >= 40:
            continue
        print(
            "       ",
            finding["rule"],
            f"{finding['path']}:{finding['line']}",
            f"fingerprint={fingerprint[:12]}",
        )
        shown += 1
    raise SystemExit(1)

improved = bool(baseline - current)
if mode == "--update":
    if not improved:
        print(
            f"fingerprint baseline unchanged "
            f"({sum(current.values())} findings, {len(current)} fingerprints)"
        )
        raise SystemExit(0)

    entries = []
    for fingerprint in sorted(current):
        entry = current_metadata[fingerprint]
        entry["count"] = current[fingerprint]
        entries.append(entry)
    next_manifest = {
        "version": 1,
        "algorithm": algorithm,
        "total": sum(current.values()),
        "entries": entries,
    }
    # The existing scalar and identity baselines were both parsed and cross-
    # checked above. Only now, after proving a strict identity-subset shrink,
    # may maintenance mode replace them.
    existing_lines = pathlib.Path(baseline_path).read_text(
        encoding="utf-8"
    ).splitlines()
    comments = [line for line in existing_lines if line.lstrip().startswith("#")]
    scalar = f"{sum(current.values())}\n"
    if comments:
        scalar += "\n".join(comments) + "\n"
    try:
        publish_prepared_bundle([
            (
                fingerprint_snapshot,
                (json.dumps(next_manifest, indent=2, sort_keys=True) + "\n").encode("utf-8"),
            ),
            (scalar_snapshot, scalar.encode("utf-8")),
        ])
    except (OSError, ValueError) as error:
        print(f"FAIL: {error}")
        raise SystemExit(1)
    print(
        f"fingerprint baseline tightened "
        f"({sum(current.values())} findings, {len(current)} fingerprints)"
    )
    raise SystemExit(0)

if improved:
    print(
        "PASS (improved — tighten with: "
        "sh scripts/semgrep-invariants-ratchet.sh --update)"
    )
else:
    print("PASS")
PY
