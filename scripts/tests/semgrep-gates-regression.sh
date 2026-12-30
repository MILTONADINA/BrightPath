#!/bin/sh
# Regression coverage for the custom-invariant and registry Semgrep ratchets.
# Run with: sh scripts/tests/semgrep-gates-regression.sh
set -u

REPO_ROOT=$(cd "$(dirname "$0")/../.." && pwd)
TEST_ROOT=$(mktemp -d)
FAILURES=0

cleanup() {
  rm -rf "$TEST_ROOT"
}
trap cleanup EXIT

pass() {
  printf 'PASS: %s\n' "$1"
}

fail() {
  printf 'FAIL: %s\n' "$1" >&2
  FAILURES=$((FAILURES + 1))
}

make_semgrep_report() {
  report_path=$1
  float_count=$2
  supabase_count=$3
  console_count=$4
  replacement_path=${5:-}
  python3 - \
    "$report_path" \
    "$FIXTURE_REPO" \
    "$float_count" \
    "$supabase_count" \
    "$console_count" \
    "$replacement_path" <<'PY'
import json
import pathlib
import sys

(
    report_path,
    fixture_repo,
    float_count,
    supabase_count,
    console_count,
    replacement_path,
) = sys.argv[1:]
fixture_repo = pathlib.Path(fixture_repo)
results = []

def add(rule, count, path_prefix, source_template, matched_source):
    for index in range(int(count)):
        finding_path = f"{path_prefix}/fixture-{index}.ts"
        if rule == "brightpath-no-float-money" and index == int(count) - 1 and replacement_path:
            finding_path = replacement_path
        source = source_template.format(index=index)
        source_path = fixture_repo / finding_path
        source_path.parent.mkdir(parents=True, exist_ok=True)
        source_path.write_text(source, encoding="utf-8")
        start_offset = source.index(matched_source)
        end_offset = start_offset + len(matched_source)
        results.append({
            "check_id": rule,
            "path": finding_path,
            "start": {"line": 1, "col": start_offset + 1, "offset": start_offset},
            "end": {"line": 1, "col": end_offset + 1, "offset": end_offset},
            "extra": {"severity": "ERROR"},
        })

add(
    "brightpath-no-float-money",
    float_count,
    "backend/src",
    "export type Money{index} = {{ amount: number; }};\n",
    "amount: number",
)
add(
    "brightpath-no-supabase-from-in-clients",
    supabase_count,
    "apps/portal/src",
    'const result{index} = supabase.from("fixture");\n',
    'supabase.from("fixture")',
)
add(
    "brightpath-no-unguarded-console-log",
    console_count,
    "apps/portal/src/console",
    'console.log("fixture-{index}");\n',
    'console.log("fixture-0")',
)
# The ratchet now floors `paths.scanned` — a walk that covers nothing reports
# zero findings, and the ratchet used to read that as compliance. Every fake
# report must therefore look like a real, complete scan; the deliberately-empty
# case below is asserted separately.
# The ratchet also floors each ROOT separately (one healthy tree must not
# conceal a sibling that contributed nothing), so a "complete scan" fixture has
# to look complete on every root the rules include.
scanned = [f"backend/src/scanned-{i}.ts" for i in range(3000)]
scanned += [f"apps/portal/src/scanned-{i}.ts" for i in range(2500)]
scanned += [f"apps/marketing/src/scanned-{i}.ts" for i in range(15)]
scanned += ["backend/prisma/schema.prisma", "backend/prisma/applied-ddl.sql"]
scanned += [f"supabase/functions/scanned-{i}.ts" for i in range(350)]
with open(report_path, "w", encoding="utf-8") as handle:
    json.dump(
        {"results": results, "errors": [], "paths": {"scanned": scanned}},
        handle,
    )
PY
}

make_fingerprint_manifest() {
  report_path=$1
  manifest_path=$2
  python3 - "$report_path" "$FIXTURE_REPO" "$manifest_path" <<'PY'
from collections import Counter
import hashlib
import json
import pathlib
import re
import sys

report_path, fixture_repo, manifest_path = sys.argv[1:]
fixture_repo = pathlib.Path(fixture_repo)
report = json.loads(pathlib.Path(report_path).read_text(encoding="utf-8"))
fingerprints = Counter()
metadata = {}

for result in report["results"]:
    rule = result["check_id"].rsplit(".", 1)[-1]
    path = pathlib.PurePosixPath(result["path"]).as_posix()
    source_lines = (fixture_repo / path).read_text(
        encoding="utf-8"
    ).splitlines(keepends=True)
    start, end = result["start"], result["end"]
    if start["line"] == end["line"]:
        matched = source_lines[start["line"] - 1][start["col"] - 1:end["col"] - 1]
    else:
        matched = "".join(
            [
                source_lines[start["line"] - 1][start["col"] - 1:],
                *source_lines[start["line"]:end["line"] - 1],
                source_lines[end["line"] - 1][:end["col"] - 1],
            ]
        )
    normalized = re.sub(r"\s+", " ", matched).strip()
    source_hash = hashlib.sha256(normalized.encode()).hexdigest()
    fingerprint = hashlib.sha256(
        f"{rule}\0{path}\0{start['line']}:{start['col']}\0{normalized}".encode()
    ).hexdigest()
    fingerprints[fingerprint] += 1
    metadata[fingerprint] = {
        "fingerprint": fingerprint,
        "rule": rule,
        "path": path,
        "line": start["line"],
        "col": start["col"],
        "source_sha256": source_hash,
    }

entries = []
for fingerprint in sorted(fingerprints):
    entry = metadata[fingerprint]
    entry["count"] = fingerprints[fingerprint]
    entries.append(entry)

manifest = {
    "version": 1,
    "algorithm": "sha256-v2:rule-null-posix-path-null-line-col-null-collapsed-match",
    "total": sum(fingerprints.values()),
    "entries": entries,
}
pathlib.Path(manifest_path).write_text(
    json.dumps(manifest, indent=2, sort_keys=True) + "\n",
    encoding="utf-8",
)
PY
}

make_line_moved_report() {
  source_report=$1
  moved_report=$2
  python3 - "$source_report" "$moved_report" "$FIXTURE_REPO" <<'PY'
import json
import pathlib
import sys

source_report, moved_report, fixture_repo = sys.argv[1:]
report = json.loads(pathlib.Path(source_report).read_text(encoding="utf-8"))
finding = next(
    result
    for result in report["results"]
    if result["path"] == "backend/src/fixture-52.ts"
)
source_path = pathlib.Path(fixture_repo) / finding["path"]
original = source_path.read_text(encoding="utf-8")
source_path.write_text("\n\n" + original, encoding="utf-8")
finding["start"]["line"] += 2
finding["end"]["line"] += 2
pathlib.Path(moved_report).write_text(
    json.dumps(report),
    encoding="utf-8",
)
PY
}

make_same_file_changed_context_report() {
  source_report=$1
  changed_report=$2
  python3 - "$source_report" "$changed_report" "$FIXTURE_REPO" <<'PY'
import json
import pathlib
import sys

source_report, changed_report, fixture_repo = sys.argv[1:]
report = json.loads(pathlib.Path(source_report).read_text(encoding="utf-8"))
finding = next(
    result
    for result in report["results"]
    if result["path"] == "backend/src/fixture-52.ts"
)
source = "export interface ReplacementMoney { amount: number; }\n"
matched = "amount: number"
source_path = pathlib.Path(fixture_repo) / finding["path"]
source_path.write_text(source, encoding="utf-8")
start = source.index(matched)
finding["start"].update({"line": 1, "col": start + 1, "offset": start})
finding["end"].update(
    {"line": 1, "col": start + len(matched) + 1, "offset": start + len(matched)}
)
pathlib.Path(changed_report).write_text(json.dumps(report), encoding="utf-8")
PY
}

