VERDICT: FIX — the gate and the 188 title-only retitles are sound and green, but reviewed exceptions are file-pair wide (new contradictions in the 35 held file pairs pass unseen) and UNRESOLVED titles have no ratchet.

Branch under review: `feature/b80-cloud2-row-contradiction-gate-20261217` at 4e922f86eb (one commit on BASE dc0ed25016; BASE is an ancestor).
Range: 66 files, +1512/-183. 61 test files changed titles only; new checker, its tests, reviewed-exceptions JSON, gate [44] lines and clause INV-VERIFY-201.

## Findings

1. scripts/check-row-credit-contradictions.mjs:610-614 (`entryMatches`) — **blocker**. A reviewed entry matches on
   crediting file + NOT_PROVEN file + label + row key, with no line, title or count anchor. Every new crediting
   title added to a held file is therefore pre-approved. Probe on a scratch worktree: appending
   `describe('feature 01 FR-014 grade review credited (probe)', ...)` to backend/src/hod/grade-review-target.FR-014.spec.ts
   raised contradictions 188 -> 202, all "reviewed", exit 0. Last line:
   `row-credit contradictions: 10925 files, 202 contradictions (202 reviewed, 0 unreviewed), 0 stale reviewed entries, 235 unresolved titles`.
   The held files are the feature 01/13/18/57/60/97 grade/sync/conduct rows, which are the riskiest ones. Fix: anchor each entry
   to the exact crediting and NOT_PROVEN titles (or the pair's lines plus a per-entry count) so any added pair is unreviewed;
   add a fixture test for "new title in a reviewed file pair fails".
2. scripts/check-row-credit-contradictions.mjs:636-655,697-702 — **should-fix**. UNRESOLVED titles are counted but never bounded.
   A crediting title built by a helper call, e.g. `describe(t('BP-ACCOUNT-STATUS-001 FR-016 credited'))`, next to a
   NOT_PROVEN sibling passes: unresolved 235 -> 236, exit 0 (`... 188 contradictions (188 reviewed, 0 unreviewed), 0 stale reviewed entries, 236 unresolved titles`).
   The clause says such a title is "reported UNRESOLVED and never guessed" but nothing stops the count growing. Fix: a
   ratchet baseline (count or fingerprint list) that fails on growth, plus a fixture test.
   Positive control (same titles as plain literals) fails correctly: exit 1, `194 contradictions (188 reviewed, 6 unreviewed)`.
3. scripts/row-credit-contradictions.reviewed.json — **note**. 35 entries hold 188 pairs for the CTO, including one the
   branch itself calls a stale NOT_PROVEN (feature 09 FR-016, message-report.row-proof-w15-feature-09.spec.ts). Those
   are CTO decisions, not defects of this branch; after finding 1 they should be one entry per title pair.
4. Retitles — **note, verified clean**. `git diff -U0` over backend/ and apps/ changes only test-title strings (one
   `testWidgets(` line and one `() {` line move because a Dart title wrapped). Per file, `grep -c expect` is identical at
   BASE and HEAD for all 61 files. Retitles only remove credit (each one adds NOT_PROVEN with a reason), so they inflate nothing.
   Old titles survive only in docs/evidence/rows-e-own-feature-20261127.md (historical evidence) and in the new test fixture.
5. Clause id INV-VERIFY-201 — **note**. No collision: of 67 remote refs (`feature/b80-*` + first-school-integration),
   only this branch defines `### INV-VERIFY-201`. No brief on origin/chore/b80-cloud-briefs-20261217 (d3f5a0a87) reserves
   201 (T3 reserves 202-204), so the reservation can't be confirmed from the repository. The CTO should confirm it.
6. Pre-existing, not caused by this branch: `check-cross-surface-source-proofs.mjs` (gate [44], line above the new lines)
   exits 1 at BASE and at HEAD with the same two flutter debt lines (fake_sealer_row_credit_guard_test.dart,
   feature57_fr010_shell_cache_test.dart: `1 > 0`). Also `backend npm ci` fails at HEAD: lockfile is missing chokidar@4.0.3/readdirp@4.1.2.

## Commands (last lines)

- `node --test scripts/check-row-credit-contradictions.test.mjs` -> exit 0, `# pass 9`, `# fail 0` (floor 9 in gate = real 9).
- `node scripts/check-row-credit-contradictions.mjs` -> exit 0, `row-credit contradictions: 10925 files, 188 contradictions (188 reviewed, 0 unreviewed), 0 stale reviewed entries, 235 unresolved titles`.
- `bash -n scripts/ci-local-gates.sh` -> exit 0. The new `node_test_floor` line and the checker line each have their own `[ $? -ne 0 ] && fail=1`.
- `node scripts/check-spec-traceability.mjs` (after `pnpm install --frozen-lockfile`) -> exit 0, `PASS` (527 clauses, 0 UNENFORCED).
- `node scripts/check-behavioural-proofs.mjs --selftest && node scripts/check-behavioural-proofs.mjs` -> exit 0, `PASS`.
- `jest` on all 52 changed backend specs (backend/node_modules from pnpm install, `prisma generate`) -> exit 0, `Tests: 456 passed, 456 total`.
- Backend typecheck and OpenAPI checks: not needed. No controller, DTO or production source changed.

## My mutation proofs (scripts/check-row-credit-contradictions.mjs; restored each time with `cp` from a saved copy, `cmp` equal)

- M1 rule (a) disabled (`if (false && ruleA)`) -> test exit 1, `# fail 4`.
- M2 different-feature guard in `sharedRowKeys` removed -> exit 1, `# fail 2`.
- M3 stale entries never reported (`[].filter`) -> exit 1, `# fail 1`.
- M4 empty walk treated as non-empty -> exit 1, `# fail 1`.
- M5 `isNotProven` always false -> exit 1, `# fail 7`.
- After restore: `# pass 9`, `# fail 0`.
- Gaps the suite does not catch: findings 1 and 2 (no fixture for a new title in a reviewed pair, or for unresolved growth).

## Hygiene

No baseline, floor or ratchet lowered. No suppression added (no eslint-disable, ts-ignore, skip/only, `|| true`). No assertion deleted.
The gate lines sit in section [44], and INV-VERIFY-201's Enforced by field cites only the checker, its JSON and its test.

## Could not run here

- Flutter: no `flutter`/`dart` on PATH. The 9 changed Dart test files were not compiled or run (only title strings changed; `$_req` interpolations kept).
- Portal vitest: no portal test file changed. Not run.
- Full `scripts/ci-local-gates.sh` and the canonical Docker backend verification: not run.
