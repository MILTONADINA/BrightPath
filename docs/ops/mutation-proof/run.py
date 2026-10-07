#!/usr/bin/env python3
"""Mutation proof for scripts/ops/restore-rehearsal*.mjs and the target guard of
the prepared staging smoke workflow (INV-VERIFY-001).

For each mutation: apply one textual edit to one source file, run the focused
hermetic tests, restore the file byte for byte, run the same tests again. A
mutation is KILLED when the mutated run fails and the restored run passes.

Usage (from anywhere inside the repository; needs node and gpg, no Docker):
    python3 -B docs/ops/mutation-proof/run.py            # all mutations
    python3 -B docs/ops/mutation-proof/run.py M04-header-check-removed
    python3 -B docs/ops/mutation-proof/run.py S01-portal-origin-not-compared
    python3 -B docs/ops/mutation-proof/run.py --check    # only verify that every
                                                         # target text still occurs once

It refuses to start when a file it mutates has uncommitted changes, so the
restore can never overwrite work. SIGINT, SIGTERM and SIGHUP restore the file
before exiting; only SIGKILL (or a power cut) can leave a mutation applied, and
then `git diff scripts/ops` shows it: discard it with `git restore <file>`. Never
commit while it runs (run it in a scratch worktree if you keep working). Output
is one JSON object per line; the committed record of the full run is
results-2026-10-07.jsonl. Use `python3 -B` so no bytecode directory appears.
"""
import json
import os
import re
import signal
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
SMOKE_TEST = "scripts/ops/staging-smoke-guard.test.mjs"
SMOKE = "docs/ops/pending-bound-edits/staging-smoke.yml.proposed"
BACKUP = "docs/ops/pending-bound-edits/backup-database.yml.proposed"
S = "scripts/ops/"
RUN = S + "restore-rehearsal-run.mjs"
RUNNER = S + "restore-rehearsal-runner.mjs"
CORE = S + "restore-rehearsal-core.mjs"
VERIFY = S + "restore-rehearsal-verify.mjs"
MAIN = S + "restore-rehearsal.mjs"