extract_workflow_run_script() {
  marker=$1
  output_path=$2
  python3 - "$REPO_ROOT/.github/workflows/security.yml" "$marker" "$output_path" <<'PY'
import re
import sys

workflow_path, marker, output_path = sys.argv[1:]
lines = open(workflow_path, encoding="utf-8").read().splitlines()
marker_index = next(
    (index for index, line in enumerate(lines) if marker in line),
    None,
)
if marker_index is None:
    raise SystemExit(f"marker not found: {marker}")

line = lines[marker_index]
inline = re.match(r"^\s*-\s+run:\s*(.+)$", line)
if inline:
    script = inline.group(1) + "\n"
else:
    if re.search(r"\bname:\s*", line):
        candidates = range(marker_index, min(marker_index + 12, len(lines)))
    else:
        candidates = range(marker_index, max(-1, marker_index - 12), -1)
    run_index = next(
        (index for index in candidates if re.match(r"^\s+run:\s*\|\s*$", lines[index])),
        None,
    )
    if run_index is None:
        raise SystemExit(f"run block not found after marker: {marker}")
    run_indent = len(lines[run_index]) - len(lines[run_index].lstrip())
    body_indent = run_indent + 2
    body = []
    for body_line in lines[run_index + 1:]:
        if body_line.strip():
            indent = len(body_line) - len(body_line.lstrip())
            if indent < body_indent:
                break
            body.append(body_line[body_indent:])
        else:
            body.append("")
    script = "\n".join(body) + "\n"

with open(output_path, "w", encoding="utf-8") as handle:
    handle.write(script)
PY
}

FIXTURE_REPO="$TEST_ROOT/custom-ratchet"
mkdir -p \
  "$FIXTURE_REPO/scripts" \
  "$FIXTURE_REPO/backend/src" \
  "$FIXTURE_REPO/backend/prisma" \
  "$FIXTURE_REPO/apps/portal/src" \
  "$FIXTURE_REPO/apps/marketing/src" \
  "$FIXTURE_REPO/apps/flutter/lib" \
  "$FIXTURE_REPO/supabase/functions" \
  "$FIXTURE_REPO/.claude/semgrep" \
  "$FIXTURE_REPO/fake-bin"
cp "$REPO_ROOT/scripts/semgrep-invariants-ratchet.sh" "$FIXTURE_REPO/scripts/"
cp "$REPO_ROOT/scripts/check-semgrep-errors.py" "$FIXTURE_REPO/scripts/"
cp "$REPO_ROOT/scripts/shrink_only_ratchet.py" "$FIXTURE_REPO/scripts/"
# Pre-existing gap: the ratchet has delegated its scalar-baseline parsing to
# scripts/semgrep-baseline.py since that parser was extracted, and the fixture
# never copied it — so two assertions here have been failing on `python3: can't
# open file .../semgrep-baseline.py` rather than on anything they test.
cp "$REPO_ROOT/scripts/semgrep-baseline.py" "$FIXTURE_REPO/scripts/"
cp "$REPO_ROOT/scripts/semgrep-target-roots.py" "$FIXTURE_REPO/scripts/"
cp "$REPO_ROOT/scripts/check-flutter-money-scale.py" "$FIXTURE_REPO/scripts/"
cp "$REPO_ROOT/.semgrep-engine-version" "$FIXTURE_REPO/"
# The Dart money gate walks apps/flutter/lib and fails closed below its file
# floor, so the fixture must present a plausible Flutter library rather than an
# empty directory (an empty walk is not a clean ledger).
python3 - "$FIXTURE_REPO" <<'PY'
import pathlib
import sys

lib = pathlib.Path(sys.argv[1]) / "apps" / "flutter" / "lib"
lib.mkdir(parents=True, exist_ok=True)
for index in range(220):
    (lib / f"fixture_{index}.dart").write_text("void f() {}\n", encoding="utf-8")
PY
printf '54\n' >"$FIXTURE_REPO/.semgrep-baseline"
# The scan target list is DERIVED from these includes (see
# scripts/semgrep-target-roots.py) rather than hardcoded a second time, so the
# fixture declares the surfaces it expects the scan to walk.
cat >"$FIXTURE_REPO/.claude/semgrep/brightpath-invariants.yml" <<'YAML'
rules:
  - id: fixture-backend
    languages: [ts]
    paths:
      include: ["backend/src", "backend/prisma"]
  - id: fixture-web
    languages: [ts]
    paths:
      include: ["apps/portal/src", "apps/marketing/src", "supabase/functions"]
YAML
cat >"$FIXTURE_REPO/fake-bin/semgrep" <<'SH'
#!/bin/sh
if [ "${1:-}" = "--version" ]; then
  printf '%s\n' "${FAKE_SEMGREP_VERSION:-$(cat .semgrep-engine-version)}"
  exit 0
fi
printf '%s\n' "$@" >"$FAKE_SEMGREP_ARGS"
cat "$FAKE_SEMGREP_REPORT"
exit "${FAKE_SEMGREP_STATUS:-0}"
SH
chmod +x "$FIXTURE_REPO/fake-bin/semgrep"

GOOD_REPORT="$TEST_ROOT/good-report.json"
SHRINK_REPORT="$TEST_ROOT/shrink-report.json"
STRICTER_SHRINK_REPORT="$TEST_ROOT/stricter-shrink-report.json"
SWAPPED_REPORT="$TEST_ROOT/swapped-report.json"
SAME_RULE_SWAPPED_REPORT="$TEST_ROOT/same-rule-swapped-report.json"
make_semgrep_report "$GOOD_REPORT" 53 1 0
make_semgrep_report "$SHRINK_REPORT" 52 1 0
make_semgrep_report "$STRICTER_SHRINK_REPORT" 51 1 0
make_semgrep_report "$SWAPPED_REPORT" 52 1 1
make_semgrep_report \
  "$SAME_RULE_SWAPPED_REPORT" 53 1 0 \
  "backend/src/replacement-float.ts"
make_fingerprint_manifest \
  "$GOOD_REPORT" \
  "$FIXTURE_REPO/scripts/semgrep-invariants-baseline.json"
STRICTER_IDENTITIES="$TEST_ROOT/stricter-identities.json"
make_fingerprint_manifest "$STRICTER_SHRINK_REPORT" "$STRICTER_IDENTITIES"
python3 "$FIXTURE_REPO/scripts/check-semgrep-errors.py" \
  "$GOOD_REPORT" \
  "$FIXTURE_REPO/scripts/semgrep-errors-baseline.json" \
  --propose >"$FIXTURE_REPO/scripts/semgrep-errors-baseline.json"

cat >"$FIXTURE_REPO/backend/prisma/schema.prisma" <<'PRISMA'
model Invoice {
  id     String  @id
  amount Decimal @db.Decimal(12, 2)
}
PRISMA

