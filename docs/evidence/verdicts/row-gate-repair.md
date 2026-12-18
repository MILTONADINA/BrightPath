VERDICT: FIX — 5671a50eb fixes the prior blocker and should-fix, and every live probe and bypass I tried fails closed, but 6 of the reviewed-entry and UNRESOLVED match predicates survive mutation in the fixture suite, so the per-pair and per-file holding is not yet proved by any mutation test.

Reviewed: origin/feature/b80-cloud7-repair-row-contradiction-gate-20261218 @ 5671a50eb, BASE c3de3d9e8. Worktree left clean (`git status --short` gives 0 lines).

## Findings
1. scripts/check-row-credit-contradictions.test.mjs:249-332, against .mjs:651-657 and 682-698. **should-fix.** These mutants leave `# pass 12 # fail 0`: dropping `e.crediting_file ===`, `e.not_proven_file ===`, `e.row_label ===`, `c.keys.includes(e.row_key)` (made `true`), unresolved `x.surface ===`, and unresolved `x.file ===`. The live code is correct (see probes C-move and D below), but no fixture moves a held title or held source to another file, changes its row label or key, or changes its surface. One of the tests is even named "held by surface, file, source and count". Fix: add those fixtures and confirm each mutant then fails.
2. scripts/check-row-credit-contradictions.mjs:628 (count validation). **note.** Replacing it with `if (false)` leaves 12/12 passing, because no fixture covers a missing or invalid `count`. A live run with `count` deleted gives rc=1 (`ERROR reviewed entry 0: count must be a positive integer`). Without the check, a missing count defaults to 1 through `?? 1`, so the effect is mild.
3. scripts/row-credit-contradictions.reviewed.json:2 (`$comment`). **note.** The comment calls the 235 UNRESOLVED holds "shrink-only debt", but nothing enforces shrink-only. A new `unresolved` entry with any reason of 40 or more characters passes. All 235 holds share one boilerplate reason. Growth is visible in the JSON diff, which answers the prior should-fix, but the debt has no ratchet.
4. .mjs:682-698. **note (inherent).** An UNRESOLVED hold pins the source text, not the runtime value. 27 held sources are almost entirely dynamic, for example `` `${branch}` ``, `` `${raw}` ``, `method`, `cls . name`, and `` `${kNativeA11yReport} FR-016` `` (a constant from another file). Changing the data or the imported constant behind them can rename rows without failing the gate.
5. .mjs:637-648. **note.** Unknown fields are accepted (extra-field probe: rc=0). Duplicate entries are not rejected, but a duplicate only passes if a matching live duplicate exists, so it is equivalent to a visible count bump (dup-entry and dup-unres probes: rc=1, stale).

## Prior findings re-probed (live tree)
- Blocker 1: appended `describe('feature 01 FR-014 grade review credited (probe)', ...)` to backend/src/hod/grade-review-target.FR-014.spec.ts. rc=1, `row-credit contradictions: 10925 files, 202 contradictions (188 reviewed, 14 unreviewed), 0 stale reviewed entries, 235 unresolved titles (235 reviewed, 0 unreviewed, 0 stale)`. FIXED.
- Should-fix 2: appended `describe(t('BP-ACCOUNT-STATUS-001 FR-016 credited'), ...)` to identity-feature-21-account-rows.spec.ts, beside its NOT_PROVEN FR-016 describe. rc=1, `... 236 unresolved titles (235 reviewed, 1 unreviewed, 0 stale)`. FIXED.

## New bypass attempts (live tree; each restored with cp and checked equal with cmp)
- A, duplicate of a held crediting title (fr-016-report-rows.spec.ts:261): rc=1, `190 contradictions (188 reviewed, 2 unreviewed)`.
- B, whitespace rename of that title: rc=1, `(186 reviewed, 2 unreviewed), 2 stale`. B2, quote style only: rc=0, correct because the title is identical.
- C, the held title moved to a new file: rc=1, `(186 reviewed, 2 unreviewed), 2 stale reviewed entries`.
- D, held UNRESOLVED source changed (BP-ACADEMIC-CALENDAR-001.admission.spec.ts:75): rc=1, `(234 reviewed, 1 unreviewed, 1 stale)`. D2, spaces inside `${ }` only: rc=0 (the source is normalised).
- E, held UNRESOLVED title duplicated: rc=1, `236 unresolved titles (235 reviewed, 1 unreviewed, 0 stale)`.
- Edits to the reviewed JSON (--reviewed scratch copy). Each of these gives rc=1 with the ERROR shown: empty reason (`missing reason`), missing reason, missing count, count 0, count "1", unresolved hold missing count, whitespace-only reason, missing crediting_title, no unresolved array, entries given as an object. Malformed JSON gives rc=1. Extra fields give rc=0 (finding 5).
- Bounds: matching is O(contradictions x entries), here 188 x 188 plus 235 x 235. Greedy first-fit can only fail falsely, never pass falsely, because every entry must be used exactly `count` times. One entry covers exactly `count` items.

