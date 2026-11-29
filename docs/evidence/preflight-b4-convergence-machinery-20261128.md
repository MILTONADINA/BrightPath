# Preflight section B, part 4: engineering half of G8.3, G6.2, G8.2, G8.1

Date: 2026-11-28. Clone: `w-preflight-b4-convergence-machinery-1128`, branch
`feature/batch34-preflight-a-gap2-gate56-20261128`, base HEAD `ef4c19816d`
(merge base with `origin/dev` = `168780f766`). Lanes: `scripts/**`, `docs/**`.
The evidence table (`docs/release/V1_PREFLIGHT_EVIDENCE.md`) and the gap list
(`docs/release/V1_PREFLIGHT_GAPS.md`) were not edited; the replacement text
proposed for them is below. Status words follow the evidence table header:
MET only when the whole row is proven by re-runnable evidence.

Host note: the shared host ran at load average ~100 during this job
(`uptime` → `load averages: 107.83 93.27 73.05`), so wall-clock times below
are not representative.

## G8.3 — changed facts/source/control/evidence invalidate the anchor and restart the earliest phase

### Before (re-measured on this tree)

- The gap said there was no executable invalidation/restart proof. The
  machinery exists: `graph_authorities.convergence` (`scripts/masterpiece/graph_authorities.py:40–48`)
  refuses an active anchor whose `audit_input_fingerprint` differs from the
  current clean snapshot (`"canonical anchor is historical; current audit inputs differ"`),
  `assert_current` (:105–116) refuses evidence observed before a change, and
  `graph_lifecycle.pending` (`scripts/masterpiece/graph_lifecycle.py:1459–1473`) routes the
  ZERO node to `BOOTSTRAP_LEDGER, ANCHOR_INVALIDATION, LEDGER_RENEWAL, ZERO`.
  The only existing test of `assert_current`
  (`test_graph_authorities.py:184`) mocks the snapshot, and no test drove a
  real changed input through convergence into the scheduler.
- Gate [66] is red on this tree, before any change of mine:
  `python3 -B scripts/masterpiece/ledger_integrity.py --state scripts/masterpiece/state.json --root .`
  → `FAIL: ledger[111] regression_test backend/src/grades/grade-upsert-one.helper.spec.ts changed since CLOSE`
  (and 7 more, entries 111, 117, 126, 128, 135, 149, 150, 151), exit 1; the
  floor block → `Ran 74 tests in 0.803s` / `FAILED (failures=1)`
  (`test_real_state_ledger_passes_integrity`). Cause and repair: see G8.2.

### Built

- `scripts/masterpiece/test_anchor_invalidation.py` (6 tests). A real git
  fixture; source identity from the real `control_plane.require_clean_snapshot`
  and `audit_input_fingerprint`; only the state/anchor documents are supplied.
  It changes exactly one bound input class (source
  `backend/src/...service.ts`, control `scripts/check-*.mjs`, evidence
  `docs/evidence/gate66/*.json`, clause `docs/architecture/specs/*.md`) and proves:
  the anchor is refused as historical; evidence observed before the change is
  refused (`inputs changed`); an uncommitted change is refused (`not clean`);
  and on the real engineering graph the scheduler restarts at `ZERO` with
  `BOOTSTRAP_LEDGER, ANCHOR_INVALIDATION` instead of advancing to `REPEAT-1`.
  Negative control: a change to the mutable output `scripts/masterpiece/state.json`
  does not invalidate the anchor.
- Gate [66] (`scripts/ci-local-gates.sh`) now runs it; floor raised 67 → 80
  (74 existing + 6 new).

### Commands and result lines

- New test: `python3 -m unittest -v scripts/masterpiece/test_anchor_invalidation.py`
  → `Ran 6 tests in 161.772s` / `OK`.
- Mutation (the fingerprint `raise` in `graph_authorities.convergence`
  replaced by `pass`): → `FAILED (failures=8)`, with
  `AssertionError: GraphError not raised` (4 input classes) and
  `AssertionError: 'REPEAT-1' != 'ZERO'` (4 input classes). Restored with
  `git show HEAD:scripts/masterpiece/graph_authorities.py > …`.
- Restored, gate [66] floor block with the new file:
  → `Ran 80 tests in 306.392s` / `FAILED (failures=1)`; the one failure is the
  pre-existing `test_real_state_ledger_passes_integrity` (G8.2).
