VERDICT: ACCEPT — both findings of the ci-mirror verdict are repaired: dart/flutter demands are now bound to their real pins (and setup-flutter.sh checks the bundled Dart at run time), and gate [65] asserts full history directly.

Branch under review: feature/b80-cloud7-repair-ci-mirror-20261218 @ 2baae5eb10ff. BASE c3de3d9e88 is an ancestor (`git merge-base --is-ancestor` exit 0).
Range: d36dc1104 (reviewed in docs/evidence/verdicts/ci-mirror.md on origin/feature/b80-cloud3-verdict-ci-mirror-20261217) + repair 2baae5eb1 (6 files, +196/-25).
Verifier: independent cloud worker, 2026-12-18. No product, test, gate or spec file was changed.

## Old findings vs. this branch
1. Old 1 (should-fix: dart/flutter version check always passed). REPAIRED.
   - `scripts/ci/setup-flutter.sh:45-53,130-132`: reads `DART_VERSION` from scripts/mobile-dart-sdk.sh (same awk as the preflight) and fails closed unless the Dart on the `flutter --version` Tools line equals it. The check runs on both the cold-install and cache-reuse paths, before the stamp is written.
   - `scripts/ci/runner-image-gate-tools.test.mjs:34-52`: the demanded `flutter` must equal the .fvmrc pin and the demanded `dart` must equal DART_VERSION. setup-flutter.sh must still default to those files and contain both comparisons. A class test (lines ~262-268) moves the demand of every job-installed versioned tool (dart, deno, flutter) to 0.0.0 and requires a refusal.
   - The pin is real: the public Flutter release manifest (releases_linux.json) lists 3.50.1 with dart_sdk_version 3.14.0, which equals `scripts/mobile-dart-sdk.sh:18`. A cold install on the runner therefore passes the new check.
2. Old 2 (note, pre-existing ubuntu-latest fallback). Not addressed. It was a note outside the branch scope, and it is still true.
3. Old 3 (note: fetch-depth only enforced by the digest). REPAIRED. `historyProblems()` asserts the checkout's `fetch-depth: 0`, refuses any `--depth/--deepen/--shallow-*` or a non-zero fetch-depth in non-comment job lines, and requires the full-depth PR-base fetch. The test's hostile cases cover all of these.
4. Old 4 (merge-order note). Still applies: the repair did not touch docs/security/agent-runner-permissions.json, and `agent-runner-permissions.test.mjs` passes at this tip (20/20). Whoever merges second must still regenerate the hashes.

## New findings
1. note: `.github/workflows/code-quality-gates.yml:76`. Gate [65] does not refuse an `env: SETUP_FLUTTER_DART_PIN_FILE:` override added to the setup step (my M5: test still `# pass 7`). The reviewed job digest does catch it: `test-verification-workflow-guards.py` → `FAIL: ... local-gates-mirror differs from its exact reviewed semantic allowlist`. So the override is covered, just not by the gate that INV-VERIFY-050 names. Not blocking.
2. note: if a cold install finds a Dart mismatch, it leaves an unstamped SDK dir, and the next run fails with "exists but is unstamped". This is the same fail-closed behaviour as a Flutter mismatch, and it is consistent.

No security regression: the change is to CI scripts and tests only. It touches no secrets, no backend code and no tenant data paths.

## Hygiene
- Floors: runner-image-gate-tools 6→7 = 7 real tests; setup-flutter 7→9 = 9 real tests. Nothing was lowered.
- Of the 207 `node_test_floor` calls in scripts/ci-local-gates.sh, each is followed by its own `[ $? -ne 0 ] && fail=1` (python scan: missing []).
- `+` lines of the range contain no eslint-disable, ts-ignore, as any, .skip/.only, `|| true` or continue-on-error (grep exit 1). One assertion was changed rather than deleted: the cold-install PASS regex now also requires "with Dart X (pin X)".
- No new clause id or gate number, so there is nothing to collide with on other b80 branches or on first-school-integration.

## Commands (last lines)
- `node --test scripts/ci/runner-image-gate-tools.test.mjs` → `# pass 7` / `# fail 0`
- `node --test scripts/ci/setup-flutter.test.mjs` → `# pass 9` / `# fail 0`
- `node --test scripts/agent-runner-permissions.test.mjs` → `# pass 20` / `# fail 0`
- `bash -n scripts/ci-local-gates.sh` → exit 0
- `node scripts/check-spec-traceability.mjs` → `PASS`, exit 0 (after `pnpm install --frozen-lockfile`, `Done in 1m 1.1s`)
- `python3 scripts/test-verification-workflow-guards.py` → exit 1 with 3 FAIL lines: check-production-licenses proof-step env, gitleaks-database-uri-rule (no gitleaks here) and session-custody-store-scan 20/22. These are the same environmental failures the original verdict recorded at BASE, and none is the local-gates digest. Its `PASS: scripts/ci/setup-flutter.test.mjs (9/9, floor 9)`.

## Own mutation proofs (each restored with cp from a saved copy; final `git status` clean, 7/7 and 9/9)
- M1 setup-flutter.sh Dart comparison → `true || die`: setup-flutter test exit 1 (`# fail 1`); gate [65] test `# fail 2` ("no longer compares").
- M2 awk Tools-line parser looks for "Dartx": setup-flutter test `# fail 5`.
- M3 gate [65] `setupFlutterVersion` returns null for dart: `# fail 1` (the class check catches "dart accepts any version").
- M4 the depth-limited-fetch regex disabled: `# fail 1`.
- M5 step `env: SETUP_FLUTTER_DART_PIN_FILE` override: gate [65] `# pass 7` (finding 1). The workflow guards catch it through the digest.

## Could not run here
- No Docker daemon, so neither `docker build` of the runner image nor a real `setup-flutter.sh` clone/bootstrap of Flutter 3.50.1. The bundled-Dart check was proven on fixtures plus the published manifest, not on a real SDK.
- The real Local gates job and the full scripts/ci-local-gates.sh. Node here is 22.23.5, not the 24.21.0 pin.
