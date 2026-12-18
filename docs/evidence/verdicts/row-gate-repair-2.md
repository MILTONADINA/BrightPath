VERDICT: ACCEPT — b42ceabde repairs the prior FIX: all 7 surviving predicate/validation mutants (M8–M14) now fail the fixture suite, and the new reviewed-file checks (unknown field, duplicate identity, non-object) each fail under mutation too.

Reviewed: origin/feature/b80-cloud7-repair-row-gate-repair-20261218 @ b42ceabde; BASE c3de3d9e8 (merge-base with origin/dev). Prior verdict: row-gate-repair.md (FIX, @5671a50eb).
Range since the prior verdict (`git diff --stat 5671a50eb b42ceabde`): 5 files — the .mjs (+28/-1), the .test.mjs (+110, 0 lines deleted), ci-local-gates.sh (floor 12→15), INV-VERIFY-201 text (Falsified by / Enforced by widened), the cloud7 report. No product, backend or app file changed.

## Prior findings
1. should-fix (6 surviving match predicates + count validation): REPAIRED. New tests in .test.mjs: "a reviewed pair is held by both files, its row label and its row key", "an UNRESOLVED hold is held by its surface and its file", "the reviewed file is validated: count, known fields, one entry per identity, objects only". Mutation table below.
2. note (count validation untested): REPAIRED (M8 now fails).
3. note (235 UNRESOLVED holds have no shrink-only ratchet): NOT addressed; still a note — growth remains visible only as a JSON diff.
4. note (UNRESOLVED hold pins source text, not runtime value): inherent, unchanged.
5. note (unknown fields accepted, duplicates not rejected): REPAIRED — checkFields (.mjs:633-654) now rejects non-objects, unknown fields (allow-list = required fields + `count`/`lines` for pairs, `count` for unresolved) and duplicate identities (all identity fields except `reason`).

## New findings
1. scripts/check-row-credit-contradictions.mjs:672 — note. `objects()` keeps arrays (typeof 'object'); harmless because an array entry already pushed an error, and any error fails the run.
2. Duplicate-identity rule forbids two entries with the same pair but different reasons; that is the intended "raise its count" rule, not a defect.

## Commands (exit read directly; output to a file, then tailed)
- `node --test scripts/check-row-credit-contradictions.test.mjs`: rc=0, `# tests 15 # pass 15 # fail 0` = node_test_floor 15 at ci-local-gates.sh:2021.
- `node scripts/check-row-credit-contradictions.mjs`: rc=0, `row-credit contradictions: 10925 files, 188 contradictions (188 reviewed, 0 unreviewed), 0 stale reviewed entries, 235 unresolved titles (235 reviewed, 0 unreviewed, 0 stale)` (the live reviewed JSON passes the new validation).
- `bash -n scripts/ci-local-gates.sh`: rc=0; the changed floor line 2021 is followed by `[ $? -ne 0 ] && fail=1`.
- `CI=true pnpm install --frozen-lockfile --prefer-offline`: rc=0 `Done in 57.9s`; then `node scripts/check-spec-traceability.mjs`: rc=0 `PASS`.
- Added-line hygiene over BASE..head (eslint-disable, ts-ignore, .skip(, .only(, `|| true`, continue-on-error): 0 hits. No floor/baseline lowered (only 12→15).

## Mutation proofs (mine; .mjs saved with cp, each mutant applied by exact single-occurrence replace, restored with cp, `cmp` equal; post-run `# pass 15 # fail 0`, `git status --short` 0 lines)
- M8 count validation → `if (false)`: rc=1 `# pass 14 # fail 1` (was a survivor)
- M9 unresolved `x.surface ===` → `true`: rc=1 `# pass 14 # fail 1` (was a survivor)
- M10 unresolved `x.file ===` → `true`: rc=1 `# pass 14 # fail 1` (was a survivor)
- M11 `e.crediting_file ===` → `true`: rc=1 `# pass 14 # fail 1` (was a survivor)
- M12 `e.not_proven_file ===` → `true`: rc=1 `# pass 14 # fail 1` (was a survivor)
- M13 `e.row_label ===` → `true`: rc=1 `# pass 14 # fail 1` (was a survivor)
- M14 `c.keys.includes(e.row_key)` → `true`: rc=1 `# pass 14 # fail 1` (was a survivor)
- M16 unknown-field check disabled: rc=1 `# pass 14 # fail 1`
- M17 duplicate-identity check disabled: rc=1 `# pass 14 # fail 1`
- M18 non-object check disabled: rc=1 `# pass 14 # fail 1`
- M19 identity narrowed to `surface` only: rc=1 `# pass 14 # fail 1`
- M20 unresolved `x.source ===` → `true`: rc=1 `# pass 14 # fail 1` (regression check)
- M21 `e.crediting_title ===` → `true`: rc=1 `# pass 14 # fail 1` (regression check)

## Clause-id / gate collisions
INV-VERIFY-201 is unchanged in id; the prior verdict found it defined only in this lineage (cloud2 original, cloud3 verdict, cloud7 repair). No new clause id or gate number is added in 5671a50eb..b42ceabde; I did not re-fetch all b80 refs this run.

## Not run here
- Flutter (not installed); full ci-local-gates.sh; Docker canonical backend verification (no backend source changed). Nothing reaching hosted Supabase/Vercel; no .env read.