- `node scripts/check-spec-traceability.mjs` → `PASS`;
  `node scripts/check-gate-mutation-proofs.mjs` → `PASS: INV-VERIFY-001 — 98 gates, 133 checker invocations, 53 mutation proofs run before the checkers they certify, no masked status`.

### Proposed evidence cell (G8.3 / 192) — PARTIAL

> 2026-11-28 section B4 (notes `docs/evidence/preflight-b4-convergence-machinery-20261128.md`):
> new `scripts/masterpiece/test_anchor_invalidation.py`, run by gate [66]
> (floor 80), changes one bound source, control, evidence or clause file in a
> real git fixture and proves the active anchor is refused as historical,
> pre-change evidence is refused, and the real engineering graph restarts at
> ZERO (`BOOTSTRAP_LEDGER, ANCHOR_INVALIDATION`) instead of REPEAT-1; a
> state.json-only change does not invalidate (`Ran 6 tests` / `OK`; with the
> fingerprint check removed `FAILED (failures=8)`). Not proven: per-module
> invalidation from the TypeScript import graph (INV-VERIFY-077 stays PROCESS:
> the fingerprint covers the whole tracked tree, so any change invalidates
> every module, which is safe but not module-granular); a live re-anchor on
> the real `state.json` (no active anchor is current on this tree), which the
> canonical lifecycle run closes (ENG, after G8.2).

Gap list line for G8.3, new wording:

> - G8.3 (PARTIAL) — invalidation/restart is now executable (gate [66],
>   `test_anchor_invalidation.py`). Closer: ENG. Next: module-granular
>   invalidation from the TypeScript import graph (INV-VERIFY-077), then bind
>   a new anchor through the canonical lifecycle.

## G6.2 — every controlling check authoritative and revert-fail/restore-pass proven

### Before (re-measured on this tree)

