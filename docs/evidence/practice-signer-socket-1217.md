# Practice signer socket regression — local evidence, 2026-12-17

Scope: Docker Desktop socket custody only; no application/backend source, DTO,
route, schema or production state was changed. This preserves the existing
memory-only, owner-only practice signing custody and INV-SEC-265 ordering;
there is no new product authority or release claim.

## Real transport proof

Command: `bash docs/evidence/practice-signer-socket-1217-proof.sh`
The script runs the step-7 root generator in `bp-job-p-c4f1:candidate` with
`--network none`, a fresh external mktemp run folder and an isolated named
container. It then runs the school CLI inside that same container. The UUIDs
are synthetic post-provision-shaped inputs: this is a signer transport proof,
not a claim that the complete application provisioning journey was replayed.

Measured output lines:

    PRACTICE_PROOF_HOST kernel=Darwin
    practice release root written: /out/root files=25
    PRACTICE_ROOT_SIGNER_READY private_material=memory_only socket_mode=0600
    PRACTICE_DOCKER network=none running=true
    PRACTICE_MODE path=/out/root mode=700
    PRACTICE_MODE path=/tmp/practice-signer mode=700
    PRACTICE_MODE path=/tmp/practice-signer/signer.sock mode=600
    PRACTICE_HOST_SHARE socket=absent
    PRACTICE_OUTSIDE_UID_REFUSED code=EACCES
    PRACTICE_SCHOOL_SIGNED scope=provisioned private_file_reads=none boot_policy=unchanged
    PRACTICE_SCHOOL_SCOPE synthetic_post_provision_ids=exact
    PRACTICE_PROOF_CLEANUP container=absent volumes=none-created

## Behavioral and mutation checks

Command: `node --test --test-concurrency=1 deploy/selfhost/tests/practice-school.test.mjs`
Restored output: `ℹ pass 3`, `ℹ fail 0`.
Existing assertions and the original signature/boot-policy checks were retained.
Added assertions cover initial socket mode before chmod, final mode, umask
restoration, no socket on the output share, wrong-path refusal, non-school
fields, multiple JSON objects, oversized input, unsafe directory/socket modes,
unsafe chmod result, explicit socket-dir requirements, and exact command wiring.
The school CLI also refuses a repeated write without changing the existing
signed school profile bytes.

The existing gate [71] floor was raised from 1 to 3. Running its actual
`node_test_floor` function with only the practice-school invocation (extracted
unchanged to a scratch shell file) returned `PASS (3/3, floor 3)`.

Temporary mutations, each restored:

1. Socket chmod 0600 -> 0666. Full two-test suite at that point returned
   `ℹ fail 2` and `Error: PRACTICE_SIGNER_SOCKET_MODE_REFUSED`.
2. Startup mode guard accepts 0666 instead of 0600. Command:
   `node --test --test-concurrency=1 --test-name-pattern='signer refuses readiness' deploy/selfhost/tests/practice-school.test.mjs`
   Expected failing output: `ℹ fail 1`, `0 !== 1`.
3. Directory guard accepts 0755 instead of 0700. Command:
   `node --test --test-concurrency=1 --test-name-pattern='private signer refuses outside' deploy/selfhost/tests/practice-school.test.mjs`
   Expected failing output: `ℹ fail 1`, `Error: PRACTICE_SIGNER_DIRECTORY_REFUSED`.
4. Client socket guard accepts 0666 instead of 0600. Same outside-path selector.
   Expected failing output: `ℹ fail 1`, `AssertionError [ERR_ASSERTION]: Missing expected exception.`
5. Remove root --socket-dir required guard. Same readiness selector.
   Expected failing output: `ℹ fail 1`; expected /PRACTICE_SIGNER_DIRECTORY_REQUIRED/ did not match.
6. Creation umask 0177 -> 0000. Command:
   `node --test --test-concurrency=1 --test-timeout=10000 --test-name-pattern='injected v4 root' deploy/selfhost/tests/practice-school.test.mjs`
   Expected failing output: `AssertionError [ERR_ASSERTION]: creation is private before chmod`, `511 !== 384`.
7. Remove school --socket-dir scope guard. Same readiness selector.
   Expected failing output: `ℹ fail 1`; expected /PRACTICE_SCHOOL_SCOPE_INVALID/ did not match.

## Other verification

The combined practice-school/publication-driver/custodian-run command returned
`ℹ pass 32`, `ℹ fail 0`.

Command: `node backend/node_modules/eslint/bin/eslint.js --config deploy/selfhost/eslint.config.mjs --max-warnings 0 deploy/selfhost/practice/root-custody.mjs deploy/selfhost/practice/gen-practice-release-root.mjs deploy/selfhost/practice/rehearsal.mjs deploy/selfhost/tests/practice-school.test.mjs`
The command exited 0 with no diagnostics (root cwd is required to avoid ESLint
ignoring files outside its base path).

Command: `node scripts/check-backend-jest-mount-scope.mjs`
Output: `PASS: 6994 backend jest specs read only inside backend/ (INV-VERIFY-097)`.

Command: `node scripts/check-tenancy-invariants.mjs --selftest && node scripts/check-tenancy-invariants.mjs && node scripts/security-inventories.mjs --check`
Output: `selftest OK: 38 probe and ratchet cases hold`;
`security inventories: current`.

Command: `nice -n 10 python3 -B scripts/test_brightpath_semgrep_rules.py`
Output: `PASS: Semgrep rule behavior + 57 live mutation proofs (receiver alias, cross-surface parseFloat, calendar-day exclusion, service-layer IDOR, raw-SQL injection sinks; INV-CONC-037 void-function $queryRaw)`.

