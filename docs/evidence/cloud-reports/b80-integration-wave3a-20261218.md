INTEGRATION WAVE 3a: head 98d5453c42, 19 commits (18 picked + 1 merge repair) from 6 branches on base b7350083dd, checks FAILED: test-verification-workflow-guards.py (gitleaks absent, same 2 failures on base) and ADR-012 driver 1 error (*.localhost does not resolve in this container); all others pass

DELIVER feature/b80-integration-wave3a-20261218; head before this report commit: 98d5453c42. BASE origin/feature/b80-integration-wave2-20261218 = b7350083dd (confirmed).

Picked (git cherry -v; "-" = already in BASE by patch-id; BASE holds no revert of any of them):
- cloud7-repair-row-builds @0249dcff3a: 3d6f1e4fbc 0710cece4d 8cd46eddcb 0249dcff3a (5 present skipped)
- cloud9-census-omission-loop-b @8deaa0b52d: 8deaa0b52d
- seed-platform-grantee @2d607ec1e3: 2d607ec1e3
- flutter-tool-tests-gated @e4a8d7f293: e4a8d7f293 (8 present skipped)
- cloud7-repair-account-status @afedf3b567: c19ed5833b afedf3b567 (5 present skipped)
- cloud7-repair-draft-small-fixes @a179245f49: 3ad19faf27 fa126cf560 57aeebe7ba 29a6335a61 dd1be233de 7bb4e8952e 9d9cc89343 ccbea63d47 a179245f49
Pushed after every branch.

Conflicts:
- PLATFORM_INVARIANTS_SPEC.md INV-VERIFY-062 (e4a8d7f293): HEAD extended the Normative and Falsified-by with FLOOR_MISMATCH_DEBT and the run_proof bare-import rule; branch added the Flutter-tool registration paragraph and its Falsified-by terms. Kept both: branch paragraph inserted after HEAD's text; Falsified-by = HEAD's two leading terms + branch's two terms + HEAD's tail. No id or gate renumbered.
- ci-local-gates.sh gate [40]: python_test_floor for apps/flutter/tool/test_adr012_network_driver.py raised 15 -> 21 (real count after the picks: "Ran 21 tests"), still followed by its own [ $? -ne 0 ] && fail=1.
Semantic break (no textual conflict), commit 98d5453c42: deploy/selfhost/tests/seed-platform-grantee.test.mjs asserted the literal "await bootstrap(['--provider-subject', SUBJECT"; BASE (6efc40dd9) builds bootstrapArgv once. Re-targeted to two assertions: argv starts with '--provider-subject', SUBJECT and the first call spreads bootstrapArgv. Mutation: SUBJECT->user.email exit 1; first call argv->['--x'] exit 1; restored exit 0 (# pass 4 # fail 0, floor 4).
No openapi/catalogue/lockfile/runner-permission/tenancy-baseline/workflow/eslint-config file is touched by this wave.

Checks (exit :: last line):
- pnpm install --frozen-lockfile: 0 :: Done in 1m 8.4s
- bash -n scripts/ci-local-gates.sh: 0
- check-spec-traceability.mjs: 0 :: PASS
- check-gate-floors.mjs: 0 :: PASS: all 109 gates parsed and 523 active gate sources scanned ...
- node --test script-tests-registered.test.mjs: 0 :: # pass 15 # fail 0
- test-verification-workflow-guards.py: 1 :: gitleaks-database-uri-rule.test.mjs 0/3 (spawnSync gitleaks ENOENT); identical exit 1 and pass/fail counts on BASE
- test-workflow-supply-chain.py: 0 :: PASS: workflow supply-chain contract (28 workflows, 13 hostile canaries rejected)
- check-agent-runner-permissions.mjs: 0 :: REVIEW ONLY: no runtime, host or release authorization established
- generate-operation-catalogue.mjs --check: 0 :: sha256:026a541a... count=3324 unclassified=67 check
- check-openapi-freshness.mjs: 0 :: PASS: backend/openapi.json exactly matches a fresh deterministic export
- backend jest, 17 changed specs: 0 :: Tests: 100 passed, 100 total
- portal vitest, 3 changed files: 0 :: Tests 14 passed (14)
- portal typecheck: 0 :: PASS
- seed-platform-grantee.test.mjs: 0 :: # pass 4 # fail 0
- build_blueprint_task_catalog.py --selftest: 0 :: SELFTEST PASS 10 hostile cases classified; --check: 0 :: catalogue is current
- python3 -m unittest test_adr012_network_driver: 21 tests, 1 error (socket.gaierror for auth.localhost; getent hosts auth.localhost exit 2 here)
- backend tsc at the rule's 6656 MB: exit 134 (heap OOM); at 12288 MB alone: exit 0 (no output)

Could not run in the cloud: gitleaks (not installed); *.localhost DNS for the ADR-012 d7 test; backend npm ci (exit 1: lock missing chokidar@4.0.3/readdirp@4.1.2; no picked commit touches backend/package*.json, so pre-existing; existing node_modules used); portal e2e specs (list-a-*.spec.ts) not run; Docker canonical battery not run.

Decisions for the CTO:
1. backend/package-lock.json is out of sync with package.json on BASE (npm ci EUSAGE) - who regenerates it.
2. Backend tsc needs >6656 MB heap on this tree; the RULES command should raise the limit or the tree be split.

LESSONS:
- literal-shape assertion broken by a parallel refactor | re-targeted, mutation-proved both ways | seed-platform-grantee.test.mjs asserts a source literal of another file written on an older base | class check: run every picked test file after the picks (step 3 already does) - no new gate | mutation above
- tsc OOM at 6656 MB | ran at 12288 MB alone | RULES.md backend typecheck command heap size | not fixed here (owner of RULES) | exit 134 vs 0
- ADR-012 d7 test depends on host DNS for *.localhost | none (environment) | adr012_network_driver.py:139 getaddrinfo in a unit test | not fixed in an integration wave | gaierror trace
