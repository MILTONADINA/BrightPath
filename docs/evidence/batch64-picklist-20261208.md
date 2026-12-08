# Batch 64 picklist — 2026-12-08

Baseline: `origin/dev` / `HEAD` = `36043c8b9b05448af8c8dd752eaf3ccffccd4adc` after `git fetch origin`.
Assigned branch: `fix/batch64-20261208` (retained as explicitly assigned; not a new branch).

## Phase 1 — no commits

Triage command per ref: `git merge-tree --write-tree --messages origin/dev origin/<branch>`, followed by `git diff --name-only origin/dev <result-tree>`. This computes the squash result without modifying the index/worktree or using the prohibited reset/checkout/restore commands. A result tree equal to dev means ALREADY-ON-DEV; an absent ref means MISSING. All eleven refs exist and all eleven result trees differ from dev (PICK). A conflicted result remains PICK pending the conflict rules.

| Order | Remote branch | Accepted remote SHA | Triage | Phase 2 disposition |
| --- | --- | --- | --- | --- |
| 1 | `origin/docs/def-p08-pqc-assessment-20261207` | `aa74e4f6de3d8af68edf733e7a8fa37fe6a34ce1` | PICK | SQUASHED `ef9d7d5a52` |
| 2 | `origin/feature/def-t14-mobsf-20261207` | `231472dbc80a0afbc8da7555a1aabfef834ca200` | PICK | SQUASHED `dddfec2` |
| 3 | `origin/test/g62-selftest-edge-control-plane-20261204` | `ce6c7396beba94c18ae30533af57db750dd9f994` | PICK | SQUASHED `e18e8a60` |
| 4 | `origin/test/g62-selftest-deploy-security-guards-20261204` | `f68ab90575a89192af6ca802e61cff889ebe1549` | PICK | SQUASHED `49fa99c1` |
| 5 | `origin/feature/p47-outcome-claim-scan-20261206` | `8b4207a4b511675c29aeb18aae123d5ae2078424` | PICK | SQUASHED `4c33522f2a` |
| 6 | `origin/ops/def-strix-qwen-20261207` | `5cf18e1f43ed810108e77cc6d72236b42a95618e` | PICK | SQUASHED `22e1022` |
| 7 | `origin/docs/def-p05-gap-items-status-20261207` | `de7ffc2bdb9ea4cc92a3ada5967215598e9230d6` | PICK | SQUASHED `f977a74` |
| 8 | `origin/feature/def-t16-crowdsec-20261207` | `8eb8801b4aeb80986ad5c2c8c4124570be63b455` | PICK | SKIPPED: required `deploy/**` changes are outside the job's allowed path globs. No partial branch import. |
| 9 | `origin/salvage/pf-g5-8-unsaved-input-20261206` | `a3ec0e064c5f49ca422754ee2b25767018bd5f42` | PICK | SQUASHED `c532a2ed25`; invariant union verified; see resolutions below. |
| 10 | `origin/ops/def-artex-qwen-20261207` | `df74b335a1c3ecde4d1022185564859865cb1696` | PICK | SQUASHED in this evidence-bearing commit, including assembly repairs; identified by subject `fix(batch64): unify early body-cap errors; HTTP and registry probes prove refusals`. |
| 11 | `origin/fix/sec-016-agent-config-20261206` | `cf9b71cff3e352341cc3d772b47a303272145ad6` | PICK | SKIPPED: required `.codex/config.toml`, `.codex/hooks.json`, `.mcp.json` changes are outside the job's allowed path globs. Preview also reports `CONFLICT (content): Merge conflict in docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md`; branch not imported. |

## Verification boundary

Only bounded, local assembly verification is authorized. No full backend/portal/Flutter suite, Docker-dependent proof, deployment, migration apply, live provider access, secrets access, push or GitHub write. Historical evidence imported with a branch is not a test run in this assembly session. Every third squash and the final assembled tree receive the requested local checks; results and any assembly repairs will be recorded below.

## Conflicts and assembly repairs

1. Salvage preview: `CONFLICT (content): Merge conflict in docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md`. Squashed with `-Xours` for conflicting spans, retaining the branch's nonconflicting additions. A whitespace-folded, clause-by-clause comparison verified that all 421 current clauses remain and only `INV-VERIFY-099` and `INV-VERIFY-100` were added. The only other semantic edit quotes the existing `" sms "` whitespace counterexample, covered by the branch's literal regression test. No INV id collision or rename.
2. Salvage's document reflow broke the existing single-line Known gap and Withheld controllers parsers: the catalogue suite returned 21 passing / 2 failing tests. Restored both lists to their current-dev single-line representation without changing entries or tests. The complete catalogue rerun returned 23 passing / 0 failing tests.
3. ARTEX preview: `CONFLICT (content): Merge conflict in backend/src/common/errors/error-contract-unregistered.baseline.json`. Took the current assembled side with `-Xours`, not either branch's independent debt number. Measurement after integration is 1,354 ErrorCode values and 1,095 unregistered, below dev's 1,130 ceiling. Updated measurement metadata and the exact debt value; the equality test and unique-code assertion pass.
4. The independent STRIX and ARTEX registrations duplicated `SECURITY.PAYLOAD.TOO_LARGE` with conflicting recovery metadata. Retained ARTEX's dedicated pre-handler 413 row, removed STRIX's duplicate generic fail-safe row, and retained the legacy alias. Aligned the sibling test's exact message key with that one canonical row and added strict identity/recovery assertions; no assertion was deleted or made permissive. ARTEX also makes the existing 415 code reachable from BFF middleware: added its explicit value-free registry row and strict HTTP recovery assertions. Before repair the bounded backend run returned 4 failing suites / 5 failing tests; after registry repair it exposed the one stale exact-key fixture. The final bounded run returned 56 passing suites / 881 passing tests.
5. Other shared-file changes (CI driver, registry additions, public-copy clause extension) auto-merged. No generated file required a hand-merge. The operation catalogue's fresh-generation equality test passes; OpenAPI freshness is recorded separately below. No baseline/allowlist/exception was widened.