- `node scripts/check-gate-mutation-proofs.mjs --selftest` →
  `PASS: INV-VERIFY-001 self-test — 8 cases …`; the real run →
  `PASS: INV-VERIFY-001 — 98 gates, 133 checker invocations, 53 mutation proofs run before the checkers they certify, no masked status`
  (the gap's figures, 129 / 51, are from an older dev).
- The gap's "78 invocations with no mutation proof" (129 − 51) mixed two
  units: 53 counts distinct selftest-capable scripts, 133 counts invocations.
  Measured directly, 28 of 133 invocations (26 scripts) run a checker that has
  no `--selftest`; the other 105 either run a selftest-capable checker or
  repeat one already proven earlier in the battery.

### Built

- `scripts/check-gate-mutation-proofs.mjs --list-unproven`: a read-only
  inventory of every checker invocation whose script has no `--selftest`
  (certifies nothing, exit 0), backed by an exported `unprovenInvocations`
  and a new self-test case that pins the inventory on the built-in fixture.
  `node scripts/check-gate-mutation-proofs.mjs --list-unproven` →
  `INVENTORY: INV-VERIFY-001 — 28 of 133 checker invocations (26 scripts) have no in-gate mutation proof (--selftest)`.
  The 28: gates [5] code-quality-subgates.py unbounded-queries, [7b]
  check-react-router-rsc-exposure.mjs, [9] portal-typecheck-ratchet.sh, [12]
  validate-mpesa-allowlist.sh (×2), [21] test-portal-vitest-discovery.mjs,
  [22] test-flutter-workflow-guards.sh, [29] check-portal-csp.mjs, [30]
  test-deploy-smoke-workflows.py, test-security-workflow-guards.py,
  test-schema-validation-guards.py, test-branch-graph-recurrence.py,
  test_brightpath_semgrep_rules.py, [41] check-masterpiece-lifecycle.mjs,
  build_blueprint_task_catalog.py --check, blueprint_reconciliation.py
  --structure, [45] scan-edge-unchecked-writes.mjs, [48] reachability.py
  --check, loop.py --self-test, loop.py status, [69]
  check-migration-order.mjs, [67] check-declared-paths-exist.py, [75]
  check-public-secret-prefix.mjs, [76] secret-canary-scan.mjs build, [77]
  check-supply-chain-exceptions.mjs, [78] check-override-consistency.mjs,
  [79] sbom.mjs all, [81] check-container-iac-scan.mjs.
- Self-test: `PASS: INV-VERIFY-001 self-test — 9 cases (… unproven inventory) behave`.
  Mutation (the `--selftest` filter in `unprovenInvocations` removed):
  `FAIL: INV-VERIFY-001 self-test (1 case(s))`, exit 1; restored → the 9-case
  PASS line again, exit 0.
- Revert-fail/restore-pass proofs for 6 of the 26 scripts (6 gates), recorded
  in `docs/evidence/preflight-b4-g62-revert-proofs-20261128.json`. Each broke
  the guarded control in the working tree, ran the gate command, restored the
  exact bytes (porcelain empty afterwards), and ran it again:

| Gate | Control broken | Reverted (exit 1) | Restored (exit 0) |
| --- | --- | --- | --- |
| [5] | new backend helper with a `findMany` and no top-level `take` | `FAIL: unbounded findMany queries (no top-level \`take\`)` | `PASS: 7850 backend files, 1636 findMany calls, zero unbounded` |
| [7b] | new portal file re-exporting `unstable_RSCHydratedRouter` | `FAIL: GHSA-qwww-vcr4-c8h2 is no longer non-applicable; remove the audit exception:` | `PASS: GHSA-qwww-vcr4-c8h2 applicability guard found no React Router RSC APIs or runtime dependencies (8198 source files scanned)` |
| [29] | `vercel.json` report-only CSP gains `'unsafe-inline'` in `script-src` | `FAIL: portal CSP: vercel.json Content-Security-Policy-Report-Only: script-src 'unsafe-inline': unsafe source` | `PASS: portal CSP is singular in vercel.json (rollout step 5), the target policy matches profile FIRST_SCHOOL_PORTAL_V1, and no other portal header layer exists` |
| [41] | `MASTERPIECE_WORKFLOW.md` loses the `### Stopping condition (INV-VERIFY-053, INV-VERIFY-056)` heading | `FAIL: masterpiece lifecycle contract: docs/architecture/MASTERPIECE_WORKFLOW.md omits required text: ### Stopping condition (INV-VERIFY-053, INV-VERIFY-056)` | `PASS: masterpiece lifecycle contract brightpath-masterpiece-lifecycle-v2 sha256=88a1ea72…` |
| [75] | new portal file reading `import.meta.env.VITE_B4_PROBE_SECRET_TOKEN` | `public-secret-prefix: FAIL VITE_B4_PROBE_SECRET_TOKEN in apps/portal/src/b4SecretPrefixProbe.ts` | `public-secret-prefix: PASS files=8220 names=40` |
| [78] | `backend/package.json` override `axios` set to `0.0.0-b4-mutation` | `override-consistency: FAIL axios: package.json=1.20.0 backend/package.json=0.0.0-b4-mutation` | `override-consistency: PASS overrides=102` |

Not attempted here: [69] and [67] read git objects only, so a working-tree
revert cannot reach them (each has its own mutation suite in the gate:
`check-migration-order.test.mjs` floor 20, `test_declared_paths_exist.py`
floor 14); [9], [12], [21], [22], [30], [45], [48], [76], [77], [79], [81]
remain without a recorded revert proof.

### Proposed evidence cell (G6.2 / 153) — PARTIAL

> 2026-11-28 section B4 (notes `docs/evidence/preflight-b4-convergence-machinery-20261128.md`):
> re-measured `PASS: INV-VERIFY-001 — 98 gates, 133 checker invocations, 53 mutation proofs …`.
> New `check-gate-mutation-proofs.mjs --list-unproven` names the per-control
> gap: `28 of 133 checker invocations (26 scripts) have no in-gate mutation proof (--selftest)`
> (self-test 9 cases; mutation-proven). Revert-fail/restore-pass proofs on
> `ef4c19816d` now cover 6 of those scripts (gates [5], [7b], [29], [41],
> [75], [78]; `docs/evidence/preflight-b4-g62-revert-proofs-20261128.json`).
> Still PARTIAL: 20 scripts (gates [9], [12], [21], [22], [30] ×5, [41] ×2, [45],
> [48] ×2, [67], [69], [76], [77], [79], [81]) have no recorded revert proof, the proofs
> are one-time observations rather than re-runnable selftests, and none is a
> source-bound canonical receipt. Closer: ENG.

Gap list line for G6.2, new wording:

> - G6.2 (PARTIAL) — 28 of 133 checker invocations (26 scripts) have no
>   `--selftest`; 6 now carry a recorded revert-fail/restore-pass proof.
>   Closer: ENG. Next: `node scripts/check-gate-mutation-proofs.mjs --list-unproven`,
>   then a `--selftest` (or a recorded revert proof) for each remaining script.

## G8.1 — no unresolved finding/spec gap/unexplained limitation in the mutable loop

### Before (re-measured on this tree)

`scripts/masterpiece/state.json` ledger: 197 entries — CLOSED 144 (high 95,
medium 46, low 2, critical 1), BINDING low 14, HYPOTHESIS 25 (medium 12, low
13), REFUTED 14; plus 2 FIXED_NOT_LIVE `known_open` items. Unchanged from the
2026-11-27 figures.

### Rules applied

INV-VERIFY-053 (`PLATFORM_INVARIANTS_SPEC.md:12966–12970` ("enters the binding ledger only with a reproducing artifact", :12967)): a finding enters
the binding ledger only with a reproducing artifact on H (a failing test, a
Semgrep rule under `.claude/semgrep/`, or a deterministic script that exits
non-zero); without one it stays HYPOTHESIS. RESIDUAL needs an
`owner_decision_id` (`ledger_integrity.py:89–94`); REFUTED needs decisive,
quoted evidence (`scripts/masterpiece/README.md:110`). So an agent may move
HYPOTHESIS → BINDING only by landing the artifact, and → REFUTED only when
the code decisively refutes it. All 12 entries are `general/medium`, so none
blocks under INV-VERIFY-067.

### Adjudication of the 12 medium HYPOTHESIS entries (code at `ef4c19816d`)

| # | Id | Current evidence (file:line) | Adjudication | Closer |
| --- | --- | --- | --- | --- |
| 38 | assessments-11 | `backend/src/assessments/assessment-read.helper.ts:409` still counts `marks_obtained >= 0.5 * max_marks_exact` (moved from :320); `backend/src/grades/grades-reads.service.ts:169` uses the same 0.5. No path reads `passing_marks`. | Still holds; not refuted. Pass-threshold authority is a product decision. | OWNER (decision), then ENG |
| 47 | attendance-5 | `backend/src/attendance/attendance-records.service.ts:160–168`: `deleteMany` excludes only `APPROVED`. | Still holds; whether a completed register may be hard-deleted is a product/record decision. | OWNER |
| 49 | attendance-7 | `backend/src/attendance/attendance-markable-classes.service.ts:39,52`: the scan loops until `targetCount = page*limit+1` authorized rows or tenant exhaustion. New: the DTO now bounds `page ≤ 100000`, `limit ≤ 100` (`dto/markable-attendance-classes.dto.ts:8–22`), so ids held are ≤ 10,000,001 and the scan is a function of tenant size; nothing reports an exceeded ceiling as an error. | Strongest BINDING candidate: INV-TRUTH-006 (`PLATFORM_INVARIANTS_SPEC.md:287–294`) asks for a ceiling whose excess is an error. Needs a reproducing backend spec (outside this job's lanes). | ENG (backend) |
| 50 | attendance-8 | `backend/src/attendance/attendance-mark.service.ts:112` `void this.notifyGuardiansOfAbsence(`; `:184` `Promise.allSettled(`. | Still holds; no clause requires durable alerts. | OWNER/spec |
| 51 | attendance-9 | `backend/src/attendance/attendance-entry-transaction.helper.ts:63,85,105` `status: entry.status,` (in place). | Still holds; no clause requires per-student mark history. | OWNER/spec |
| 54 | attendance-12 | `backend/src/attendance/attendance.controller.ts:114–115` (PATCH) and `:137–138` (DELETE) document only 404; `attendance-records.service.ts:136–139,171–174` throw `ConflictException`. | Still holds; documentation defect, no API spec clause found requiring every error response. | ENG (backend) or spec |
| 88 | enrollments-8 | `backend/src/enrollments/enrollment-batch-promote.helper.ts:46–54`: source rows are read by `id`, `tenant_id`, `deleted_at` only; the code moved from `enrollments-promotions.service.ts:123–127`. | Still holds; no clause makes an out-of-year source a violation. | OWNER |
| 112 | grades-3 | `backend/src/grades/grades-reports.service.ts:131` `grade.assessments?.weight?.toString() ?? 1,`. | Still holds; default weight is a product decision. | OWNER |
| 154 | students-8 | `backend/src/students/student-atomic-update.helper.ts:44–48` updates `date_of_birth` with no consent-policy check. | Still holds; the consent rule on update is a legal/product decision (with G3.9 counsel). | OWNER |
| 166 | students-20 | `backend/src/students/child-consent-policy.service.ts:58–99` `updatePolicy` writes no audit row. | Still holds; INV-SEC-010 scope does not settle it. | OWNER/spec |
| 191 | students-F1 | `backend/src/students/students-profile.service.ts:131–162` `getByProfileWithEnrollments` uses a bare `include` (all `students` scalars, including `notes`, `schema.prisma` students model), while `getByProfile` (:110–122) uses `studentByProfileSelect`, whose header says it exists so `notes` "cannot escape". | Reproduces by inspection; BINDING candidate. Needs a failing backend spec (outside lanes). | ENG (backend) |
| 192 | students-F2 | Portal `apps/portal/src/components/students/StudentTranscript.tsx:29` types `subjects: ISubject[]` and calls `record.subjects.map` (:119, :239) and `.reduce` (:253); the backend history rows `backend/src/students/students-transcript.service.ts:127–137` select `subjects: { select: { id, name, code } }`, one object per grade row. | Reproduces by inspection (a TypeError on any student with a grade); BINDING candidate. Needs a failing portal test (outside lanes). | ENG (portal) |

Status changes: none. No entry has a reproducing artifact on H, and none is
refuted by the code, so the ledger rules give an agent no transition here.
Three entries (attendance-7, students-F1, students-F2) are ready to become
BINDING as soon as the backend or portal lane lands the failing test; nine
need an owner or spec decision.

### Proposed evidence cell (G8.1 / 185) — NOT MET

> 2026-11-28 section B4 (notes `docs/evidence/preflight-b4-convergence-machinery-20261128.md`):
> ledger unchanged (BINDING low 14; HYPOTHESIS 25 = medium 12 + low 13; 2
> FIXED_NOT_LIVE). The 12 medium HYPOTHESIS entries were re-checked against
> `ef4c19816d` with file:line evidence: none is refuted; attendance-7
> (INV-TRUTH-006), students-F1 (`getByProfileWithEnrollments` bare include)
> and students-F2 (portal transcript `.map` on an object) reproduce by
> inspection and need a failing backend/portal test to become BINDING (ENG);
> the other nine need an owner or spec decision (OWNER). The 13 low
> hypotheses, 14 low BINDING entries and the production migrations remain.

Gap list line for G8.1, new wording:

> - G8.1 (NOT MET) — 12 medium HYPOTHESIS entries adjudicated (none refuted;
>   3 ready for a BINDING test, 9 need an owner/spec decision). Closer: ENG
>   for the 3 tests and the 13 low hypotheses; OWNER for the 9 decisions and
>   the production migrations. Next: failing tests for attendance-7,
>   students-F1, students-F2.

## G8.2 — exact-commit stopping condition, closed revert-proven tests and fresh Tier A

### Before (re-measured on this tree)

- Gate [66] was red. `python3 -B scripts/masterpiece/ledger_integrity.py --state scripts/masterpiece/state.json --root .`
  → `FAIL: ledger[111] regression_test backend/src/grades/grade-upsert-one.helper.spec.ts changed since CLOSE`
  and the same for ledger[117], [126], [128], [135], [149], [150], [151];
  exit 1. Its unittest block → `FAILED (failures=1)`
  (`test_real_state_ledger_passes_integrity`).
- Cause: three prettier commits now on `origin/dev` (gate 15a) reformatted
  five pinned CLOSED specs: `ed37c5a073` (grades: one arrow function joined
  onto one line), `ac14362e32` (onboarding: three blank lines removed),
  `8f125ac2a2` (students: one return object wrapped, one blank line removed).
  For each spec, the blob before that commit hashes to the pinned value, and
  `git diff -w --ignore-blank-lines` shows no assertion changed.
- `docs/evidence/gate66/` held 54 revert-proof records for 51 finding ids;
  the ledger has 144 CLOSED entries.

### Built

INV-VERIFY-075 needs a changed pinned test to get a new revert-proven pin,
not an unconditional re-hash. The 8 entries were replayed on `ef4c19816d`
with the mutations recorded in their 2026-11-26 replays: each production
change applied, the pinned spec run (expected failure), the exact bytes
restored (`git diff --quiet` clean), then all five pinned specs run together
three times in fresh processes:

| Ledger | Finding | Mutation (production file) | Reverted |
| --- | --- | --- | --- |
| 111 | grades-2 | `grade-upsert-one.helper.ts`: subject_id/term_id dropped from the existing-grade lookup | `Tests:       2 failed, 5 passed, 7 total` |
| 117 | grades-8 | same file: update branch returns `action: 'CREATE'` | `Tests:       1 failed, 8 passed, 9 total` |
| 126 | grades-17 | same file: letter_grade/points recompute removed from the update branch | `Tests:       2 failed, 5 passed, 7 total` |
| 128 | grades-19 | same file: `verified_by: null`/`verified_at: null` removed | `Tests:       1 failed, 6 passed, 7 total` |
| 135 | onboarding-4 | `onboarding.controller.ts`: findUnique wrapped in try/catch returning nulls | `Tests:       1 failed, 19 passed, 20 total` |
| 149 | students-3 | `legacy-student-import-scope.helper.ts`: school-scope spread removed | `Tests:       1 failed, 4 passed, 5 total` |
| 150 | students-4 | same file: `if (!studentRow) throw …` removed | `Tests:       1 failed, 4 passed, 5 total` |
| 151 | students-5 | `students-mutations.service.ts`: pre-fix `options.organizationId ?? user?.organization_id` | `Tests:       1 failed, 6 passed, 7 total` |

Restored, three fresh runs of the five specs: `Tests:       48 passed, 48 total`
(×3). Each fail count matches the 2026-11-26 replay. Record:
`docs/evidence/gate66/proofs-replay-format-20261128.json`. In
`scripts/masterpiece/state.json` only those 8 entries changed (16 lines):
`body_sha256` set to the current hash, and the replay appended to
`revert_proof` (the precedent of `a319d0456a`, `3d4a42e1dc`).

### After

`python3 -B scripts/masterpiece/ledger_integrity.py --state scripts/masterpiece/state.json --root .`
→ `PASS: ledger integrity derivation holds (INV-VERIFY-066..075 ledger rules)`.
Gate [66] unittest block (four files, including the new G8.3 test) →
`Ran 80 tests in 456.686s` / `OK` (floor 80). Gate [66] is green on this tree.

### Proposed evidence cell (G8.2 / 187) — PARTIAL

> 2026-11-28 section B4 (notes `docs/evidence/preflight-b4-convergence-machinery-20261128.md`):
> gate [66] had gone red on dev: prettier commits `ed37c5a073`,
> `ac14362e32`, `8f125ac2a2` reformatted five pinned CLOSED specs (8 entries
> "changed since CLOSE"). The 8 were replayed on `ef4c19816d` (each recorded
> mutation fails its spec; restored, `Tests: 48 passed, 48 total` ×3) and
> re-pinned (`docs/evidence/gate66/proofs-replay-format-20261128.json`);
> `ledger_integrity.py` → `PASS: ledger integrity derivation holds …`; the
> gate [66] block now includes `test_anchor_invalidation.py` (floor 80).
> Not proven: 96 CLOSED entries still have no retained revert proof (this job
> added none for new ids); no Tier A or CODE-CONVERGED receipt; no fresh
> three-pass run of every CLOSED test at one commit; open BINDING/HYPOTHESIS
> entries remain (G8.1). Gate-wide risk: any formatter pass over a pinned
> spec turns gate [66] red; a formatting-only exception needs an owner/spec
> decision (INV-VERIFY-075 forbids silent re-pinning). Closer: ENG.

Gap list line for G8.2, new wording:

> - G8.2 (PARTIAL) — gate [66] is green again after the 8 prettier-changed
>   pins were replayed and re-pinned; 96 CLOSED entries still lack a revert
>   proof; no Tier A or CODE-CONVERGED receipt; no fresh three-pass run.
>   Closer: ENG. Next: extend `docs/evidence/gate66/` proofs to the next batch
>   of CLOSED ids.

## Not mine (needs the owner or an independent reviewer)

- G8.1: decisions for the nine owner/spec entries (assessments-11,
  attendance-5, -8, -9, -12, enrollments-8, grades-3, students-8, -20);
  production migrations for the 2 FIXED_NOT_LIVE items.
- G8.2: a CODE-CONVERGED claim needs the Tier A receipt and an independent
  review boundary; neither is an agent output.
- G8.3: approving and binding a new anchor goes through the canonical
  lifecycle, under its owner gates.
- Corpus contract: this job adds four tracked files. Whether
  `scripts/masterpiece/corpus-contract.json` then needs a reseal was not
  checked here; the precedent (`675af6c30e`) reseals from a clean tree after
  integration merges.
