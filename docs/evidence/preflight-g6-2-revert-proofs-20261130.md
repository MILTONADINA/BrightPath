# G6.2 fixture proofs for controlling checkers — 2026-11-30

## Part 2 — PROPOSED: awaiting CTO review

Verdict: PARTIAL pending CTO review and the existing default-reachability
failure described below. The historical report below describes the starting
tree, not final row closure. Part 2 exercises real CLIs or exported authoritative
functions against temporary repository fixtures. Exported findings are mapped
to 0/1 by test adapters; those are not claims about the CLI exit code. No workflow
deployment, database startup or production command is executed.

First six invocation proofs (each clean rc=0, planted rc=1, restored rc=0):

| Checker | Test | Planted violation | Observed diagnostic |
| --- | --- | --- | --- |
| code-quality-subgates.py unbounded-queries | scripts/g62-unbounded.test.mjs | findMany without take; unchanged 400-file/600-call floors | ``FAIL: unbounded findMany queries (no top-level `take`)`` |
| validate-mpesa-allowlist.sh ACCEPT invocation | scripts/g62-mpesa.test.mjs | replace public address with 10.0.0.0/8 | `REJECT: range too broad (shorter than /16): 10.0.0.0/8` |
| validate-mpesa-allowlist.sh REJECT invocation | scripts/g62-mpesa.test.mjs | same prohibited range, with clean restoration | `REJECT: range too broad (shorter than /16): 10.0.0.0/8` |
| test-deploy-smoke-workflows.py | scripts/g62-deploy-smoke.test.mjs | remove reusable workflow trigger | `FAIL: post-deploy smoke is reusable via workflow_call` |
| test-schema-validation-guards.py | scripts/g62-schema-validation.test.mjs | remove local migration-build command from workflow text | `FAIL: schema workflow does not build a database from local migrations` |
| test-security-workflow-guards.py | scripts/g62-security-workflow.test.mjs | drift pinned Semgrep image | `FAIL: Semgrep image must stay aligned with the parser-error baseline` |

Execution: `node --test --test-concurrency=3 scripts/g62-unbounded.test.mjs scripts/g62-mpesa.test.mjs scripts/g62-schema-validation.test.mjs scripts/g62-deploy-smoke.test.mjs scripts/g62-security-workflow.test.mjs`
returned rc=0, `ℹ tests 6`, `ℹ pass 6`, `ℹ fail 0`.

Second six invocation proofs:

| Checker | Test | Planted violation | Observed result line |
| --- | --- | --- | --- |
| portal-typecheck-ratchet.sh | scripts/portal-typecheck-baseline.test.mjs | compiler transcript grows from one allowed error to two | `G6.2 portal-typecheck: clean rc=0; planted rc=1; restored rc=0; FAIL: error count rose 1 -> 2. New errors (vs baseline):` |
| test-flutter-workflow-guards.sh | scripts/g62-flutter-workflow.test.mjs | stable channel replaced with master | `G6.2 flutter-workflow: clean rc=0; planted rc=1; restored rc=0; FAIL: flutter-ci.yml: mutable Flutter master channel is forbidden` |
| test-branch-graph-recurrence.py | scripts/g62-branch-recurrence.test.mjs | first reconciliation omitted from offline scenario | `G6.2 branch-recurrence: clean rc=0; planted rc=1; restored rc=0; Main advance lacks exactly one reconciliation before the next main advance.` |
| test_brightpath_semgrep_rules.py | scripts/g62-semgrep.test.mjs | obsolete-Zod detector renamed | `brightpath-no-obsolete-zod-errors missed positive canaries:` (followed by all four exact source locations) |
| build_blueprint_task_catalog.py --check | scripts/g62-blueprint.test.mjs | catalogue replaced with empty object | `G6.2 blueprint-catalog: clean rc=0; planted rc=1; restored rc=0; Blueprint reconciliation task catalogue is missing or stale; run --write` |
| blueprint_reconciliation.py --structure | scripts/g62-blueprint.test.mjs | unbound Blueprint bytes appended | `G6.2 blueprint-structure: clean rc=0; planted rc=1; restored rc=0; FAIL: BLUEPRINT.md source identity is stale` |

