# P1 preflight remeasurement — roadmap item 16

Status: VERIFIED_SCOPED_REMEASUREMENT. The recorded `to_close` selections for
G5.2 and G6.4 are verified; neither broad checklist row is declared MET. The
canonical checklist, historical row JSON and lifecycle state are unchanged.

## Source and authority

- Tested source commit: `f6c382cbaa858222b436611c415dac76c41bf364`.
- Tested source tree: `c1c625ec2aec12cd70ac31e659427c4331f259e9`.
- Branch: `feature/p16-ack-orphan-remeasure-20261206`.
- Measurement timestamp: `2026-12-07T03:07:50Z`.
- The source snapshot was clean after restoring the mutation. The evidence-only
  commit is a descendant of this tested source, not a claim that tests ran on a
  future commit. The JSON retains exact commands, outputs, exits, input SHA-256
  hashes, per-file test counts, floors, warnings and scope decisions.
- Requirements: `docs/architecture/PREFLIGHT_CHECKLIST.md:129-130,158-160`;
  historical rows:
  `docs/evidence/preflight-v1-rows-20261130.json:611-624,778-791`; invariants:
  INV-VERIFY-001/002/003/005.

The historical attendance-only premise is stale: this tree has grades and
finance acknowledgement tests. The three historical backend orphan repairs
already exist; no source repair or new checker was needed. The requested orphan
command also scans Playwright, marketing, backend and Flutter statically; those
counts are not executed test totals. Gate [34b]'s exact backend environment is
at `scripts/ci-local-gates.sh:1668-1671`.

## Fresh requested proofs

| Command (repository root)                                                                                                                                                                                   | Exit | Actual result                                                                                                                                                                                                                                                                              |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `pnpm --dir apps/portal exec vitest run --maxWorkers=3 g52`                                                                                                                                                 | 0    | Test Files 14 passed (14) / Tests 63 passed (63)                                                                                                                                                                                                                                           |
| `node scripts/check-portal-orphan-tests.mjs apps/portal/src`                                                                                                                                                | 0    | PASS: 3262 portal test files — 0 orphans (23 assert against repository artifacts, the rest import product code) / PASS: 58 portal Playwright suites — 0 orphans / PASS: 10 marketing suites — 0 orphans / PASS: 6745 backend suites — 0 orphans / PASS: 612 Flutter test files — 0 orphans |
| `sh scripts/assertion-free-spec-ratchet.sh`                                                                                                                                                                 | 0    | assertion-free spec blocks: 2384 (baseline 2384) / PASS                                                                                                                                                                                                                                    |
| `SCAN_ROOT=backend/src TEST_SUFFIXES=.spec.ts LABEL=backend EXCLUDE_CATCH_SWALLOW=1 BASELINE_FILE=backend/.vacuous-test-baseline MIN_FILES=1300 MIN_BLOCKS=19000 sh scripts/portal-vacuous-test-ratchet.sh` | 0    | backend vacuous tests: 26 (baseline 26) over 54774 tests in 6669 files / PASS                                                                                                                                                                                                              |

The same capped g52 selection also ran with `--reporter=verbose`, exit 0:
`Test Files  14 passed (14)` and `Tests  63 passed (63)`. The JSON retains all
executed case titles and warnings. Per-file counts reconcile with the filesystem
selection; no skipped cases occur in this executed set.

### Executed g52 inventory

| File                                                                                       | Passed tests |
| ------------------------------------------------------------------------------------------ | -----------: |
| `apps/portal/src/pages/finance/collection/AllocationForm.g52-commit-receipt.test.tsx`      |            4 |
| `apps/portal/src/pages/finance/collection/FeeDraftEditor.g52-commit-receipt.test.tsx`      |            4 |
| `apps/portal/src/pages/finance/collection/FeeItemEditor.g52-commit-receipt.test.tsx`       |            4 |
| `apps/portal/src/pages/finance/collection/FeePublishDialog.g52-commit-receipt.test.tsx`    |            3 |
| `apps/portal/src/pages/finance/collection/ObligationIssuePage.g52-commit-receipt.test.tsx` |            3 |
| `apps/portal/src/pages/finance/collection/ReversalQueue.g52-commit-receipt.test.tsx`       |            3 |
| `apps/portal/src/pages/finance/collection/ReversalRequestForm.g52-commit-receipt.test.tsx` |            4 |
| `apps/portal/src/tests/components/fees/g52-manual-payment-receipt.test.tsx`                |            4 |
| `apps/portal/src/tests/components/fees/g52-record-payment-receipt.test.tsx`                |            5 |
| `apps/portal/src/tests/pages/attendance/g52-commit-receipt.test.tsx`                       |            4 |
| `apps/portal/src/tests/pages/finance/g52-settlement-receipt.test.tsx`                      |            4 |
| `apps/portal/src/tests/pages/grades/g52-commit-receipt.test.tsx`                           |            4 |
| `apps/portal/src/tests/pages/grades/g52-grade-receipt.test.tsx`                            |            8 |
| `apps/portal/src/tests/pages/grades/g52-review-receipt.test.tsx`                           |            9 |

### Non-vacuity and retained debt

- Orphan floors (files): portal 3262 >= 2200; Playwright 58 >= 18; marketing
  10 >= 2; backend 6745 >= 1500; Flutter 612 >= 330.
