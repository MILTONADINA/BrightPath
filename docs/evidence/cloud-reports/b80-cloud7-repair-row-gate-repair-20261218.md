REPAIR row-gate-repair: 0 blockers fixed, 1 should-fix fixed, 2 notes fixed (2, 5), 2 notes left (3 no ratchet: needs a decision; 4 inherent); decisions needed: shrink-only ratchet for the 235 UNRESOLVED holds?

BASE: origin/feature/b80-cloud7-repair-row-contradiction-gate-20261218 @ 5671a50eb. DELIVER: feature/b80-cloud7-repair-row-gate-repair-20261218 (head SHA: the commit carrying this file).
Verdict: origin/feature/b80-cloud3-verdict-row-gate-repair-20261217:docs/evidence/verdicts/row-gate-repair.md.

## What changed
- Finding 1 (should-fix): scripts/check-row-credit-contradictions.test.mjs gains "a reviewed pair is held by both files, its row label and its row key" (crediting title moved to another file; NOT_PROVEN title moved; entry with another row_label; entry with another row_key; each must give `0 reviewed, 1 unreviewed), 1 stale`) and "an UNRESOLVED hold is held by its surface and its file" (hold with surface portal; held source moved to another file; each `0 reviewed, 1 unreviewed, 1 stale`).
- Finding 2 (note): fixture cases for count missing, 0, "1", 1.5 and a hold missing count; each must exit 1 with `count must be a positive integer`.
- Finding 5 (note): scripts/check-row-credit-contradictions.mjs checkFields now rejects unknown fields (allowed: the required strings, `count`, and `lines` on pair entries, which 188 live entries carry), duplicate identities (`duplicates reviewed entry N; raise its count instead`) and non-object entries; loadReviewed drops non-objects so a `null` entry reports an ERROR instead of throwing. Live reviewed.json: 188 entries / 188 distinct identities, 235 holds / 235 distinct, no unknown fields, so no data change.
- INV-VERIFY-201 Normative, Falsified by and Enforced by text extended to the per-field holding and reviewed-file validation; no new clause or gate id.
- scripts/ci-local-gates.sh:2021 node_test_floor 12 -> 15 (real count 15), still followed by its own `[ $? -ne 0 ] && fail=1`.

## Commands (exit code read directly, output to a file)
- `node --test scripts/check-row-credit-contradictions.test.mjs`: rc=0, `# tests 15 # pass 15 # fail 0`.
- `node scripts/check-row-credit-contradictions.mjs`: rc=0, `row-credit contradictions: 10925 files, 188 contradictions (188 reviewed, 0 unreviewed), 0 stale reviewed entries, 235 unresolved titles (235 reviewed, 0 unreviewed, 0 stale)`.
- `bash -n scripts/ci-local-gates.sh`: rc=0. awk scan: every node_test_floor call is followed by its own status line (only hit is the function definition).
- `CI=true timeout 600 pnpm install --frozen-lockfile --prefer-offline`: rc=0, `Done in 52.6s`; then `node scripts/check-spec-traceability.mjs`: rc=0, `PASS` (527 clauses, 108 gates, 0 UNENFORCED).

## Mutation proofs (.mjs copied aside; each mutant applied by exact string replace; restored with cp, `cmp` rc=0; post-run `# pass 15 # fail 0`)
- M8 count validation `if (false)`: `# pass 14 # fail 1` (test 12, reviewed-file validation).
- M9 drop `x.surface === u.surface &&`: `# pass 14 # fail 1` (test 11).
- M10 drop `x.file === u.file &&`: `# pass 14 # fail 1` (test 11).
- M11 `e.crediting_file === ... &&` -> `true &&`: `# pass 14 # fail 1` (test 10).
- M12 drop `e.not_proven_file ===`: `# pass 14 # fail 1` (test 10).
- M13 drop `e.row_label ===`: `# pass 14 # fail 1` (test 10).
- M14 `c.keys.includes(e.row_key)` -> `true`: `# pass 14 # fail 1` (test 10).
- N1 unknown-field check off, N2 duplicate check off, N3 not-object error dropped, N4 non-object filter removed: each `# pass 14 # fail 1` (test 12).
- Re-check of earlier kills: M1 drop crediting_title `# pass 14 # fail 1` (test 7); M6 drop unresolved source `# pass 14 # fail 1` (test 9).

## Left
- Note 3: nothing makes the 235 UNRESOLVED holds shrink-only; a new hold with a 40+ char reason passes (visible only in the JSON diff). A ratchet (count may not exceed a baseline) is a governance choice about whether new runtime-built titles may ever be admitted; not guessed. Safe default kept: current behaviour, no weakening.
- Note 4 (inherent): a hold pins source text, not the runtime value; not fixable statically without evaluating the test files.

## Not run in the cloud
- Full `scripts/ci-local-gates.sh`, Flutter, canonical backend Docker verification (no backend source changed). Nothing reached hosted Supabase or Vercel; no .env read.

## Decisions needed from the CTO
- Should UNRESOLVED holds be shrink-only (a baseline count that may only fall), so a new runtime-built title must be rewritten as a static string rather than held?

## LESSONS
- surviving predicate mutants | fixtures for every matched field | the earlier tests varied only titles and counts, never files, label, key or surface (test.mjs, pre-repair tests 7-9) | one negative fixture per matched field, each proven by its own mutant (M9-M14) | mutation table above
- reviewed-file fields silently ignored | unknown-field and duplicate rejection | checkFields validated required fields only (.mjs checkFields) | known-field allowlist plus identity uniqueness | N1, N2 above
- a `null` reviewed entry would throw in entryMatches instead of reporting | non-objects reported and filtered in loadReviewed | loadReviewed passed entries unfiltered | `not an object` fixture | N3, N4 above