All four new suites were individually run with `node --test <file>` and rc=0:
Blueprint `ℹ tests 2`; branch, Semgrep and Flutter each `ℹ tests 1` and
`ℹ fail 0`. The portal suite ran in the bounded combined command and passed
all 28 cases, including its new diagnostic proof. Its gate floor is now 28
(previous floor 18); none was lowered. The Flutter guard's fixture cleanup
uses non-forced recursive removal; its checking behavior is unchanged.

The branch harness emulates GitHub responses offline; it does not write to
GitHub. Semgrep uses the exported behavior oracle and real local engine rather
than replaying every existing mutation. Blueprint fixtures are deliberately
INCOMPLETE, not new approved product requirements.

Final six invocation proofs:

| Checker | Test | Planted violation | Observed result line |
| --- | --- | --- | --- |
| reachability.py --check (`check_manifest`) | scripts/g62-audit-controls.test.mjs | remove src/a.ts from recorded manifest | ``G6.2 reachability: clean rc=0; planted rc=1; restored rc=0; reachable manifest is stale (expected 1 paths but recorded 0; missing 1; extra 0; first missing: src/a.ts). Regenerate it with `python3 scripts/masterpiece/reachability.py --write`.`` |
| loop.py --self-test (`collect_round_artifacts`) | scripts/g62-audit-controls.test.mjs | duplicate dispatch task identifier in the real self-test's qualification fixture | `G6.2 loop-self-test: clean rc=0; planted rc=1; restored rc=0; duplicate task id: c1` |
| loop.py status (`validate_state_plan`) | scripts/g62-audit-controls.test.mjs | unsupported next-round mode | `G6.2 loop-status: clean rc=0; planted rc=1; restored rc=0; unsupported round mode 'unsupported-mode'` |
| secret-canary-scan.mjs build (shared scan boundary through scan CLI) | scripts/g62-secret-canary.test.mjs | runtime-created synthetic canary embedded in artifact | `G6.2 secret-canary: clean rc=0; planted rc=1; restored rc=0; secret-canary-scan: FAIL canary #0 found in artifact.js` |
| sbom.mjs all (`verifySurface`) | scripts/g62-sbom.test.mjs | wrong lockfile digest, independently on all three surfaces | `G6.2 sbom-backend: clean rc=0; planted rc=1; restored rc=0; sbom: FAIL SBOM_LOCKFILE_MISMATCH backend` (portal and marketing have corresponding lines) |
| check-skip-ratchet.mjs (`scan`, `compare`, `floorFailures`) | scripts/g62-skip-ratchet.test.mjs | new disabled test, with all production corpus floors satisfied | `G6.2 skip-ratchet: clean rc=0; planted rc=1; restored rc=0; backend/fixture0.test.mjs: 1 skip(s) in a file with no baseline entry (new skip)` |

The reachability function accepts an optional manifest input path; its default
still uses the canonical manifest. Existing reachability regression suite:
`python3 -B -m unittest scripts.masterpiece.test_reachability`, rc=0,
`Ran 8 tests in 0.353s`, `OK`. The default Flutter guard was also run after its
cleanup change: rc=0, `PASS: Flutter workflow failure and trigger guards`.
Read-only custody fixture directories are unsealed only under each owned
temporary root before deletion; symlinks are never followed.

### Final suite receipts

Each file below was individually run as `node --test <file>` in a serial loop.
Every command returned rc=0 and `ℹ fail 0`; these are full suite counts, not
name-filtered runs:

| File under scripts/ | Tests / passes |
| --- | --- |
| g62-unbounded.test.mjs | 1 / 1 |
| g62-mpesa.test.mjs | 2 / 2 |
| g62-deploy-smoke.test.mjs | 1 / 1 |
| g62-schema-validation.test.mjs | 1 / 1 |
| g62-security-workflow.test.mjs | 1 / 1 |
| portal-typecheck-baseline.test.mjs | 28 / 28 |
| g62-flutter-workflow.test.mjs | 1 / 1 |
| g62-branch-recurrence.test.mjs | 1 / 1 |
| g62-semgrep.test.mjs | 1 / 1 |
| g62-blueprint.test.mjs | 2 / 2 |
| g62-audit-controls.test.mjs | 3 / 3 |
| g62-secret-canary.test.mjs | 1 / 1 |
| g62-sbom.test.mjs | 1 / 1 |
| g62-skip-ratchet.test.mjs | 1 / 1 |