## Commands (exit code read directly; output redirected to a file, then tailed)
- `node --test scripts/check-row-credit-contradictions.test.mjs`: rc=0, `# tests 12 # pass 12 # fail 0`. This equals node_test_floor 12 at ci-local-gates.sh:2021 (raised from 9).
- `node scripts/check-row-credit-contradictions.mjs`: rc=0, `row-credit contradictions: 10925 files, 188 contradictions (188 reviewed, 0 unreviewed), 0 stale reviewed entries, 235 unresolved titles (235 reviewed, 0 unreviewed, 0 stale)`.
- `bash -n scripts/ci-local-gates.sh`: rc=0. Every `node_test_floor` call, including multi-line continuations, is immediately followed by `[ $? -ne 0 ] && fail=1` (awk scan found 0 exceptions). The new lines sit in gate [44] (line 2007), which is the gate INV-VERIFY-201 cites.
- `CI=true pnpm install --frozen-lockfile --prefer-offline`: rc=0, `Done in 32.3s`. Then `node scripts/check-spec-traceability.mjs`: rc=0, `PASS` (527 clauses, 0 UNENFORCED, INV-VERIFY-201 among the new clauses).
- Range scope: `git diff --name-only 4e922f86e..5671a50eb` touches only the spec, the cloud7 report, the .mjs, the .test.mjs, ci-local-gates.sh and reviewed.json. No other test files.
- BASE..head across backend and apps:
  - 69 modified files. Their changed lines are only test titles and header comments (Flutter FakeSealer notes). `grep -c expect` is equal at BASE and head for every modified file.
  - 6 added Flutter files (feature57 FR-010/FR-011 tests, fake-sealer scan and guard, and two fixtures) come from 617022e88..dc0ed2501, the earlier reviewed commits.

## Mutation proofs (.mjs saved with cp; each restored with cp, `cmp` equal, post-run `# pass 12 # fail 0`)
- M1, drop `e.crediting_title ===`: `# pass 11 # fail 1` (test 7, one title pair).
- M5, drop `e.not_proven_title ===`: `# pass 11 # fail 1` (test 7).
- M2, ignore count (`used < count` made `true`): `# pass 11 # fail 1` (test 8, exact count).
- M3, drop `unres.unreviewed.length` from the exit status: `# pass 11 # fail 1` (test 9).
- M4, make the unresolved stale list `[]`: `# pass 11 # fail 1` (test 9).
- M6, drop `x.source ===`: `# pass 11 # fail 1` (test 9).
- M7, drop `unres.stale.length` from the exit status: `# pass 11 # fail 1` (test 9).
- M15, drop `stale.length` from the exit status: `# pass 10 # fail 2`.
- Survivors (finding 1 and 2), all `# pass 12 # fail 0`:
  - M8, count validation.
  - M9, unresolved surface.
  - M10, unresolved file.
  - M11, crediting_file. Independently re-run by the coordinator session (line 652 `e.crediting_file === c.crediting.file &&` -> `true &&`): rc=0 `# pass 12`, `# fail 0`; restored with cp, cmp equal.
  - M12, not_proven_file.
  - M13, row_label.
  - M14, row_key.

## Hygiene
- No floor or baseline lowered in BASE..head. The only floor change is 9 to 12.
- No added eslint-disable, ts-ignore, ts-expect-error, .skip, .only, .todo, `|| true`, continue-on-error or Dart ignore (grep of the added lines: 0 hits).
- INV-VERIFY-201 "Enforced by" cites only scripts/check-row-credit-contradictions.mjs, reviewed.json and .test.mjs, through gate [44].

## Clause-id collisions
`git ls-remote origin 'refs/heads/feature/b80-*'` listed 115 refs. I fetched each and grepped for `### INV-VERIFY-201`. Three branches define it, all the same clause in this lineage:
- b80-cloud2-row-contradiction-gate-20261217, the original and expected.
- b80-cloud3-verdict-row-contradiction-gate-20261217, the prior verdict, built on cloud2.
- b80-cloud7-repair-row-contradiction-gate-20261218, this branch.

No other branch defines it.

## Not run
- Flutter (not installed).
- `scripts/ci-local-gates.sh` in full; only the relevant lines and gates were run.
- Canonical backend Docker verification: no backend source changed in the range, only test titles.
- Nothing that reaches hosted Supabase or Vercel; no .env read.