CUSTOM_OUTPUT="$TEST_ROOT/custom-output.txt"
CUSTOM_ARGS="$TEST_ROOT/custom-args.txt"
if (
  cd "$FIXTURE_REPO" &&
    PATH="$FIXTURE_REPO/fake-bin:$PATH" \
    FAKE_SEMGREP_ARGS="$CUSTOM_ARGS" \
    FAKE_SEMGREP_REPORT="$GOOD_REPORT" \
    sh scripts/semgrep-invariants-ratchet.sh >"$CUSTOM_OUTPUT" 2>&1
); then
  if grep -Fxq -- "--no-git-ignore" "$CUSTOM_ARGS"; then
    pass "custom scan includes non-ignored untracked source"
  else
    fail "custom scan silently omitted non-ignored untracked source"
  fi
  if grep -Fxq "apps/marketing/src" "$CUSTOM_ARGS"; then
    pass "custom scan walks marketing source"
  else
    fail "custom scan omitted apps/marketing/src"
  fi
  if grep -Fxq "backend/prisma" "$CUSTOM_ARGS"; then
    pass "custom scan walks backend/prisma"
  else
    fail "custom scan omitted backend/prisma"
  fi
  if grep -Fxq "supabase/functions" "$CUSTOM_ARGS"; then
    pass "custom scan walks Edge functions"
  else
    fail "custom scan omitted Edge functions"
  fi
  if grep -Fxq "apps/portal/src/integrations/supabase/types.ts" "$CUSTOM_ARGS" \
      && grep -Fxq "apps/portal/src/types/database.types.ts" "$CUSTOM_ARGS"; then
    pass "custom scan excludes only the immutable generated database type maps"
  else
    fail "custom scan did not preserve both exact generated-type exclusions"
  fi
else
  fail "documented 53/1 legacy baseline should pass"
  sed 's/^/  /' "$CUSTOM_OUTPUT" >&2
fi

CUSTOM_SCALAR="$FIXTURE_REPO/.semgrep-baseline"
CUSTOM_IDENTITIES="$FIXTURE_REPO/scripts/semgrep-invariants-baseline.json"
CUSTOM_EQUAL_BEFORE="$(cksum "$CUSTOM_SCALAR")|$(cksum "$CUSTOM_IDENTITIES")"
chmod 444 "$CUSTOM_SCALAR" "$CUSTOM_IDENTITIES"
if (
  cd "$FIXTURE_REPO" &&
    PATH="$FIXTURE_REPO/fake-bin:$PATH" \
    FAKE_SEMGREP_ARGS="$CUSTOM_ARGS" \
    FAKE_SEMGREP_REPORT="$GOOD_REPORT" \
    sh scripts/semgrep-invariants-ratchet.sh --update >/dev/null 2>&1
); then
  CUSTOM_EQUAL_AFTER="$(cksum "$CUSTOM_SCALAR")|$(cksum "$CUSTOM_IDENTITIES")"
  if [ "$CUSTOM_EQUAL_BEFORE" = "$CUSTOM_EQUAL_AFTER" ]; then
    pass "custom-invariant maintenance equality is a byte-for-byte no-op"
  else
    fail "custom-invariant maintenance rewrote an equal baseline"
  fi
else
  fail "custom-invariant maintenance rejected its exact reviewed baseline"
fi
chmod 644 "$CUSTOM_SCALAR" "$CUSTOM_IDENTITIES"

CUSTOM_GROWTH_BEFORE="$(cksum "$CUSTOM_SCALAR")|$(cksum "$CUSTOM_IDENTITIES")"
if (
  cd "$FIXTURE_REPO" &&
    PATH="$FIXTURE_REPO/fake-bin:$PATH" \
    FAKE_SEMGREP_ARGS="$CUSTOM_ARGS" \
    FAKE_SEMGREP_REPORT="$SWAPPED_REPORT" \
    sh scripts/semgrep-invariants-ratchet.sh --update >/dev/null 2>&1
); then
  fail "custom-invariant maintenance accepted an equal-total identity swap"
else
  CUSTOM_GROWTH_AFTER="$(cksum "$CUSTOM_SCALAR")|$(cksum "$CUSTOM_IDENTITIES")"
  if [ "$CUSTOM_GROWTH_BEFORE" = "$CUSTOM_GROWTH_AFTER" ]; then
    pass "custom-invariant maintenance rejects identity swaps without writing"
  else
    fail "custom-invariant maintenance changed a baseline while rejecting growth"
  fi
fi

CUSTOM_PAIR_BEFORE="$(cksum "$CUSTOM_SCALAR")|$(cksum "$CUSTOM_IDENTITIES")"
if (
  cd "$FIXTURE_REPO" &&
    PATH="$FIXTURE_REPO/fake-bin:$PATH" \
    FAKE_SEMGREP_ARGS="$CUSTOM_ARGS" \
    FAKE_SEMGREP_REPORT="$SHRINK_REPORT" \
    BRIGHTPATH_TEST_RATCHET_FAIL_AFTER_FIRST=1 \
    sh scripts/semgrep-invariants-ratchet.sh --update >/dev/null 2>&1
); then
  fail "custom-invariant paired maintenance ignored an injected second-write failure"
else
  CUSTOM_PAIR_AFTER="$(cksum "$CUSTOM_SCALAR")|$(cksum "$CUSTOM_IDENTITIES")"
  if [ "$CUSTOM_PAIR_BEFORE" = "$CUSTOM_PAIR_AFTER" ]; then
    pass "custom-invariant paired maintenance restores both baselines after a partial failure"
  else
    fail "custom-invariant paired maintenance stranded a split baseline after failure"
  fi
fi

CUSTOM_SCALAR_BACKUP="$TEST_ROOT/custom-scalar-before-race"
CUSTOM_IDENTITIES_BACKUP="$TEST_ROOT/custom-identities-before-race.json"
cp "$CUSTOM_SCALAR" "$CUSTOM_SCALAR_BACKUP"
cp "$CUSTOM_IDENTITIES" "$CUSTOM_IDENTITIES_BACKUP"
if PATH="$FIXTURE_REPO/fake-bin:$PATH" \
  node --input-type=module - \
    "$FIXTURE_REPO" "$SHRINK_REPORT" "$STRICTER_SHRINK_REPORT" "$CUSTOM_ARGS" <<'NODE'
import { spawn, spawnSync } from 'node:child_process';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const [repo, staleReport, strictReport, argsFile] = process.argv.slice(2);
const script = 'scripts/semgrep-invariants-ratchet.sh';
const baseEnv = { ...process.env, FAKE_SEMGREP_ARGS: argsFile };
const releasePath = join(repo, 'ratchet-race.release');
const stale = spawn('sh', [script, '--update'], {
  cwd: repo,
  env: {
    ...baseEnv,
    FAKE_SEMGREP_REPORT: staleReport,
    BRIGHTPATH_TEST_RATCHET_PAUSE_AFTER_PREPARE: '1',
    BRIGHTPATH_TEST_RATCHET_RELEASE_PATH: releasePath,
  },
  stdio: ['pipe', 'pipe', 'pipe'],
});
let output = '';
let concurrentStatus = null;
stale.stdout.on('data', (chunk) => {
  output += chunk;
  if (concurrentStatus !== null || !output.includes('RATCHET_PREPARED')) return;
  const concurrent = spawnSync('sh', [script, '--update'], {
    cwd: repo,
    env: { ...baseEnv, FAKE_SEMGREP_REPORT: strictReport },
    encoding: 'utf8',
  });
  concurrentStatus = concurrent.status;
  output += `${concurrent.stdout ?? ''}${concurrent.stderr ?? ''}`;
  writeFileSync(releasePath, 'release\n', { flag: 'wx' });
  stale.stdin.end();
});
stale.stderr.on('data', (chunk) => { output += chunk; });
const staleStatus = await new Promise((resolve, reject) => {
  const timeout = setTimeout(() => {
    stale.kill('SIGKILL');
    reject(new Error('timed out waiting for paired ratchet publication race'));
  }, 10_000);
  stale.once('error', reject);
  stale.once('close', (status) => { clearTimeout(timeout); resolve(status); });
});
if (concurrentStatus !== 0 || staleStatus === 0
    || !/changed after preparation.*stale maintenance publication/s.test(output)) {
  throw new Error(`paired stale-publication proof failed:\n${output}`);
}
const scalar = readFileSync(join(repo, '.semgrep-baseline'), 'utf8')
  .split(/\r?\n/).find((line) => /^\d+$/.test(line.trim()))?.trim();