# (id, file, exact old text (must occur once), new text, --test-name-pattern)
M = [
 ('M01-network-none-dropped', RUNNER, "          '--network',\n          'none',\n", "          '--network',\n          'bridge',\n", 'clean restore passes'),
 ('M02-env-allowlist-bypassed', RUNNER, "for (const name of ENV_ALLOWLIST) if (source[name] !== undefined) env[name] = source[name];", "for (const name of Object.keys(source)) env[name] = source[name];", 'caller environment never reaches docker'),
 ('M03-quoted-values-not-redacted', CORE, "message = message.replace(/\"(?:[^\"]|\"\")*\"/g, '<q>');", "message = message;", 'no data value survives|unexpected diagnostics fail'),
 ('M04-header-check-removed', RUN, "  if (!scan.headerPresent) {\n    failures.push", "  if (false) {\n    failures.push", 'artifact integrity failures|missing header'),
 ('M05-byte-floor-removed', RUN, "  if (scan.gzBytes < options.minBytes) {\n    failures.push", "  if (false) {\n    failures.push", 'artifact integrity failures|exactly the floor'),
 ('M06-table-floor-removed', RUN, "  if (scan.createTableStatements < options.minTables) {\n    failures.push", "  if (false) {\n    failures.push", 'artifact integrity failures|exactly the floor'),
 ('M07-target-starts-despite-bad-artifact', RUN, "if (receipt.failures.length === 0 && !supervisor.stopped) {", "if (!supervisor.stopped) {", 'artifact integrity failures'),
 ('M08-container-not-removed', RUN, "        removed = await docker.remove(target.name);\n        if (!removed) leftover = target.name;", "        removed = true;\n        if (!removed) leftover = target.name;", 'clean restore passes|a failing psql'),
 ('M09-sentinel-always-ok', VERIFY, "const ok = rows !== null && rows >= sentinel.minRows;", "const ok = true;", 'each failure class is detected'),
 ('M10-copy-data-counted-as-ddl', CORE, "    if (this.inCopy) {\n      if (length === 2", "    if (false) {\n      if (length === 2", 'counts DDL outside COPY'),
 ('M11-every-error-accepted', CORE, "disposition: accepted ? 'accepted' : 'unexpected',", "disposition: 'accepted',", 'long messages are bounded|unexpected diagnostics fail'),
 ('M12-passphrase-env-not-validated', CORE, "else if (!ENV_NAME.test(raw.passphraseEnv)) {", "else if (false) {", 'refuses malformed input'),
 ('M13-decryptor-exit-status-ignored', RUNNER, "if (spawnError || code !== 0) {", "if (spawnError) {", 'artifact integrity failures|a failing decryption filter'),
 ('M14-receipt-overwrite-precheck-removed', MAIN, "if (existsSync(receiptPath)) {", "if (false) {", 'receipts are never overwritten'),
 ('M15-artifact-change-undetected', RUN, "if (second.ciphertext.digest() !== receipt.artifact.ciphertext_sha256 || sql.digest() !== receipt.artifact.sql_sha256) {", "if (false) {", 'changes between the integrity pass'),
 ('M16-missing-tables-undetected', VERIFY, "if (verification.tables_total < opts.createTableStatements) {", "if (false) {", 'each failure class is detected|a failing psql'),
 ('M17-integrity-exit-code-wrong', RUN, "if (failures.some((f) => INTEGRITY_CODES.has(f.code))) return EXIT.INTEGRITY;", "if (failures.some((f) => INTEGRITY_CODES.has(f.code))) return EXIT.FAIL;", 'artifact integrity failures'),
 ('M18-timeout-not-reported', RUN, "if (timedOut) failOnce('timeout'", "if (false) failOnce('timeout'", 'stuck restore is killed'),
 ('M19-terse-verbosity-dropped', RUNNER, "'-v',\n        'VERBOSITY=terse',", "'-v',\n        'VERBOSITY=default',", 'clean restore passes'),
 ('M20-tmpfs-dropped', RUNNER, "'--tmpfs',", "'--ulimit',", 'clean restore passes'),
 ('M21-dump-not-delivered', RUNNER, "stdio: ['pipe', 'ignore', 'pipe'],\n      });\n      supervisor?.track(child);\n      const templates", "stdio: ['ignore', 'ignore', 'pipe'],\n      });\n      supervisor?.track(child);\n      const templates", 'clean restore passes'),
 ('M22-default-byte-floor-lowered', CORE, "  minBytes: 102400,\n  minTables: 100,\n  tmpfsSize", "  minBytes: 1024,\n  minTables: 100,\n  tmpfsSize", 'defaults carry the production floors'),
 ('M23-default-image-drifts', CORE, "image: 'public.ecr.aws/supabase/postgres:17.6.1.054',", "image: 'public.ecr.aws/supabase/postgres:17.6.1.000',", 'default image is the production'),
 ('M24-sigint-handler-removed', MAIN, "  process.on('SIGINT', onInt);\n  process.on('SIGTERM', onTerm);", "  /* no signal handlers */", 'SIGINT stops the rehearsal'),
 # ---- the seven survivors of the independent review, and what the fixes added
 ('M25-gpg-passphrase-in-argv', RUNNER, "    args = gpgArgs(options.passphraseEnv);", "    args = options.passphraseEnv ? ['--batch', '--quiet', '--no-tty', '--pinentry-mode', 'loopback', '--passphrase', env[options.passphraseEnv], '--decrypt'] : gpgArgs(null);", 'gpg gets the passphrase on fd 3 only'),
 ('M26-gpg-gets-whole-environment', RUNNER, "    env: childEnv(env),\n    stdio: ['pipe', 'pipe', 'ignore', ...(passphrase ? ['pipe'] : [])],", "    env: options.decrypt === 'gpg' ? env : childEnv(env),\n    stdio: ['pipe', 'pipe', 'ignore', ...(passphrase ? ['pipe'] : [])],", 'gpg gets the passphrase on fd 3 only'),
 ('M27-filter-gets-whole-environment', RUNNER, "    env: childEnv(env),\n    stdio: ['pipe', 'pipe', 'ignore', ...(passphrase ? ['pipe'] : [])],", "    env: options.decrypt === 'gpg' ? childEnv(env) : env,\n    stdio: ['pipe', 'pipe', 'ignore', ...(passphrase ? ['pipe'] : [])],", 'gpg gets the passphrase on fd 3 only'),
 ('M28-removal-not-confirmed-with-ps', RUNNER, "if (listed !== null && listed.code === 0 && listed.stdout.trim() === '') return true;", "if (true) return true;", 'cannot be confirmed removed'),
 ('M29-cleanup-failure-not-recorded', RUN, "    if (leftover) {", "    if (false) {", 'cannot be confirmed removed'),
 ('M30-leftover-warning-not-printed', MAIN, "  if (result.leftover) {", "  if (false) {", 'cannot be confirmed removed'),
 ('M31-one-table-without-rls-is-enough', VERIFY, "verification.rls_disabled_tables > 0) {", "verification.rls_disabled_tables > 1) {", 'every boundary is decided exactly'),
 ('M32-sentinel-at-minimum-fails', VERIFY, "const ok = rows !== null && rows >= sentinel.minRows;", "const ok = rows !== null && rows > sentinel.minRows;", 'every boundary is decided exactly'),
 ('M33-declared-table-count-off-by-one', VERIFY, "if (verification.tables_total < opts.createTableStatements) {", "if (verification.tables_total <= opts.createTableStatements) {", 'every boundary is decided exactly'),
 ('M34-exact-count-not-compared', VERIFY, "const ok = actual === expected;", "const ok = true;", 'every boundary is decided exactly|each failure class is detected'),
 ('M35-receipt-mode-loosened', RUN, "{ flag: 'wx', mode: 0o600 }", "{ flag: 'wx', mode: 0o666 }", 'a receipt is created exclusively|a clean restore passes'),
 ('M36-receipt-not-exclusive', RUN, "{ flag: 'wx', mode: 0o600 }", "{ flag: 'w', mode: 0o600 }", 'a receipt is created exclusively'),
 ('M37-operator-control-characters-allowed', CORE, " || /[\\u0000-\\u001f\\u007f]/.test(raw.operator)) {", ") {", 'operator label|refuses malformed input'),
 ('M38-operator-length-limit-off-by-one', CORE, "if (raw.operator.length > 80", "if (raw.operator.length > 81", 'operator label|refuses malformed input'),
 # ---- completeness of a dump
 ('M39-byte-floor-off-by-one', RUN, "  if (scan.gzBytes < options.minBytes) {\n    failures.push", "  if (scan.gzBytes <= options.minBytes) {\n    failures.push", 'exactly the floor'),
 ('M40-table-floor-off-by-one', RUN, "  if (scan.createTableStatements < options.minTables) {\n    failures.push", "  if (scan.createTableStatements <= options.minTables) {\n    failures.push", 'exactly the floor'),
 ('M41-trailer-not-detected', CORE, "    if (TRAILER.test(start)) this.trailerLine = this.lines;", "    if (false) this.trailerLine = this.lines;", 'completion trailer|counts DDL outside COPY|artifact integrity failures'),
 ('M42-trailer-window-widened', CORE, "const TRAILER_WINDOW_LINES = 10;", "const TRAILER_WINDOW_LINES = 1000;", 'completion trailer'),
 ('M43-trailer-not-required', RUN, "  if (!scan.trailerPresent) {\n    failures.push", "  if (false) {\n    failures.push", 'artifact integrity failures|missing header'),
 ('M44-trailer-failure-exit-code', RUN, "  'header-missing',\n  'trailer-missing',\n", "  'header-missing',\n", 'artifact integrity failures'),
 ('M45-truncated-gzip-accepted', CORE, "await pipeline(source, counter, createGunzip(), scanner);", "await pipeline(source, counter, createGunzip({ finishFlush: 2 }), scanner);", 'gzip errors are classified|artifact integrity failures'),
 # ---- the recovery point
 ('M46-negative-rpo-reported-as-zero', CORE, "  if (seconds < 0) return { target_time", "  if (false) return { target_time", 'later than the assumed loss time|zero at the same instant'),
 ('M47-rpo-invalid-not-recorded', RUN, "if (dumpInstant.at && receipt.rpo.observed_seconds === null) {", "if (false) {", 'fails with rpo-invalid'),
 ('M48-reversed-instants-accepted', CORE, "if (options.dumpTakenAt && options.targetTime && Date.parse(options.targetTime) < Date.parse(options.dumpTakenAt)) {", "if (false) {", 'refuses malformed input'),
 # ---- redaction
 ('M49-redaction-backstop-removed', CORE, "if (/[\"']/.test(message) || original.includes('\"\"') || /=\\((?!<q>\\))/.test(message)) {", "if (false) {", 'spans lines'),
 ('M50-hex-bytes-not-masked', CORE, "  message = message.replace(/\\b0[xX][0-9a-fA-F]+(?:\\s+0[xX][0-9a-fA-F]+)*/g, '<hex>');\n", "", 'spans lines'),
 ('M51-doubled-quote-not-cut', CORE, "|| original.includes('\"\"') ||", "||", 'spans lines'),
 ('M52-key-fragment-not-cut', CORE, " || /=\\((?!<q>\\))/.test(message)) {", ") {", 'spans lines'),
 ('M53-single-quoted-spans-not-redacted', CORE, "message = message.replace(/'(?:[^']|'')*'/g, '<q>');", "message = message;", 'no data value survives'),
 # ---- where the plaintext dump goes
 ('M54-remote-endpoint-accepted', RUN, "if (!LOCAL_ENDPOINTS.includes(kind) && !allowRemoteDocker) {", "if (false) {", 'not local is refused'),
 ('M55-allow-remote-flag-ignored', RUN, "if (!LOCAL_ENDPOINTS.includes(kind) && !allowRemoteDocker) {", "if (!LOCAL_ENDPOINTS.includes(kind)) {", 'not local is refused'),
 ('M56-any-tcp-host-is-loopback', RUNNER, "['localhost', '127.0.0.1', '[::1]'].includes(tcp[1].toLowerCase())", "true", 'only a local socket|not local is refused'),
 ('M57-selftest-skips-endpoint-check', MAIN, "    await dockerEndpointOrRefuse(docker, options);\n", "", 'not local is refused'),
 # ---- interruption and cleanup
 ('M58-signal-latch-not-set', RUNNER, "    this.aborted = true;\n    this.killAll();", "    this.aborted = false;\n    this.killAll();", 'SIGINT while'),
 ('M59-guard-never-refuses', RUNNER, "if (supervisor?.aborted) throw new RehearsalError('interrupted'", "if (false) throw new RehearsalError('interrupted'", 'SIGINT while'),
 ('M60-cleanup-subject-to-the-guard', RUNNER, "await run(['rm', '-f', name], {}, { cleanup: true, timeoutMs: 60_000 })", "await run(['rm', '-f', name], {}, { cleanup: false, timeoutMs: 60_000 })", 'SIGINT while'),
 ('M61-keep-honoured-on-interrupt', RUN, "if (options.keep && !interrupted) {", "if (options.keep) {", 'SIGINT while the target is still starting'),
 ('M62-removal-not-retried', RUNNER, "attempt < 3; attempt += 1", "attempt < 1; attempt += 1", 'cannot be confirmed removed'),
 ('M63-cleanup-needs-a-ready-target', RUN, "    if (target) {\n      if (options.keep", "    if (target && receipt.target.server_version) {\n      if (options.keep", 'docker run that fails|SIGINT while docker run'),
 ('M64-signal-handlers-fire-once', MAIN, "  process.on('SIGINT', onInt);\n  process.on('SIGTERM', onTerm);", "  process.once('SIGINT', onInt);\n  process.once('SIGTERM', onTerm);", 'second signal during cleanup'),
 ('M65-start-failure-exit-code', RUN, "const ENVIRONMENT_CODES = new Set(['target-start-failed', 'docker-unavailable', 'image-unavailable']);", "const ENVIRONMENT_CODES = new Set(['docker-unavailable', 'image-unavailable']);", 'docker run that fails'),
 ('M66-published-port-added', RUNNER, "          '--label',\n          CONTAINER_LABEL,", "          '-p',\n          '5432:5432',\n          '--label',\n          CONTAINER_LABEL,", 'clean restore passes'),
 ('M67-host-mount-added', RUNNER, "          '--label',\n          CONTAINER_LABEL,", "          '-v',\n          '/tmp:/host-tmp',\n          '--label',\n          CONTAINER_LABEL,", 'clean restore passes'),
 ('M68-allowlist-gains-database-url', RUNNER, "  'GNUPGHOME',\n  'GPG_TTY',\n]);", "  'GNUPGHOME',\n  'GPG_TTY',\n  'DATABASE_URL',\n]);", 'caller environment never reaches docker|names exactly the variables'),
 ('M69-interrupted-exit-code', RUN, "exitCode: interrupted ? EXIT.INTERRUPTED : exitCodeFor(receipt.failures),", "exitCode: exitCodeFor(receipt.failures),", 'SIGINT'),
 ('M70-spawns-allowed-after-a-signal', RUNNER, "    if (!cleanup) {\n      try {\n        stopIfStopped(supervisor);", "    if (false) {\n      try {\n        stopIfStopped(supervisor);", 'SIGINT stops the rehearsal'),
 ('M71-psql-output-not-discarded', RUNNER, "        '-o',\n        '/dev/null',", "        '-o',\n        '/tmp/rehearsal-out.txt',", 'clean restore passes'),
 ('M72-psql-context-not-suppressed', RUNNER, "'SHOW_CONTEXT=never',", "'SHOW_CONTEXT=always',", 'clean restore passes'),
 # ---- options and inputs that only a mutation can prove are wired
 ('M73-counts-file-not-validated', MAIN, "if (!ref || !Number.isSafeInteger(value) || value < 0) {", "if (false) {", 'expect-counts file that is not'),
 ('M74-other-image-reported-as-production', RUN, "'matches-production-image' : 'non-production-image';", "'matches-production-image' : 'matches-production-image';", 'options reach the run'),
 ('M75-operator-label-not-recorded', RUN, "receipt.operator = options.operator;", "receipt.operator = null;", 'options reach the run'),
 ('M76-json-receipt-not-printed', MAIN, "  if (options.json) {", "  if (false) {", 'options reach the run'),
 ('M77-tmpfs-size-ignored', RUNNER, "`/var/lib/postgresql/data:rw,size=${tmpfsSize}`,", "`/var/lib/postgresql/data:rw,size=4g`,", 'options reach the run'),
 ('M78-timeout-lower-bound-dropped', CORE, "parseIntFlag('--timeout-sec', raw.timeoutSec, 5, 86_400, errors)", "parseIntFlag('--timeout-sec', raw.timeoutSec, 0, 86_400, errors)", 'refuses malformed input'),
 ('M79-duplicate-value-flag-accepted', CORE, "      if (seen.has(key)) errors.push(badValue(name, 'given more than once'));", "      /* duplicates allowed */", 'refuses malformed input'),
 ('M80-psql-connection-failure-ignored', RUN, "if (restored.connectionFailure || (restored.code !== 0 && !restored.streamError)) {", "if (restored.code !== 0 && !restored.streamError) {", 'connection failure'),
]