- Assertion-free corpus: 6669 files >= 800; 2384 blocks >= 2300; 2384 ==
  unchanged baseline 2384. This is debt, not zero weak tests.
- Backend vacuity: 6669 files >= 1300; 54774 parsed blocks >= 19000; 26 ==
  unchanged baseline 26. Parsed blocks are not executed backend tests.
- Restored orphan selftest:
  `PASS: classifier selftest — 45 shapes classified correctly`.
- Backend-mode vacuity selftest:
  `selftest cases: 48 flag / 39 clean + 2 imported-helper, failures: 0`.
- Assertion detector selftest:
  `PASS: assertion-free detector selftest (3 positive, 2 negative shapes)`.
- Empty-corpus control,
  `node scripts/check-portal-orphan-tests.mjs docs/evidence`, exit 1 as
  expected:
  `FAIL: scanned only 0 portal test files under docs/evidence (floor 2200) — a moved directory must not read as "no orphans".`
- These are the requested checker selections plus detector controls, not a full
  CI aggregate. The shell baseline-parser selftest from full gate [11] was not
  run.

## Mutation: remove the orphan guard, then restore

Temporarily changed `scripts/check-portal-orphan-tests.mjs:351` from
`return 'orphan'` to `return 'first-party'`, without changing assertions.
`node scripts/check-portal-orphan-tests.mjs --selftest` exited 1, expected:

    FAIL: orphan-test classifier selftest failed —
      expected orphan, got first-party — vitest-only suite asserting on its own literal

Restored the original line, reran the selftest (45 shapes, exit 0), and reran
the live scan (zero orphans in all five corpora, exit 0). The clean snapshot's
`git diff --exit-code` returned 0. No checker mutation is delivered.

## Row dispositions and exact remaining work

### G5.2

Historical verdict: `PARTIAL`. Recorded `to_close`:

> Add the same acknowledgement/lost-response/tab-loss assertions for grades and
> finance.

Scoped closing criterion: VERIFIED. Proposed broad-row disposition: PARTIAL;
canonical row unchanged. Fresh component tests cover acknowledgement,
indeterminate network/5xx responses and same-intent retry for attendance, grade
draft/submit/review/moderation/publication, manual settlement/payment,
fee-policy draft/publication, fee items, allocation, reversal request/decision
and obligation issue. Input-bearing grade/finance forms exercise page-local loss
by unmount/remount; this is not physical-device proof.

Remaining:

- No universal screen/profile closure: the named g52 selection is not a census
  of every enabled screen. Reconcile the candidate release profile with its
  complete screen/state matrix and add any missing cases.
- Physical-device loss, measured RPO and custody/revocation behavior are NOT
  RUN. On the profile representative low-end Android device and adverse network,
  execute the admitted journey/device-loss and revocation scenarios; retain
  source-bound measurements and policy evidence.
- Moderation has a lost-response retry case but no separately selected 5xx case;
  obligation issue, reversal decision and fee-policy publication have no
  selected remount-loss case. These selections do not prove those axes
  universally.
- Component API calls use fixtures/mocks. Browser/native E2E and authoritative
  durable backend settlement are NOT RUN; execute those in an authorized
  disposable environment for the candidate rather than treating UI tests as
  backend proof.

### G6.4

Historical verdict: `NOT_MET`. Recorded `to_close`:

> Make the three listed backend suites reach product code (import the product
> module under test) so gate [36] reports zero orphans.

Scoped closing criterion: VERIFIED. Proposed broad-row disposition: PARTIAL;
canonical row unchanged. The three historical backend orphan candidates now have
runtime product imports/assertions. The fresh gate-[36] checker reports zero
orphans across all five corpora. Gate-[11] live assertion-free ratchet and the
exact gate-[34b] backend vacuity selection exit zero without changing either
baseline.

Remaining:

- Ratchet PASS is not zero weak tests: 2384 assertion-free blocks and 26 vacuous
  tests remain admitted debt. Replace those shapes with meaningful assertions
  and tighten baselines only after fresh measurement.
- No comprehensive remeasurement of skips, warning suppressions, other
  baselines, placeholders/debug credentials or implementation-authored
  assertions was performed. Run the corresponding current source-bound checks
  and independent review before broad G6.4 closure.
- The assertion-free detector selftest ran; the shell baseline-parser selftest
  in the full gate-[11] wrapper did not run. The four requested selections are
  not a complete CI gate-section or canonical backend receipt.
- Full CI, canonical Docker backend battery, production builds, real PostgreSQL,
  staging, native/device and live checks are NOT RUN. Use the canonical runner
  on an authorized isolated Docker host and retain its run/check receipt for any
  G6.1/convergence/release claim; no such claim is made here.

## Warnings and non-claims

The verbose payment-fixture run emitted the forwardRef two-parameter warning and
MUI's out-of-range `bank_transfer` warning (available values `""`). Git reported
`warning: unable to find all commit-graph files`. These are preserved in the
JSON; no suppression or warning-free claim was added.

Backend Jest, backend type checking, lint, production builds, full canonical
Docker/CI, real PostgreSQL, staging, physical device and live/owner approval are
NOT RUN. Before any broader G6.1, convergence, release or live claim, run the
canonical battery and relevant candidate/profile-bound environment checks. No
lifecycle, release, deployment or universal checklist closure is established.

Recovery is to revert only this evidence commit if rejected. No application,
database or provider state changed.