const identities = JSON.parse(
  readFileSync(join(repo, 'scripts/semgrep-invariants-baseline.json'), 'utf8'),
);
if (scalar !== '52' || identities.total !== 52) {
  throw new Error(`stricter pair did not remain published: ${scalar}/${identities.total}`);
}
if (readdirSync(join(repo, 'scripts')).some((name) => name.endsWith('.ratchet-lock'))
    || readdirSync(repo).some((name) => name.endsWith('.ratchet-lock'))) {
  throw new Error('paired publication left a lock directory behind');
}
NODE
then
  pass "custom-invariant paired maintenance rejects a stale concurrent publication"
else
  fail "custom-invariant paired maintenance allowed or mishandled a stale concurrent publication"
fi
cp "$CUSTOM_SCALAR_BACKUP" "$CUSTOM_SCALAR"
cp "$CUSTOM_IDENTITIES_BACKUP" "$CUSTOM_IDENTITIES"

if PATH="$FIXTURE_REPO/fake-bin:$PATH" \
  node --input-type=module - \
    "$FIXTURE_REPO" "$SHRINK_REPORT" "$CUSTOM_ARGS" "$STRICTER_IDENTITIES" <<'NODE'
import { spawn } from 'node:child_process';
import { copyFileSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const [repo, report, argsFile, concurrentIdentity] = process.argv.slice(2);
const releasePath = join(repo, 'ratchet-rollback-race.release');
const child = spawn('sh', ['scripts/semgrep-invariants-ratchet.sh', '--update'], {
  cwd: repo,
  env: {
    ...process.env,
    FAKE_SEMGREP_ARGS: argsFile,
    FAKE_SEMGREP_REPORT: report,
    BRIGHTPATH_TEST_RATCHET_FAIL_AFTER_FIRST: '1',
    BRIGHTPATH_TEST_RATCHET_PAUSE_AFTER_FIRST: '1',
    BRIGHTPATH_TEST_RATCHET_RELEASE_PATH: releasePath,
  },
  stdio: ['ignore', 'pipe', 'pipe'],
});
let output = '';
let changed = false;
child.stdout.on('data', (chunk) => {
  output += chunk;
  if (changed || !output.includes('RATCHET_FIRST_PUBLISHED')) return;
  changed = true;
  copyFileSync(concurrentIdentity, join(repo, 'scripts/semgrep-invariants-baseline.json'));
  writeFileSync(releasePath, 'release\n', { flag: 'wx' });
});
child.stderr.on('data', (chunk) => { output += chunk; });
const status = await new Promise((resolve, reject) => {
  const timeout = setTimeout(() => {
    child.kill('SIGKILL');
    reject(new Error('timed out waiting for paired rollback race'));
  }, 10_000);
  child.once('error', reject);
  child.once('close', (value) => { clearTimeout(timeout); resolve(value); });
});
if (status === 0 || !/rollback failed.*changed concurrently/s.test(output)) {
  throw new Error(`paired rollback ownership proof failed:\n${output}`);
}
const scalar = readFileSync(join(repo, '.semgrep-baseline'), 'utf8')
  .split(/\r?\n/).find((line) => /^\d+$/.test(line.trim()))?.trim();
const identities = JSON.parse(
  readFileSync(join(repo, 'scripts/semgrep-invariants-baseline.json'), 'utf8'),
);
if (scalar !== '54' || identities.total !== 52) {
  throw new Error(`rollback overwrote concurrent state or wrote the second half: ${scalar}/${identities.total}`);
}
if (readdirSync(join(repo, 'scripts')).some((name) => name.endsWith('.ratchet-lock'))
    || readdirSync(repo).some((name) => name.endsWith('.ratchet-lock'))) {
  throw new Error('failed rollback left a lock directory behind');
}
NODE
then
  pass "custom-invariant rollback never overwrites a concurrently changed member"
else
  fail "custom-invariant rollback overwrote or mishandled a concurrent member change"
fi
cp "$CUSTOM_SCALAR_BACKUP" "$CUSTOM_SCALAR"
cp "$CUSTOM_IDENTITIES_BACKUP" "$CUSTOM_IDENTITIES"

# A planted wrong engine version must be refused by name, before any scan.
rm -f "$CUSTOM_ARGS"
if (
  cd "$FIXTURE_REPO" &&
    PATH="$FIXTURE_REPO/fake-bin:$PATH" \
    FAKE_SEMGREP_VERSION=0.0.0 \
    FAKE_SEMGREP_ARGS="$CUSTOM_ARGS" \
    FAKE_SEMGREP_REPORT="$GOOD_REPORT" \
    sh scripts/semgrep-invariants-ratchet.sh >"$CUSTOM_OUTPUT" 2>&1
); then
  fail "custom-invariant ratchet accepted an engine other than the recorded one"
elif grep -q "semgrep engine is 0.0.0, but the baselines were measured with" "$CUSTOM_OUTPUT" \
    && [ ! -e "$CUSTOM_ARGS" ]; then
  pass "custom-invariant ratchet refuses a different semgrep engine before scanning"
else
  fail "custom-invariant engine refusal did not name the two versions"
fi

LINE_MOVED_REPORT="$TEST_ROOT/line-moved-report.json"
make_line_moved_report "$GOOD_REPORT" "$LINE_MOVED_REPORT"
if (
  cd "$FIXTURE_REPO" &&
    PATH="$FIXTURE_REPO/fake-bin:$PATH" \
    FAKE_SEMGREP_ARGS="$CUSTOM_ARGS" \
    FAKE_SEMGREP_REPORT="$LINE_MOVED_REPORT" \
    sh scripts/semgrep-invariants-ratchet.sh >"$CUSTOM_OUTPUT" 2>&1
); then
  fail "moving a known match must not transfer its allowance to a new position"
else
  pass "custom-invariant fingerprints bind allowances to source positions"
fi
# Restore the good fixture source positions for the remaining cases.
make_semgrep_report "$GOOD_REPORT" 53 1 0

cp "$REPO_ROOT/backend/prisma/schema.prisma" "$FIXTURE_REPO/backend/prisma/schema.prisma"
if (
  cd "$FIXTURE_REPO" &&
    PATH="$FIXTURE_REPO/fake-bin:$PATH" \
    FAKE_SEMGREP_ARGS="$CUSTOM_ARGS" \
    FAKE_SEMGREP_REPORT="$GOOD_REPORT" \
    sh scripts/semgrep-invariants-ratchet.sh >"$CUSTOM_OUTPUT" 2>&1
); then
  pass "current Prisma schema satisfies the monetary Float zero gate"
else
  fail "current Prisma schema unexpectedly violates the monetary Float zero gate"
  sed 's/^/  /' "$CUSTOM_OUTPUT" >&2
fi

cat >"$FIXTURE_REPO/backend/prisma/schema.prisma" <<'PRISMA'
model Invoice {
  id     String @id
  amount Float
}
PRISMA
if (
  cd "$FIXTURE_REPO" &&
    PATH="$FIXTURE_REPO/fake-bin:$PATH" \
    FAKE_SEMGREP_ARGS="$CUSTOM_ARGS" \
    FAKE_SEMGREP_REPORT="$GOOD_REPORT" \
    sh scripts/semgrep-invariants-ratchet.sh >"$CUSTOM_OUTPUT" 2>&1
); then
  fail "Prisma monetary Float must fail even though the TypeScript Semgrep rule cannot parse .prisma"
else
  pass "Prisma monetary Float fails the custom-invariant gate"
fi

cat >"$FIXTURE_REPO/backend/prisma/schema.prisma" <<'PRISMA'
model Payroll {
  id          String @id
  totalSalary Float // justified: an inline comment must not bypass Decimal
  fees        Float
  balances    Float
  salaries    Float
}
PRISMA
if (
  cd "$FIXTURE_REPO" &&
    PATH="$FIXTURE_REPO/fake-bin:$PATH" \
    FAKE_SEMGREP_ARGS="$CUSTOM_ARGS" \
    FAKE_SEMGREP_REPORT="$GOOD_REPORT" \
    sh scripts/semgrep-invariants-ratchet.sh >"$CUSTOM_OUTPUT" 2>&1
); then
  fail "Prisma singular/plural money Float must not bypass the Decimal gate"
else
  pass "Prisma singular/plural money Float remains a hard Decimal invariant"
fi

cat >"$FIXTURE_REPO/backend/prisma/schema.prisma" <<'PRISMA'
model Invoice
{
  id    String @id
  total Float
}

view PayrollProjection
{
  id     String @unique
  salary Float
}
PRISMA
if (
  cd "$FIXTURE_REPO" &&
    PATH="$FIXTURE_REPO/fake-bin:$PATH" \
    FAKE_SEMGREP_ARGS="$CUSTOM_ARGS" \
    FAKE_SEMGREP_REPORT="$GOOD_REPORT" \
    sh scripts/semgrep-invariants-ratchet.sh >"$CUSTOM_OUTPUT" 2>&1
); then
  fail "multiline Prisma model/view declarations must not bypass the Float gate"
else
  pass "multiline Prisma model/view declarations remain covered"
fi

cat >"$FIXTURE_REPO/backend/prisma/schema.prisma" <<'PRISMA'
model Invoice {
  id     String  @id
  amount Decimal @db.Decimal(12, 2)
}
PRISMA
if (
  cd "$FIXTURE_REPO" &&
    PATH="$FIXTURE_REPO/fake-bin:$PATH" \
    FAKE_SEMGREP_ARGS="$CUSTOM_ARGS" \
    FAKE_SEMGREP_REPORT="$SWAPPED_REPORT" \
    sh scripts/semgrep-invariants-ratchet.sh >"$CUSTOM_OUTPUT" 2>&1
); then
  fail "a reduction in one rule must not mask a new violation of another rule"
else
  pass "custom-invariant baseline is isolated per rule"
fi

if (
  cd "$FIXTURE_REPO" &&
    PATH="$FIXTURE_REPO/fake-bin:$PATH" \
    FAKE_SEMGREP_ARGS="$CUSTOM_ARGS" \
    FAKE_SEMGREP_REPORT="$SAME_RULE_SWAPPED_REPORT" \
    sh scripts/semgrep-invariants-ratchet.sh >"$CUSTOM_OUTPUT" 2>&1
); then
  fail "removing one known finding must not mask a new fingerprint in the same rule"
else
  pass "custom-invariant baseline is isolated per fingerprint"
fi

SAME_FILE_CHANGED_CONTEXT_REPORT="$TEST_ROOT/same-file-changed-context-report.json"
make_same_file_changed_context_report \
  "$GOOD_REPORT" "$SAME_FILE_CHANGED_CONTEXT_REPORT"
if (
  cd "$FIXTURE_REPO" &&
    PATH="$FIXTURE_REPO/fake-bin:$PATH" \
    FAKE_SEMGREP_ARGS="$CUSTOM_ARGS" \
    FAKE_SEMGREP_REPORT="$SAME_FILE_CHANGED_CONTEXT_REPORT" \
    sh scripts/semgrep-invariants-ratchet.sh >"$CUSTOM_OUTPUT" 2>&1
); then
  fail "an identical short match moved to different code in one file must be new"
else
  pass "same-file identical matches cannot exchange positional allowances"
fi
# Restore the source read by subsequent scan-error checks.
make_semgrep_report "$GOOD_REPORT" 53 1 0

# A scan that covered NOTHING must fail. Zero findings over zero targets is not
# an improvement; it is the failure mode every other tree-walking gate in this
# repo already floors against. This gate delegates its walk to a subprocess, so
# the regex-based meta-check could not see the omission either.
EMPTY_SCAN_REPORT="$TEST_ROOT/custom-empty-scan.json"
printf '%s\n' '{"results":[],"errors":[],"paths":{"scanned":[]}}' >"$EMPTY_SCAN_REPORT"
if (
  cd "$FIXTURE_REPO" &&
    PATH="$FIXTURE_REPO/fake-bin:$PATH" \
    FAKE_SEMGREP_ARGS="$CUSTOM_ARGS" \
    FAKE_SEMGREP_REPORT="$EMPTY_SCAN_REPORT" \
    sh scripts/semgrep-invariants-ratchet.sh >"$CUSTOM_OUTPUT" 2>&1
); then
  fail "a scan covering zero targets must not pass as an improved result"
else
  pass "custom-invariant gate floors the number of scanned targets"
fi

# ...and a report with NO paths.scanned at all is equally unusable.
NO_PATHS_REPORT="$TEST_ROOT/custom-no-paths.json"
printf '%s\n' '{"results":[],"errors":[]}' >"$NO_PATHS_REPORT"
if (
  cd "$FIXTURE_REPO" &&
    PATH="$FIXTURE_REPO/fake-bin:$PATH" \
    FAKE_SEMGREP_ARGS="$CUSTOM_ARGS" \
    FAKE_SEMGREP_REPORT="$NO_PATHS_REPORT" \
    sh scripts/semgrep-invariants-ratchet.sh >"$CUSTOM_OUTPUT" 2>&1
); then
  fail "a report with no paths.scanned must not pass"
else
  pass "custom-invariant gate rejects a report that cannot say what it scanned"
fi

CUSTOM_ERROR_REPORT="$TEST_ROOT/custom-error-report.json"
printf 'const broken = true;\n' >"$FIXTURE_REPO/apps/marketing/src/broken.ts"
printf '%s\n' \
  '{"results":[],"errors":[{"type":"PartialParsing","path":"apps/marketing/src/broken.ts","start":{"line":1,"col":1}}]}' \
  >"$CUSTOM_ERROR_REPORT"
if (
  cd "$FIXTURE_REPO" &&
    PATH="$FIXTURE_REPO/fake-bin:$PATH" \
    FAKE_SEMGREP_ARGS="$CUSTOM_ARGS" \
    FAKE_SEMGREP_REPORT="$CUSTOM_ERROR_REPORT" \
    sh scripts/semgrep-invariants-ratchet.sh >"$CUSTOM_OUTPUT" 2>&1
); then
  fail "custom-invariant partial scan must not pass as an improved result"
else
  pass "custom-invariant gate rejects reported scan errors"
fi

# A PartialParsing error can contain thousands of spans. The baseline must bind
# every one, not just the first, or later parser gaps can silently change while
# retaining an approved first location.
printf 'const first = true;\nconst second = true;\nconst third = true;\n' \
  >"$FIXTURE_REPO/apps/portal/src/multi-span.ts"
MULTI_SPAN_REPORT="$TEST_ROOT/multi-span-report.json"
CHANGED_LATER_SPAN_REPORT="$TEST_ROOT/changed-later-span-report.json"
ADDED_LATER_SPAN_REPORT="$TEST_ROOT/added-later-span-report.json"
python3 - \
  "$MULTI_SPAN_REPORT" \
  "$CHANGED_LATER_SPAN_REPORT" \
  "$ADDED_LATER_SPAN_REPORT" <<'PY'
import json
import pathlib
import sys

baseline_path, changed_path, added_path = map(pathlib.Path, sys.argv[1:])
first = {
    "file": "apps/portal/src/multi-span.ts",
    "start": {"line": 1, "col": 1},
    "end": {"line": 1, "col": 6},
}
second = {
    "file": "apps/portal/src/multi-span.ts",
    "start": {"line": 2, "col": 1},
    "end": {"line": 2, "col": 6},
}
third = {
    "file": "apps/portal/src/multi-span.ts",
    "start": {"line": 3, "col": 1},
    "end": {"line": 3, "col": 6},
}

def report(spans):
    return {
        "results": [],
        "errors": [{
            "type": ["PartialParsing", spans],
            "path": "apps/portal/src/multi-span.ts",
            "message": "fixture parser debt",
            "spans": spans,
        }],
    }

baseline_path.write_text(json.dumps(report([first, second])), encoding="utf-8")
changed_path.write_text(json.dumps(report([first, third])), encoding="utf-8")
added_path.write_text(json.dumps(report([first, second, third])), encoding="utf-8")
PY
MULTI_SPAN_BASELINE="$TEST_ROOT/multi-span-baseline.json"
if (
  cd "$FIXTURE_REPO" &&
    python3 scripts/check-semgrep-errors.py \
      "$MULTI_SPAN_REPORT" "$MULTI_SPAN_BASELINE" --propose >"$MULTI_SPAN_BASELINE"
); then
  if (
    cd "$FIXTURE_REPO" &&
      python3 scripts/check-semgrep-errors.py \
        "$CHANGED_LATER_SPAN_REPORT" "$MULTI_SPAN_BASELINE" >/dev/null 2>&1
  ); then
    fail "changing a later parser-error span must invalidate its baseline"
  else
    pass "registry error fingerprints bind every parser-error span"
  fi
  if (
    cd "$FIXTURE_REPO" &&
      python3 scripts/check-semgrep-errors.py \
        "$ADDED_LATER_SPAN_REPORT" "$MULTI_SPAN_BASELINE" >/dev/null 2>&1
  ); then
    fail "adding a later parser-error span must invalidate its baseline"
  else
    pass "registry error fingerprints reject added parser-error spans"
  fi

  MULTI_EQUAL_BEFORE=$(cksum "$MULTI_SPAN_BASELINE")
  chmod 444 "$MULTI_SPAN_BASELINE"
  if (
    cd "$FIXTURE_REPO" &&
      python3 scripts/check-semgrep-errors.py \
        "$MULTI_SPAN_REPORT" "$MULTI_SPAN_BASELINE" --update >/dev/null 2>&1
  ) && [ "$MULTI_EQUAL_BEFORE" = "$(cksum "$MULTI_SPAN_BASELINE")" ]; then
    pass "registry-error maintenance equality is a byte-for-byte no-op"
  else
    fail "registry-error maintenance rewrote or rejected an equal baseline"
  fi
  chmod 644 "$MULTI_SPAN_BASELINE"

  MULTI_GROWTH_BEFORE=$(cksum "$MULTI_SPAN_BASELINE")
  if (
    cd "$FIXTURE_REPO" &&
      python3 scripts/check-semgrep-errors.py \
        "$ADDED_LATER_SPAN_REPORT" "$MULTI_SPAN_BASELINE" --update >/dev/null 2>&1
  ); then
    fail "registry-error maintenance accepted new parser debt"
  elif [ "$MULTI_GROWTH_BEFORE" = "$(cksum "$MULTI_SPAN_BASELINE")" ]; then
    pass "registry-error maintenance rejects growth without writing"
  else
    fail "registry-error maintenance changed a baseline while rejecting growth"
  fi

  REGISTRY_MISSING_BASELINE="$TEST_ROOT/registry-missing-baseline.json"
  if (
    cd "$FIXTURE_REPO" &&
      python3 scripts/check-semgrep-errors.py \
        "$GOOD_REPORT" "$REGISTRY_MISSING_BASELINE" --update >/dev/null 2>&1
  ) || [ -e "$REGISTRY_MISSING_BASELINE" ]; then
    fail "registry-error maintenance created a missing reviewed baseline"
  else
    pass "registry-error maintenance cannot create a missing reviewed baseline"
  fi

  REGISTRY_SYMLINK_TARGET="$TEST_ROOT/registry-symlink-target.json"
  REGISTRY_SYMLINK_BASELINE="$TEST_ROOT/registry-symlink-baseline.json"
  cp "$MULTI_SPAN_BASELINE" "$REGISTRY_SYMLINK_TARGET"
  ln -s "$REGISTRY_SYMLINK_TARGET" "$REGISTRY_SYMLINK_BASELINE"
  REGISTRY_SYMLINK_BEFORE=$(cksum "$REGISTRY_SYMLINK_TARGET")
  if (
    cd "$FIXTURE_REPO" &&
      python3 scripts/check-semgrep-errors.py \
        "$GOOD_REPORT" "$REGISTRY_SYMLINK_BASELINE" --update >/dev/null 2>&1
  ); then
    fail "registry-error maintenance followed a symlinked reviewed baseline"
  elif [ "$REGISTRY_SYMLINK_BEFORE" = "$(cksum "$REGISTRY_SYMLINK_TARGET")" ] \
      && [ -L "$REGISTRY_SYMLINK_BASELINE" ]; then
    pass "registry-error maintenance rejects symlinked reviewed baselines"
  else
    fail "registry-error maintenance changed a symlink target while rejecting it"
  fi

  MULTI_SHRINK_BASELINE="$TEST_ROOT/multi-span-shrink-baseline.json"
  cp "$MULTI_SPAN_BASELINE" "$MULTI_SHRINK_BASELINE"
  if (
    cd "$FIXTURE_REPO" &&
      python3 scripts/check-semgrep-errors.py \
        "$GOOD_REPORT" "$MULTI_SHRINK_BASELINE" --update >/dev/null 2>&1
  ) && grep -q '"total": 0' "$MULTI_SHRINK_BASELINE"; then
    pass "registry-error maintenance writes a strict identity-subset shrink"
  else
    fail "registry-error maintenance did not seal a strict shrink"
  fi

  REGISTRY_RACE_FULL="$TEST_ROOT/registry-race-full.json"
  REGISTRY_RACE_MID="$TEST_ROOT/registry-race-mid.json"
  REGISTRY_RACE_BASELINE="$TEST_ROOT/registry-race-baseline.json"
  python3 - "$MULTI_SPAN_REPORT" "$REGISTRY_RACE_FULL" "$REGISTRY_RACE_MID" <<'PY'
import copy
import json
import pathlib
import sys

source, full_path, mid_path = map(pathlib.Path, sys.argv[1:])
mid = json.loads(source.read_text(encoding="utf-8"))
full = copy.deepcopy(mid)
full["errors"].append({
    "type": "Timeout",
    "rule_id": "fixture.concurrent-timeout",
    "message": "second reviewed parser debt identity",
})
full_path.write_text(json.dumps(full), encoding="utf-8")
mid_path.write_text(json.dumps(mid), encoding="utf-8")
PY
  if (
    cd "$FIXTURE_REPO" &&
      python3 scripts/check-semgrep-errors.py \
        "$REGISTRY_RACE_FULL" "$REGISTRY_RACE_BASELINE" --propose \
        >"$REGISTRY_RACE_BASELINE"
  ) && node --input-type=module - \
      "$FIXTURE_REPO" "$REGISTRY_RACE_MID" "$GOOD_REPORT" "$REGISTRY_RACE_BASELINE" <<'NODE'
import { spawn, spawnSync } from 'node:child_process';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname } from 'node:path';