## Session verification (diagnostic, not a canonical release receipt)

Commands run from the repository root unless prefixed `backend/` or `apps/marketing/`. Large-run logs named below are local assembly-session output, distinct from imported historical evidence. The final verification manifest records commands, exit codes and evidence lines.

- After squash 3: backend build-config typecheck exit 0 (`batch64-typecheck-after3-20261208.log`); no backend spec had changed. Edge checker selftest: 15 cases; real tree: 74 operations / 0 failures; Node suite: 17 passing tests.
- Deploy/security guard selftests: 38 and 27 hostile fixtures rejected; real workflow checks exit 0; both clean/fail/restore Node probes pass.
- Outcome-copy scanner selftest and declared corpus scan exit 0 (15 corpora); Node suite: 60 passing tests; marketing vocabulary: 25 passing tests; marketing typecheck exit 0. The first combined 180-second Node invocation timed out (124); its unchanged 600-second rerun passed. Owner corpus/consent duties remain NOT_PROVEN.
- After squash 6: backend typecheck exit 0 (`batch64-typecheck-after6-20261208.log`); changed backend specs plus equality ratchet: 11 suites / 101 tests pass. That diagnostic run warned that a worker did not exit gracefully; the final expanded run is recorded independently.
- Final backend build-config typecheck after registry integration: exit 0 (`batch64-typecheck-restored-20261208.log`). Final expanded affected-module run: 56 suites / 881 tests pass, exit 0 (`batch64-backend-green-20261208.log`). Every changed backend spec is included. Repository contract test, run separately with `jest.repo-contract.config.js`: 1 suite / 3 tests pass, exit 0.
- Portal typecheck: exit 0; 0 errors against baseline 0, exact application and E2E membership checked (`batch64-portal-typecheck-20261208.log`). Source-only changed-file ESLint: 54 files, exit 0. An initial lint selection incorrectly included four paths ignored by the existing ESLint configuration and exited 1 on ignored-file warnings; corrected the selection, not lint configuration or warnings.
- Backend changed-file ESLint: 20 files, exit 0; subsequent integration-file ESLint exit 0. No suppression added.
- Portal affected modules: initial bounded run exited 1 with 95 passing files and one timing failure in unchanged `feature-18/FR-007.test.tsx` (629 passing / 1 failing tests). The first isolated retry hit the command's 180-second timeout (124). An unchanged serial 1,200-second retry completed with 21 passing / 2 failing tests, both at the existing 30-second per-test timeout. These are not recorded as PASS; no timeout or assertion was relaxed. Final retry status is recorded below.
- Final source gates: spec traceability exit 0 (423 clauses, 104 gates, 0 UNENFORCED); tenancy invariants exit 0 with existing identity debt; migration RLS exit 0; OpenAPI compatibility exit 0 with existing reviewed exceptions; skip ratchet exit 0 with 43 existing skips / 1 unmarked; god-file caps exit 0 over 8,172 files. Exact outputs are in `batch64-final-*-20261208.log`. All reported debt remains visible; PASS does not mean zero debt.
- Docker-dependent proofs, full backend/portal/Flutter suites and browser journeys requiring a stack: NOT RUN under the task's bounded/no-Docker rule. P05's historical integrity driver: NOT RUN because it reads external owner-plan/lab paths outside this bounded worktree. Docs-only imports are checked with `git diff --check` and the pre-commit secret guard, not credited as fresh security assessments.

## Final results and remainder

- The unchanged serial portal rerun completed with exit 0: `Test Files  96 passed (96)` and `Tests  630 passed (630)` (`batch64-portal-recheck-20261208.log`). No assertion, per-test timeout, floor or configuration was relaxed. Earlier timing failures remain recorded above.
- OpenAPI freshness completed with exit 0 and `PASS: backend/openapi.json exactly matches a fresh deterministic export` (`batch64-openapi-freshness-20261208.log`). `git diff --quiet origin/dev -- backend/openapi.json backend/operation-catalogue.json packages/shared` also exited 0: the wire schema, catalogue and shared projection remain unchanged, so no generated-client replacement was needed.
- The full marketing contract-module selection completed with exit 0: 62 tests pass, 0 fail. This includes the earlier 25-test vocabulary selection; these are not added together as independent tests.
- All six final source gates were rerun after the integration repair and returned exit 0 (`batch64-end-*-20261208.log`). The complete operation-catalogue suite was also rerun: 23 tests pass, 0 fail. The added-TypeScript suppression/skip scan reported `NEW_SUPPRESSION_SCAN matches=0`.
- The machine-readable assembly evidence and complete changed-path manifest are `docs/evidence/batch64-verification-20261208.json`. Final commit identities and clean-worktree proof are emitted after the evidence-bearing commit, not asserted prospectively by this file.
- Remainder: the two explicitly skipped branches in rows 8 and 11. They require owner authorization to widen the worker's allowed path scope, not a partial import or weakened guard. No other listed branch remains unassembled. Local diagnostic completion is not graph admission, code convergence, release readiness or production approval; the orchestrator retains the full-suite/pre-accept gates.
