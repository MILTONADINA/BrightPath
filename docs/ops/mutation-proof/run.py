#!/usr/bin/env python3
"""Mutation proof for scripts/ops/restore-rehearsal*.mjs (INV-VERIFY-001).

For each mutation: apply one textual edit to one source file, run the focused
hermetic tests, restore the file byte for byte, run the same tests again. A
mutation is KILLED when the mutated run fails and the restored run passes.

Usage (from anywhere inside the repository; needs node and gpg, no Docker):
    python3 -B docs/ops/mutation-proof/run.py            # all mutations
    python3 -B docs/ops/mutation-proof/run.py M04-header-check-removed

It refuses to start when a file it mutates has uncommitted changes, so the
restore can never overwrite work. If a run is killed half way, `git diff
scripts/ops` shows the mutation; discard it with `git restore <file>`.
Output is one JSON object per line; the committed record of the first full run
is results-2026-10-07.jsonl. Use `python3 -B` so no bytecode directory appears.
"""
import json
import os
import re
import subprocess
import sys

ROOT = subprocess.run(
    ["git", "rev-parse", "--show-toplevel"],
    cwd=os.path.dirname(os.path.abspath(__file__)),
    capture_output=True,
    text=True,
    check=True,
).stdout.strip()
TEST = "scripts/ops/restore-rehearsal.test.mjs"
S = "scripts/ops/"

# (id, file, exact old text (must occur once), new text, --test-name-pattern)
M = [
 ('M01-network-none-dropped', S+'restore-rehearsal-runner.mjs', "          '--network',\n          'none',\n", "          '--network',\n          'bridge',\n", 'clean restore passes'),
 ('M02-env-allowlist-bypassed', S+'restore-rehearsal-runner.mjs', "for (const name of ENV_ALLOW) if (source[name] !== undefined) env[name] = source[name];", "for (const name of Object.keys(source)) env[name] = source[name];", 'caller environment never reaches docker'),
 ('M03-quoted-values-not-redacted', S+'restore-rehearsal-core.mjs', "message = message.replace(/\"(?:[^\"]|\"\")*\"/g, '<q>');", "message = message;", 'no data value survives|unexpected diagnostics fail'),
 ('M04-header-check-removed', S+'restore-rehearsal-run.mjs', "if (!scan.headerPresent) fail(", "if (false) fail(", 'artifact integrity failures'),
 ('M05-byte-floor-removed', S+'restore-rehearsal-run.mjs', "if (scan.gzBytes < options.minBytes) fail(", "if (false) fail(", 'artifact integrity failures'),
 ('M06-table-floor-removed', S+'restore-rehearsal-run.mjs', "if (scan.createTableStatements < options.minTables) {", "if (false) {", 'artifact integrity failures'),
 ('M07-target-starts-despite-bad-artifact', S+'restore-rehearsal-run.mjs', "if (receipt.failures.length === 0) {\n    try {\n      const provisionMark", "if (true) {\n    try {\n      const provisionMark", 'artifact integrity failures'),
 ('M08-container-not-removed', S+'restore-rehearsal-run.mjs', "} else removed = await docker.remove(target.name);", "} else removed = true;", 'clean restore passes|a failing psql'),
 ('M09-sentinel-always-ok', S+'restore-rehearsal-verify.mjs', "const ok = rows !== null && rows >= sentinel.minRows;", "const ok = true;", 'each failure class is detected'),
 ('M10-copy-data-counted-as-ddl', S+'restore-rehearsal-core.mjs', "    if (this.inCopy) {\n      if (length === 2", "    if (false) {\n      if (length === 2", 'counts DDL outside COPY'),
 ('M11-every-error-accepted', S+'restore-rehearsal-core.mjs', "disposition: accepted ? 'accepted' : 'unexpected',", "disposition: 'accepted',", 'long messages are bounded|unexpected diagnostics fail'),
 ('M12-passphrase-env-not-validated', S+'restore-rehearsal-core.mjs', "else if (!ENV_NAME.test(raw.passphraseEnv)) {", "else if (false) {", 'refuses malformed input'),
 ('M13-decryptor-exit-status-ignored', S+'restore-rehearsal-runner.mjs', "if (spawnError || code !== 0) {", "if (spawnError) {", 'artifact integrity failures|a failing decryption filter'),
 ('M14-receipt-overwrite-precheck-removed', S+'restore-rehearsal.mjs', "if (existsSync(receiptPath)) {", "if (false) {", 'receipts are never overwritten'),
 ('M15-artifact-change-undetected', S+'restore-rehearsal-run.mjs', "if (second.ciphertext.digest() !== receipt.artifact.ciphertext_sha256 || sql.digest() !== receipt.artifact.sql_sha256) {", "if (false) {", 'changes between the integrity pass'),
 ('M16-missing-tables-undetected', S+'restore-rehearsal-verify.mjs', "if (verification.tables_total < opts.createTableStatements) {", "if (false) {", 'each failure class is detected|a failing psql'),
 ('M17-integrity-exit-code-wrong', S+'restore-rehearsal-run.mjs', "if (failures.some((f) => INTEGRITY_CODES.has(f.code))) return EXIT.INTEGRITY;", "if (failures.some((f) => INTEGRITY_CODES.has(f.code))) return EXIT.FAIL;", 'artifact integrity failures'),
 ('M18-timeout-not-reported', S+'restore-rehearsal-run.mjs', "if (supervisor.timedOut) fail('timeout'", "if (false) fail('timeout'", 'stuck restore is killed'),
 ('M19-terse-verbosity-dropped', S+'restore-rehearsal-runner.mjs', "'-v',\n        'VERBOSITY=terse',", "'-v',\n        'VERBOSITY=default',", 'clean restore passes'),
 ('M20-tmpfs-dropped', S+'restore-rehearsal-runner.mjs', "'--tmpfs',", "'--ulimit',", 'clean restore passes'),
 ('M21-dump-not-delivered', S+'restore-rehearsal-runner.mjs', "stdio: ['pipe', 'ignore', 'pipe'],\n      });\n      supervisor?.track(child);\n      const templates", "stdio: ['ignore', 'ignore', 'pipe'],\n      });\n      supervisor?.track(child);\n      const templates", 'clean restore passes'),
 ('M22-default-byte-floor-lowered', S+'restore-rehearsal-core.mjs', "  minBytes: 102400,\n  minTables: 100,\n  tmpfsSize", "  minBytes: 1024,\n  minTables: 100,\n  tmpfsSize", 'defaults carry the production floors'),
 ('M23-default-image-drifts', S+'restore-rehearsal-core.mjs', "image: 'public.ecr.aws/supabase/postgres:17.6.1.054',", "image: 'public.ecr.aws/supabase/postgres:17.6.1.000',", 'default image is the production'),
 ('M24-sigint-handler-removed', S+'restore-rehearsal.mjs', "  process.once('SIGINT', onSignal);\n  process.once('SIGTERM', onSignal);", "  /* no signal handlers */", 'SIGINT stops the rehearsal'),
]