const [repo, staleReport, strictReport, baseline] = process.argv.slice(2);
const command = ['scripts/check-semgrep-errors.py'];
const stale = spawn('python3', [...command, staleReport, baseline, '--update'], {
  cwd: repo,
  env: {
    ...process.env,
    BRIGHTPATH_TEST_RATCHET_PAUSE_AFTER_PREPARE: '1',
    PYTHONDONTWRITEBYTECODE: '1',
  },
  stdio: ['pipe', 'pipe', 'pipe'],
});
let output = '';
let concurrentStatus = null;
stale.stdout.on('data', (chunk) => {
  output += chunk;
  if (concurrentStatus !== null || !output.includes('RATCHET_PREPARED')) return;
  const concurrent = spawnSync(
    'python3',
    [...command, strictReport, baseline, '--update'],
    { cwd: repo, encoding: 'utf8', env: { ...process.env, PYTHONDONTWRITEBYTECODE: '1' } },
  );
  concurrentStatus = concurrent.status;
  output += `${concurrent.stdout ?? ''}${concurrent.stderr ?? ''}`;
  stale.stdin.end();
});
stale.stderr.on('data', (chunk) => { output += chunk; });
const staleStatus = await new Promise((resolve, reject) => {
  const timeout = setTimeout(() => {
    stale.kill('SIGKILL');
    reject(new Error('timed out waiting for Semgrep-error ratchet publication race'));
  }, 10_000);
  stale.once('error', reject);
  stale.once('close', (status) => { clearTimeout(timeout); resolve(status); });
});
if (concurrentStatus !== 0 || staleStatus === 0
    || !/changed after preparation.*stale maintenance publication/s.test(output)) {
  throw new Error(`Semgrep-error stale-publication proof failed:\n${output}`);
}
if (JSON.parse(readFileSync(baseline, 'utf8')).total !== 0) {
  throw new Error('stale parser-error writer widened the zero baseline');
}
if (readdirSync(dirname(baseline)).some((name) => name.endsWith('.ratchet-lock'))) {
  throw new Error('parser-error publication left a lock directory behind');
}
NODE
  then
    pass "registry-error maintenance rejects a stale concurrent publication"
  else
    fail "registry-error maintenance allowed or mishandled a stale concurrent publication"
  fi