Other requested checks, all rc=0:

- `bash -n scripts/ci-local-gates.sh`: `RESULT bash -n scripts/ci-local-gates.sh rc=0`.
- `node --test scripts/script-tests-registered.test.mjs`: `ℹ tests 10`, `ℹ pass 10`, `ℹ fail 0`.
- `node scripts/check-spec-traceability.mjs | tail -1`: `PASS`.
- `python3 -B scripts/masterpiece/ledger_integrity.py --state scripts/masterpiece/state.json --root . | tail -1`:
  `PASS: ledger integrity derivation holds (INV-VERIFY-066..075 ledger rules)`.
- `gitleaks git --redact --log-opts "origin/dev..HEAD" 2>&1 | grep -E "leaks found"`:
  `3:15AM INF no leaks found` (before the final six-checker commit; the final
  committed-range receipt is reported separately in the worker's final report
  to avoid a self-referential evidence commit).

### Current list of checker invocations without an added boundary proof

Empty: all 18 invocations in the historical list now have an added fixture
proof registered in their controlling gate. This is boundary coverage, not
exhaustive mutation coverage or proof that full build/generator orchestration
ran. NOT RUN: the full canary client builds and network-backed SBOM generators;
the proofs exercise their actual acceptance boundaries instead. Loop status
coverage proves executable-plan rejection, not every durable-receipt branch.

### Remaining prerequisite failure (not hidden by fixture passes)

`python3 -B scripts/masterpiece/reachability.py --check` returned rc=1:

    RuntimeError: reachable manifest is stale (expected 12423 paths but recorded 12415; missing 8; extra 0; first missing: apps/flutter/lib/core/offline/background_legacy_fence.dart). Regenerate it with `python3 scripts/masterpiece/reachability.py --write`.

The starting-tree checker bytes from `git show 4955129254:scripts/masterpiece/reachability.py`
were executed against the same current tree and returned the identical failure
with rc=1 (`RESULT starting-tree reachability rc=1`). Thus a default pass cannot
be claimed. No audit denominator, ratchet, ledger or lifecycle status was
rewritten to conceal this failure. CTO review and canonical source-inventory
reconciliation remain open; this document does not approve G6.2 closure or release.

Graph scheduling receipt could not be retained within the worker's permitted
write scope: `engineering_graph.py next --evidence-dir <repository-directory>`
returned `{"error": "evidence must be outside the repository and filesystem root", "execution": "REFUSED"}`.
The worker instruction permits writes only inside this repository; no external
evidence directory was created. This does not approve graph admission.

## Historical part 1 report

Status: PARTIAL. Fifteen checkers have an in-process clean/violating/restored
fixture proof. This does not meet the full G6.2 requirement and is not release
approval.

## Requirement and what this job proves

PREFLIGHT_CHECKLIST.md:153–154 requires each controlling check to have a
revert-fail/restore-pass mutation proof that tests the authoritative boundary.

This job establishes, for fifteen checkers:

- the real exported checker function accepts a clean input;
- the same function returns one or more findings for a planted violation;
- the same function accepts the restored clean input again.

Each proof is a `node --test` case built on `scripts/revert-proof-fixture.mjs`.
The helper writes the JSON input into a fresh `mkdtemp` directory under TMPDIR
and removes it after the case.

Not established by these proofs:

- They do not run the checker as a subprocess and do not assert a non-zero exit
  code or its CLI message. The original task asked for that form; these are
  function-level proofs. This is an open gap.
- They do not remove or revert any guard in the real tree and watch it fail. No
  mutation score is claimed.
- They do not build a temporary fixture directory of repository files for the
  checker to scan. Only the JSON input is written to disk.
- They do not establish exhaustive coverage of the controlling boundary of any
  checker.