# The target guard of the prepared staging smoke workflow (its own test file).
SM = [
 ('S01-portal-origin-not-compared', SMOKE, '          if [ "$portal" != "$allowed_portal" ]; then', '          if false; then', 'refused for the portal|swapping|look-alike'),
 ('S02-backend-origin-not-compared', SMOKE, '          if [ "$backend" != "$allowed_backend" ]; then', '          if false; then', 'refused for the backend|swapping'),
 ('S03-unset-variable-defaults-to-the-input', SMOKE, '"${STAGING_PORTAL_ORIGIN:-}" 2> /dev/null)"', '"${STAGING_PORTAL_ORIGIN:-$PORTAL_URL_INPUT}" 2> /dev/null)"', 'unset or empty owner variable'),
 ('S04-owner-variable-not-normalized', SMOKE, 'allowed_backend="$(python3 scripts/validate-vercel-deployment-url.py "${STAGING_BACKEND_ORIGIN:-}" 2> /dev/null)"', 'allowed_backend="${STAGING_BACKEND_ORIGIN:-}"', 'malformed owner variable|unset or empty owner variable|same origins pass'),
 ('S05-secret-exposed-to-every-step', SMOKE, "      STAGING_BACKEND_ORIGIN: ${{ vars.STAGING_BACKEND_ORIGIN }}\n    steps:", "      STAGING_BACKEND_ORIGIN: ${{ vars.STAGING_BACKEND_ORIGIN }}\n      PROTECTION_BYPASS: ${{ secrets.STAGING_PROTECTION_BYPASS }}\n    steps:", 'no secret is exposed'),
 ('S06-script-path-named-in-a-run-block', BACKUP, "The restore-rehearsal tool (see\n            # docs/ops/BACKUP_AND_RESTORE.md, section 6) reads it", "scripts/ops/restore-rehearsal.mjs (see\n            # docs/ops/BACKUP_AND_RESTORE.md, section 6) reads it", 'name no repository script'),
]
ALL = [m + (TEST,) for m in M] + [m + (SMOKE_TEST,) for m in SM]