else
  fail "could not create the multi-span parser-error fixture baseline"
fi

TIMEOUT_BASELINE_REPORT="$TEST_ROOT/timeout-baseline-report.json"
TIMEOUT_CHANGED_RULE_REPORT="$TEST_ROOT/timeout-changed-rule-report.json"
printf '%s\n' \
  '{"results":[],"errors":[{"type":"Timeout","rule_id":"fixture.rule-a","message":"timed out"}]}' \
  >"$TIMEOUT_BASELINE_REPORT"
printf '%s\n' \
  '{"results":[],"errors":[{"type":"Timeout","rule_id":"fixture.rule-b","message":"timed out"}]}' \
  >"$TIMEOUT_CHANGED_RULE_REPORT"
TIMEOUT_BASELINE="$TEST_ROOT/timeout-baseline.json"
if (
  cd "$FIXTURE_REPO" &&
    python3 scripts/check-semgrep-errors.py \
      "$TIMEOUT_BASELINE_REPORT" "$TIMEOUT_BASELINE" --propose >"$TIMEOUT_BASELINE"
) && (
  cd "$FIXTURE_REPO" &&
    ! python3 scripts/check-semgrep-errors.py \
      "$TIMEOUT_CHANGED_RULE_REPORT" "$TIMEOUT_BASELINE" >/dev/null 2>&1
); then
  pass "spanless timeout fingerprints bind the responsible rule id"
