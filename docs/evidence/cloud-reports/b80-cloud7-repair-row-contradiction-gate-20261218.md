REPAIR row-contradiction-gate: 1 blockers fixed, 1 should-fix fixed, 0 left; decisions needed: Q1 the 235 baseline UNRESOLVED titles, Q2 confirm clause id INV-VERIFY-201, Q3 the 188 held title pairs (CTO dispositions)

DELIVER: feature/b80-cloud7-repair-row-contradiction-gate-20261218 (BASE 4e922f86eb). Head SHA: the commit that adds this file.

## Decisions needed
- Q1: UNRESOLVED titles now fail unless held. The 235 existing ones (backend 121, flutter 75, portal 39) are held one entry per title, by surface + file + source expression + count, marked `BASELINE DEBT`. Stale holds fail, so the list can only shrink. Should they be retitled to static strings, or accepted as debt?
- Q2: no brief reserves INV-VERIFY-201. The verdict found no collision across 67 refs. Please confirm the id.
- Q3: the 188 reviewed pairs (35 former file-pair entries, now one entry per title pair, reasons copied unchanged) are still held for CTO disposition. One of them is a stale NOT_PROVEN (feature 09 FR-016).

## What changed
- F1 blocker: `scripts/check-row-credit-contradictions.mjs`. Contradictions now carry both titles. A reviewed entry matches on crediting_file + crediting_title + not_proven_file + not_proven_title + row_label + row_key, and covers exactly `count` live contradictions. Any other title in a held file pair is unreviewed. So is one more test with the same title pair, or a replaced title (the old entry then goes stale).
- F2 should-fix: titles now carry `source` (the rendered title expression). The reviewed JSON has an `unresolved` array. An unheld UNRESOLVED title prints `UNRESOLVED UNREVIEWED ...` and exits 1. A hold with fewer live titles than its count prints `STALE reviewed unresolved title` and exits 1.
- `scripts/row-credit-contradictions.reviewed.json`: migrated mechanically from the 35 file-pair entries: 188 title-pair entries (each count 1) and 235 unresolved holds. Migration check: 188 contradictions, 0 unmatched, 0 multi.
- Tests: 3 new fixtures (new/swapped title in a held pair; count exactness; UNRESOLVED fail/hold/stale/reasonless). Gate [44] floor raised 9 -> 12, which equals the real count; its status line is unchanged. The echo text is updated.
- INV-VERIFY-201 Normative/Falsified-by now describe per-title entries and failing UNRESOLVED titles.

## Commands (last line)
- `node --test scripts/check-row-credit-contradictions.test.mjs` -> `# pass 12` / `# fail 0` (exit 0)
- `node scripts/check-row-credit-contradictions.mjs` -> `row-credit contradictions: 10925 files, 188 contradictions (188 reviewed, 0 unreviewed), 0 stale reviewed entries, 235 unresolved titles (235 reviewed, 0 unreviewed, 0 stale)` (exit 0)
- `node scripts/check-spec-traceability.mjs` -> `PASS` (exit 0)
- `node scripts/check-behavioural-proofs.mjs --selftest` -> `PASS: behavioural-proof selftest — 32 shapes classified correctly`; without flag -> `PASS` (exit 0)
- `bash -n scripts/ci-local-gates.sh` -> exit 0; `npx prettier --check` on both .mjs -> clean after --write

## Reproduced verdict probes (restored with cp; the tree is clean afterwards)
- P1, the verdict's probe describe appended to backend/src/hod/grade-review-target.FR-014.spec.ts -> exit 1, `202 contradictions (188 reviewed, 14 unreviewed)` (it was 202 reviewed, exit 0)
- P2, `describe(t('BP-ACCOUNT-STATUS-001 FR-016 credited'))` in identity-feature-21-account-rows.spec.ts -> exit 1, `236 unresolved titles (235 reviewed, 1 unreviewed, 0 stale)`

## Mutation proofs (checker restored with cp, `cmp` equal, `# pass 12`)
- M1a drop the crediting_title match -> `not ok 7` (1 fail); M1b drop the not_proven_title match -> `not ok 7` (1 fail)
- M2 ignore count in applyReviewed -> `not ok 8` (1 fail)
- M3 drop unreviewed UNRESOLVED from the exit status -> `not ok 9` (1 fail)

## Not run in cloud
Flutter/dart (not on PATH; no Dart file changed here). Full ci-local-gates and Docker verification. Pre-existing and unchanged: `check-cross-surface-source-proofs.mjs` fails at BASE (2 flutter debt lines).

## LESSONS
- the reviewed-exception key was wider than the thing reviewed (file pair vs title) | entries keyed by exact title pair + count | check-row-credit-contradictions.mjs:610 entryMatches (BASE) | fixtures for a new, swapped or duplicated title in a held pair | M1a/M1b/M2
- a count that is only reported can grow without limit (UNRESOLVED) | unheld UNRESOLVED fails; holds are exact and go stale | main() exit status ignored `unresolved` (BASE :702) | fixture test 9 | M3
- first migration run wrote `source: undefined` holds (scanTree dropped the field) | scanTree now passes `source` | scanTree unresolved.push omitted it | fixture asserts the rendered source in output | test 9 regex on `t ( `
- the report directory was missing on this branch's base, so the first commit attempt failed | mkdir -p before writing | RULES report rule postdates the base | none needed (git add fails loudly) | n/a