def run_tests(pattern, test):
    env = dict(os.environ)
    env.pop("BP_RESTORE_REHEARSAL_E2E", None)
    p = subprocess.run(
        ["node", "--test", "--test-reporter=tap", "--test-name-pattern", pattern, test],
        cwd=ROOT, env=env, capture_output=True, text=True, timeout=900,
    )
    out = p.stdout
    def num(label):
        found = re.search(r"^# %s (\d+)" % label, out, re.M)
        return int(found.group(1)) if found else -1
    failing = re.findall(r"^\s*not ok \d+ - (.+)$", out, re.M)
    return p.returncode, num("tests"), num("pass"), num("fail"), failing[:4]


def _terminate(signum, _frame):
    """SIGTERM and SIGHUP end the process without unwinding by default, which would leave
    the mutation applied; turn them into an exit that runs the `finally` that restores."""
    raise SystemExit(128 + signum)


def check():
    """Every target text must occur exactly once; ids must be unique and numbered 1..N."""
    problems = 0
    ids = [m[0] for m in ALL]
    if len(set(ids)) != len(ids):
        print(json.dumps({"error": "duplicate mutation ids"}))
        problems += 1
    for prefix in ("M", "S"):
        numbers = sorted(int(i.split("-")[0][1:]) for i in ids if i.startswith(prefix))
        if numbers != list(range(1, len(numbers) + 1)):
            print(json.dumps({"error": "%s numbers are not 1..%d without gaps" % (prefix, len(numbers))}))
            problems += 1
    for mid, rel, old, new, pattern, test in ALL:
        text = open(os.path.join(ROOT, rel), encoding="utf-8").read()
        count = text.count(old)
        if count != 1 or old == new:
            print(json.dumps({"id": mid, "error": "target text occurs %d times (or is unchanged)" % count}))
            problems += 1
    print(json.dumps({"checked": len(ALL), "problems": problems}))
    return 1 if problems else 0


def main(selected):
    for mid, rel, old, new, pattern, test in ALL:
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
            mutated = run_tests(pattern, test)
        finally:
            open(path, "w", encoding="utf-8").write(original)
        restored = run_tests(pattern, test)
        killed = mutated[0] != 0 and mutated[3] > 0 and restored[0] == 0 and restored[3] == 0 and restored[1] > 0
        print(json.dumps({
            "id": mid, "file": rel,
            "mutated": {"exit": mutated[0], "tests": mutated[1], "pass": mutated[2], "fail": mutated[3], "failing": mutated[4]},
            "restored": {"exit": restored[0], "tests": restored[1], "pass": restored[2], "fail": restored[3]},
            "verdict": "KILLED" if killed else "SURVIVED-or-RESTORE-FAILED",
        }), flush=True)
    return 0


if __name__ == "__main__":
    signal.signal(signal.SIGTERM, _terminate)
    signal.signal(signal.SIGHUP, _terminate)
    args = sys.argv[1:]
    if args == ["--check"]:
        sys.exit(check())
    sys.exit(main(set(args)))