else
  fail "spanless timeouts from different rules shared a baseline allowance"
fi

WORKFLOW_FIXTURE="$TEST_ROOT/workflow"
mkdir -p "$WORKFLOW_FIXTURE/fake-bin"
cat >"$WORKFLOW_FIXTURE/fake-bin/semgrep" <<'SH'
#!/bin/sh
printf '{"results":[],"errors":[]}\n'
exit "${FAKE_SEMGREP_STATUS:-2}"
SH
chmod +x "$WORKFLOW_FIXTURE/fake-bin/semgrep"

SCAN_SCRIPT="$TEST_ROOT/registry-scan-step.sh"
if extract_workflow_run_script "semgrep scan --timeout=30" "$SCAN_SCRIPT"; then
  if (
    cd "$WORKFLOW_FIXTURE" &&
      PATH="$WORKFLOW_FIXTURE/fake-bin:$PATH" \
      FAKE_SEMGREP_STATUS=2 \
      sh "$SCAN_SCRIPT" >"$TEST_ROOT/registry-scan-output.txt" 2>&1
  ) && [ "$(cat "$WORKFLOW_FIXTURE/semgrep-status.txt" 2>/dev/null || true)" = "2" ]; then
    pass "registry scan preserves Semgrep's exit status for the ratchet"
  else
    fail "registry scan discarded Semgrep's fatal exit status"
  fi
else
  fail "could not extract registry Semgrep scan step"
fi