def run_tests(pattern):
    env = dict(os.environ)
    env.pop("BP_RESTORE_REHEARSAL_E2E", None)
    p = subprocess.run(
        ["node", "--test", "--test-reporter=tap", "--test-name-pattern", pattern, TEST],
        cwd=ROOT, env=env, capture_output=True, text=True, timeout=600,
    )
    out = p.stdout
    def num(label):
        found = re.search(r"^# %s (\d+)" % label, out, re.M)
        return int(found.group(1)) if found else -1
    failing = re.findall(r"^\s*not ok \d+ - (.+)$", out, re.M)
    return p.returncode, num("tests"), num("pass"), num("fail"), failing[:4]


def main(selected):
    for mid, rel, old, new, pattern in M:
        if selected and mid not in selected:
            continue
        path = os.path.join(ROOT, rel)
        dirty = subprocess.run(["git", "diff", "--quiet", "--", rel], cwd=ROOT).returncode != 0
        if dirty:
            print(json.dumps({"id": mid, "error": "uncommitted changes in " + rel}))
            return 2
        original = open(path, encoding="utf-8").read()
        if original.count(old) != 1:
            print(json.dumps({"id": mid, "error": "target text occurs %d times" % original.count(old)}))
            return 2
        try:
            open(path, "w", encoding="utf-8").write(original.replace(old, new))
            mutated = run_tests(pattern)
        finally:
            open(path, "w", encoding="utf-8").write(original)
        restored = run_tests(pattern)
        killed = mutated[0] != 0 and mutated[3] > 0 and restored[0] == 0 and restored[3] == 0 and restored[1] > 0
        print(json.dumps({
            "id": mid, "file": rel,
            "mutated": {"exit": mutated[0], "tests": mutated[1], "pass": mutated[2], "fail": mutated[3], "failing": mutated[4]},
            "restored": {"exit": restored[0], "tests": restored[1], "pass": restored[2], "fail": restored[3]},
            "verdict": "KILLED" if killed else "SURVIVED-or-RESTORE-FAILED",
        }), flush=True)
    return 0


if __name__ == "__main__":
    sys.exit(main(set(sys.argv[1:])))