No product or guard source was modified. No floor, threshold, baseline or
ratchet was lowered. Only the fifteen `node_test_floor` lines in
`scripts/ci-local-gates.sh` changed, and each new count equals the observed
suite count.

## Proofs: checker, test file, planted violation, result

Each result line is copied verbatim from
`node --test --test-concurrency=3 <file>` run in this session; the logs are
retained privately under `$HOME/.hermes/cache/scratch/g62-m0mO/`. Each suite
exited 0 with `fail 0`.

| Checker                                                | Test file (new case)                                  | Planted violation                                               | Result line                                                                            |
| ------------------------------------------------------ | ----------------------------------------------------- | --------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| check-conflict-markers.mjs                             | scripts/check-conflict-markers.test.mjs               | start/separator/end conflict-marker triple                      | `ℹ G6.2 conflict-markers: clean PASS; planted violation FAIL; restore PASS`            |
| check-flutter-transport-trust.mjs                      | scripts/check-flutter-transport-trust.test.mjs        | `badCertificateCallback` appended to a client source            | `ℹ G6.2 flutter-transport-trust: clean PASS; planted violation FAIL; restore PASS`     |
| check-governance-bootstrap-source.mjs                  | scripts/check-governance-bootstrap-source.test.mjs    | `paths:` filter added under the workflow `pull_request` trigger | `ℹ G6.2 governance-bootstrap-source: clean PASS; planted violation FAIL; restore PASS` |
| check-grant-before-rls.mjs                             | scripts/check-grant-before-rls.test.mjs               | `GRANT UPDATE ... TO authenticated` with no REVOKE              | `ℹ G6.2 grant-before-rls: clean PASS; planted violation FAIL; restore PASS`            |
| check-masterpiece-lifecycle.mjs                        | scripts/check-masterpiece-lifecycle.test.mjs          | contract `permanent_question` changed                           | `ℹ G6.2 lifecycle: clean PASS; planted violation FAIL; restore PASS`                   |
| check-migration-only-ddl.mjs                           | scripts/check-migration-only-ddl.test.mjs             | `client.query('ALTER TABLE ...')` in repository code            | `ℹ G6.2 migration-only-ddl: clean PASS; planted violation FAIL; restore PASS`          |
| check-migration-rls.mjs                                | scripts/check-migration-rls.test.mjs                  | `CREATE TABLE` with no RLS enable or policy                     | `ℹ G6.2 migration-rls: clean PASS; planted violation FAIL; restore PASS`               |
| check-mutation-score.mjs                               | scripts/check-mutation-score.test.mjs                 | score drops from baseline 8/2 to 7/3                            | `ℹ G6.2 mutation-score: clean PASS; planted violation FAIL; restore PASS`              |
| check-openapi-breaking.mjs                             | scripts/check-openapi-breaking.test.mjs               | request property `b` removed from schema `In`                   | `ℹ G6.2 openapi-breaking: clean PASS; planted violation FAIL; restore PASS`            |
| check-third-party-source-text.mjs                      | scripts/check-third-party-source-text.test.mjs        | copied-shape source line with a file:line citation              | `ℹ G6.2 third-party-source-text: clean PASS; planted violation FAIL; restore PASS`     |
| check-wire-contract-roundtrip.mjs                      | scripts/check-wire-contract-roundtrip.test.mjs        | committed mapping property renamed (stale projection)           | `ℹ G6.2 wire-contract-roundtrip: clean PASS; planted violation FAIL; restore PASS`     |
| check-edge-control-plane-rows.mjs                      | scripts/edge-control-plane-rows.test.mjs              | uncovered Edge function `edge:new-fn`                           | `ℹ G6.2 edge-control-plane-rows: clean PASS; planted violation FAIL; restore PASS`     |
| check-container-iac-scan.mjs (`blockingFindings`)      | scripts/feature-80-fr-012-container-iac-scan.test.mjs | uncovered HIGH finding                                          | `ℹ G6.2 container-iac-scan: clean PASS; planted violation FAIL; restore PASS`          |
| check-supply-chain-exceptions.mjs (`evaluateEvidence`) | scripts/feature-80-supply-chain.test.mjs              | uncovered HIGH advisory                                         | `ℹ G6.2 supply-chain-exceptions: clean PASS; planted violation FAIL; restore PASS`     |
| scan-edge-unchecked-writes.mjs                         | scripts/scan-edge-unchecked-writes.test.mjs           | `await db.from('payments').insert(row);` with error discarded   | `ℹ G6.2 edge-unchecked-writes: clean PASS; planted violation FAIL; restore PASS`       |