RATCHET_SCRIPT="$TEST_ROOT/registry-ratchet-step.sh"
if extract_workflow_run_script "name: Registry-ruleset ERROR ratchet" "$RATCHET_SCRIPT"; then
  run_registry_case() {
    case_name=$1
    status_value=$2
    report_json=$3
    expected=$4
    case_dir="$TEST_ROOT/registry-$case_name"
    mkdir -p "$case_dir/scripts"
    cp "$REPO_ROOT/scripts/check-semgrep-errors.py" "$case_dir/scripts/"
    cp "$REPO_ROOT/scripts/shrink_only_ratchet.py" "$case_dir/scripts/"
    printf '%s\n' \
      '{"algorithm":"sha256-v3:type-path-rule-message-sorted-all-spans-with-context","entries":[],"total":0,"version":2}' \
      >"$case_dir/scripts/semgrep-errors-baseline.json"
    printf '0\n' >"$case_dir/.semgrep-registry-baseline"
    printf '%s\n' "$status_value" >"$case_dir/semgrep-status.txt"
    if [ "$report_json" = "__COMPLETE_CLEAN_REPORT__" ]; then
      python3 - "$case_dir/semgrep-report.json" <<'PY'
import json
import pathlib
import sys

scanned = [f"backend/src/scanned-{index}.ts" for index in range(3000)]
scanned += [f"apps/portal/src/scanned-{index}.ts" for index in range(2500)]
pathlib.Path(sys.argv[1]).write_text(
    json.dumps({"results": [], "errors": [], "paths": {"scanned": scanned}}),
    encoding="utf-8",
)
PY
    else
      printf '%s\n' "$report_json" >"$case_dir/semgrep-report.json"
    fi
    if (cd "$case_dir" && sh "$RATCHET_SCRIPT" >output.txt 2>&1); then
      actual=pass
    else
      actual=fail
    fi
    if [ "$actual" = "$expected" ]; then
      pass "$case_name registry report is handled as $expected"
    else
      fail "$case_name registry report unexpectedly returned $actual"
      sed 's/^/  /' "$case_dir/output.txt" >&2
    fi
  }

  run_registry_case "fatal-status" 2 \
    '{"results":[],"errors":[]}' fail
  run_registry_case "reported-scan-error" 0 \
    '{"results":[],"errors":[{"type":"ParseError","message":"fixture parse failed"}]}' fail
  run_registry_case "complete-clean-scan" 0 \
    '__COMPLETE_CLEAN_REPORT__' pass
else
  fail "could not extract registry ratchet step"
fi

# INV-TENANCY-012: the empty-identity coercion rule must fire on a positive
# fixture and stay silent on a negative one (optional filter, spec file).
if command -v semgrep >/dev/null 2>&1; then
  IDENT_DIR="$TEST_ROOT/empty-identity"
  mkdir -p "$IDENT_DIR/backend/src/demo"
  cat >"$IDENT_DIR/backend/src/demo/positive.ts" <<'TS'
export function positive(user: { tenant_id?: string; tenantId?: string; sub?: string; app_metadata?: { tenant_id?: string } }, tenantId?: string, userId?: string, actorId?: string) {
  const a = user.tenant_id ?? '';
  const b = user?.tenant_id || "";
  const c = user.sub ?? "";
  const d = user?.sub || '';
  const e = tenantId ?? '';
  const f = tenantId || '';
  const g = user.tenantId ?? '';
  const h = req.user.tenant_id ?? '';
  const i = user.app_metadata?.tenant_id ?? '';
  const j = tenantId ?? ``;
  const k = tenantId ? tenantId : '';
  const l = userId ?? '';
  const m = args.userId || "";
  const n = actorId ?? '';
  const o = req.user!.sub ?? '';
  const p = { tenantId: '' };
  const q = { userId: "" };
  const r = { name: 'x', tenant_id: '' };
  const s = options ?? { userId: '' };
  const t = { actorId: `` };
  const u = row.user_id ?? '';
  const v = row?.actor_id || "";
  tenantId ??= '';
  user.sub ||= "";
  const w = user['tenant_id'] ?? '';
  const x = user["sub"] || "";
  const { tenantId: t1 = '' } = user;
  const { userId: u1 = "" } = user;
  function fn({ actorId = '' }: { actorId?: string }) { return actorId; }
  const ar = ({ sub = '' }: { sub?: string }) => sub;
  const y1 = actorUserId ?? '';
  const y2 = record.uploaded_by ?? '';
  const y3 = { senderId: '' };
  const y4 = r.initiated_by ?? '';
  const y5 = row.profile_id || '';
  const y6 = { owner_id: '' };
  const y7 = (user.sub) ?? '';
  const y8 = ((req.user.tenant_id)) || "";
  return [a, b, c, d, e, f, g, h, i, j, k, l, m, n, o, p, q, r, s, t, u, v, w, x, t1, u1, fn, ar, y1, y2, y3, y4, y5, y6, y7, y8];
}
TS
  cat >"$IDENT_DIR/backend/src/demo/negative.ts" <<'TS'
export function negative(q?: string, name?: string) {
  const filter = q ?? '';
  const label = name || '';
  const mail = user.email ?? '';
  const subj = row.subject_id ?? '';
  const who = user.sub ? user.sub : 'anonymous';
  const body = { name: '', note: '', tenantId: tenantId, userId: null };
  const { sub = 'x', courseId, tenantId: t = tenantId } = user;
  const { programId, tenantId } = params;
  const meta = user['email'] ?? '';
  const near = row.nearby ?? '';
  const paren = (row.nearby) ?? '';
  const nm = names.get(l.tenant_id) ?? '';
  return [filter, label, mail, subj, who, body, sub, courseId, t, programId, meta, near, paren, nm];
}
TS
  cat >"$IDENT_DIR/backend/src/demo/positive.spec.ts" <<'TS'
export const inSpec = (user: { sub?: string }) => user.sub ?? '';
TS
  (cd "$IDENT_DIR" && semgrep --metrics=off --quiet --json \
    --config "$REPO_ROOT/.claude/semgrep/brightpath-invariants.yml" . \
    >report.json 2>report.err)
  IDENT_PATHS=$(python3 - "$IDENT_DIR/report.json" <<'PY'
import json, sys
hits = [r for r in json.load(open(sys.argv[1]))["results"]
        if r["check_id"].endswith("brightpath-no-empty-identity-coercion")]
print(",".join(sorted("%s:%d" % (r["path"].split("/")[-1], r["start"]["line"]) for r in hits)))
PY
)
  if [ "$IDENT_PATHS" = "positive.ts:10,positive.ts:11,positive.ts:12,positive.ts:13,positive.ts:14,positive.ts:15,positive.ts:16,positive.ts:17,positive.ts:18,positive.ts:19,positive.ts:2,positive.ts:20,positive.ts:21,positive.ts:22,positive.ts:23,positive.ts:24,positive.ts:25,positive.ts:26,positive.ts:27,positive.ts:28,positive.ts:29,positive.ts:3,positive.ts:30,positive.ts:31,positive.ts:32,positive.ts:33,positive.ts:34,positive.ts:35,positive.ts:36,positive.ts:37,positive.ts:38,positive.ts:39,positive.ts:4,positive.ts:5,positive.ts:6,positive.ts:7,positive.ts:8,positive.ts:9" ]; then
    pass "empty-identity rule fires on every positive spelling (object literals, ??=, ||=, computed keys, destructuring defaults) and ignores q ?? '' and spec files"
  else
    fail "empty-identity rule fixture mismatch: $IDENT_PATHS"
  fi
elif [ "${BP_REQUIRE_SEMGREP:-}" = "1" ] || [ "${CI:-}" = "true" ]; then
  fail "semgrep not installed under CI/BP_REQUIRE_SEMGREP=1; empty-identity rule fixture cannot be skipped"
else
  printf 'SKIP: semgrep not installed; empty-identity rule fixture not run\n'
fi

if [ "$FAILURES" -ne 0 ]; then
  printf '\n%d regression assertion(s) failed\n' "$FAILURES" >&2
  exit 1
fi

printf '\nAll Semgrep gate regression assertions passed\n'