### Tests naming the changed gate script

Each command below was run separately. Every listed command returned exit 0;
these are the verbatim summary lines from those executions.

Command: `nice -n 10 node --test --test-concurrency=1 scripts/runtime-toolchain.test.mjs`

    ℹ tests 19
    ℹ pass 19
    ℹ fail 0
    ℹ cancelled 0
    ℹ skipped 0
    ℹ duration_ms 111.232667

Command: `nice -n 10 node --test --test-concurrency=1 scripts/g62-flutter-workflow.test.mjs`

    ℹ tests 1
    ℹ pass 1
    ℹ fail 0
    ℹ cancelled 0
    ℹ skipped 0
    ℹ duration_ms 14264.387042

Command: `nice -n 10 node --test --test-concurrency=1 scripts/r122-verification-wiring.test.mjs`

    ℹ tests 58
    ℹ pass 58
    ℹ fail 0
    ℹ cancelled 0
    ℹ skipped 0
    ℹ duration_ms 1247.609083

Command: `nice -n 10 node --test --test-concurrency=1 scripts/test-edge-functions.test.mjs`

    ℹ tests 8
    ℹ pass 8
    ℹ fail 0
    ℹ cancelled 0
    ℹ skipped 0
    ℹ duration_ms 793.062542

Command: `nice -n 10 node --test --test-concurrency=1 scripts/quick-verify.test.mjs`

    ℹ tests 3
    ℹ pass 3
    ℹ fail 0
    ℹ cancelled 0
    ℹ skipped 0
    ℹ duration_ms 83.075458

Command: `nice -n 10 node --test --test-concurrency=1 scripts/loop-graph/graph.test.mjs`

    ℹ tests 27
    ℹ pass 27
    ℹ fail 0
    ℹ cancelled 0
    ℹ skipped 0
    ℹ duration_ms 476.479084

Command: `nice -n 10 node --test --test-concurrency=1 scripts/feature-80-fr-012-container-iac-scan.test.mjs`

    ℹ tests 20
    ℹ pass 20
    ℹ fail 0
    ℹ cancelled 0
    ℹ skipped 0
    ℹ duration_ms 3519.842042

Command: `nice -n 10 node --test --test-concurrency=1 scripts/ci-local-gates-receipt.test.mjs`

    ℹ tests 8
    ℹ pass 8
    ℹ fail 0
    ℹ cancelled 0
    ℹ skipped 0
    ℹ duration_ms 4800.76475

Command: `nice -n 10 node --test --test-concurrency=1 scripts/check-pr-spec-contract.test.mjs`

    ℹ tests 105
    ℹ pass 105
    ℹ fail 0
    ℹ cancelled 0
    ℹ skipped 0
    ℹ duration_ms 14432.036708

Command: `nice -n 10 node --test --test-concurrency=1 scripts/backend-build-receipt.test.mjs`

    ℹ tests 27
    ℹ pass 27
    ℹ fail 0
    ℹ cancelled 0
    ℹ skipped 0
    ℹ duration_ms 12666.046208

Command: `nice -n 10 node --test --test-concurrency=1 scripts/check-spec-traceability-duplicate-gates.test.mjs`

    ℹ tests 2
    ℹ pass 2
    ℹ fail 0
    ℹ cancelled 0
    ℹ skipped 0
    ℹ duration_ms 5596.545833

Command: `nice -n 10 node --test --test-concurrency=1 scripts/portal-shard-runner.test.mjs`

    ℹ tests 4
    ℹ pass 4
    ℹ fail 0
    ℹ cancelled 0
    ℹ skipped 0
    ℹ duration_ms 1261.447084

Command: `nice -n 10 node --test --test-concurrency=1 scripts/portal-vercel-routing.test.mjs`

    ℹ tests 9
    ℹ pass 9
    ℹ fail 0
    ℹ cancelled 0
    ℹ skipped 0
    ℹ duration_ms 809.098625

Command: `nice -n 10 node --test --test-concurrency=1 scripts/checker-removal-wiring.test.mjs`

    ℹ tests 45
    ℹ pass 45
    ℹ fail 0
    ℹ cancelled 0
    ℹ skipped 0
    ℹ duration_ms 54785.883209

Command: `nice -n 10 node --test --test-concurrency=1 scripts/backend-build-artifact.test.mjs`

    ℹ tests 8
    ℹ pass 8
    ℹ fail 0
    ℹ cancelled 0
    ℹ skipped 0
    ℹ duration_ms 211.536542

Command: `nice -n 10 node --test --test-concurrency=1 scripts/script-tests-registered.test.mjs`

    ℹ tests 10
    ℹ pass 10
    ℹ fail 0
    ℹ cancelled 0
    ℹ skipped 0
    ℹ duration_ms 127.143875

### Long-running runner suite

The first combined gate-wiring test invocation hit its 600-second command
limit while executing scripts/masterpiece/run-round.test.mjs. Its exact line
was `[Command timed out after 600s]`; that invocation is not a pass.
A standalone retry completed successfully:

Command: `nice -n 10 node --test --test-concurrency=1 --test-reporter=tap scripts/masterpiece/run-round.test.mjs`

    # tests 54
    # pass 54
    # fail 0
    # cancelled 0
    # skipped 0
    # duration_ms 992712.552042

## Branch routing

The worker brief requested the retired `fix/*` namespace. The repository-wide
contributor rules permit only `feature/*` for a short-lived human branch, so
the change is on `feature/practice-signer-socket-20261217`, created from
`c658b4e071e06676aebe911d04c97cb19f9e4aad`. No push, merge or production
promotion was performed.