Suite totals, each from the same runs (`ℹ tests N`, `ℹ pass N`, `ℹ fail 0`):
conflict-markers 11; flutter-transport-trust 25; governance-bootstrap-source 30;
grant-before-rls 17; lifecycle 34; migration-only-ddl 12; migration-rls 70;
mutation-score 31; openapi-breaking 18; third-party-source-text 15;
wire-contract-roundtrip 23; edge-control-plane-rows 17; container-iac-scan 16;
supply-chain-exceptions 7; edge-unchecked-writes 24.

## Gate wiring and registry

- `bash -n scripts/ci-local-gates.sh`: exit 0.
- `node --test scripts/script-tests-registered.test.mjs`: `ℹ tests 10`,
  `ℹ pass 10`, `ℹ fail 0`.
- `node scripts/check-spec-traceability.mjs | tail -1`: `PASS`.

## Historical starting-tree invocations without a proof

Source: `node scripts/check-gate-mutation-proofs.mjs --list-unproven` (exit 0),
which parses `scripts/ci-local-gates.sh`. Its line:
`INVENTORY: INV-VERIFY-001 — 25 of 144 checker invocations (23 scripts) have no in-gate mutation proof (--selftest)`.

That tool counts `--selftest` as the proof form, so it still lists the seven
checkers that now have a fixture proof above (gates 6, 41 lifecycle, 45, 77, 81,
93, 94). By that count, 18 invocations remain without any proof from this job:

- Gate 5: `scripts/code-quality-subgates.py unbounded-queries`
- Gate 9: `scripts/portal-typecheck-ratchet.sh`
- Gate 12: `scripts/validate-mpesa-allowlist.sh '196.201.214.200' >/dev/null 2>`
- Gate 12: `scripts/validate-mpesa-allowlist.sh '10.0.0.0/8' >/dev/null 2>`
- Gate 22: `scripts/test-flutter-workflow-guards.sh`
- Gate 30: `scripts/test-deploy-smoke-workflows.py`
- Gate 30: `scripts/test-security-workflow-guards.py`
- Gate 30: `scripts/test-schema-validation-guards.py`
- Gate 30: `scripts/test-branch-graph-recurrence.py`
- Gate 30: `scripts/test_brightpath_semgrep_rules.py`
- Gate 41:
  `scripts/masterpiece/build_blueprint_task_catalog.py --root . --check`
- Gate 41:
  `scripts/masterpiece/blueprint_reconciliation.py --root . --structure`
- Gate 48: `scripts/masterpiece/reachability.py --check`
- Gate 48: `scripts/masterpiece/loop.py --self-test`
- Gate 48: `scripts/masterpiece/loop.py status >/dev/null`
- Gate 76: `scripts/secret-canary-scan.mjs build --out "$SC_CANARY_DIR"`
- Gate 79: `scripts/sbom.mjs all "$SC_SBOM_DIR"`
- Gate 92: `scripts/check-skip-ratchet.mjs`

Pre-existing suite files exist for some of these (for example gates 9, 76, 79
and 92). Those files were not reviewed here, so they are not counted as proofs.

## Checks run for this document

- `python3 -B scripts/masterpiece/ledger_integrity.py --state scripts/masterpiece/state.json --root . | tail -1`:
  `PASS: ledger integrity derivation holds (INV-VERIFY-066..075 ledger rules)`.
- Prettier: the root `.prettierrc.json` loads `prettier-plugin-tailwindcss`,
  which is not in `package.json` or `pnpm-lock.yaml` and is absent from
  `node_modules`. The root-config check therefore cannot run. The substitute
  check used the same options with the plugin removed.
