REPAIR release-receipts-repair: 0 blockers fixed, 1 should-fix fixed, 0 left; decisions needed: none (note 2 also fixed; note 3 merge order is for the integrator)

DELIVER: feature/b80-cloud7-repair-release-receipts-repair-20261218 (head SHA: see `git log -1` of this branch; the report is in the same commit as the fix).
BASE: feature/b80-cloud7-repair-release-receipts-20261218 @ 451eb871d931 (the reviewed tip). Verdict: feature/b80-cloud3-verdict-release-receipts-repair-20261217 @ 79a07db14.

## What changed
- Finding 1 (should-fix, marker taken as a whole-file banner): `docs/release/g1_5_stale_examples_check.py` now tests each of the first 15 lines on its own and never counts a line containing `SUPERSEDED (preflight G1.5` as a banner, so a marker's reach stays 15 lines. Reproduced first: the new fixture (marker line 3, covered example line 5, unmarked `supabase.from('fees')` line 47) failed on BASE (`not ok 6`).
- Note 2 (blockquote that merely starts with a banner word): fixed. The banner word must open a bold span (`> **HISTORICAL — ...`) or be followed by `:`, `(` or a dash. `> Archived records live in cold storage.` no longer excludes a file (fixture failed on BASE: `not ok 7`).
- Live instance: `docs/frontend/FRONTEND_STATUS.md` lost its accidental whole-file exclusion; three G1.5 markers now sit above lines 57, 75 and 89 (its three stale examples).
- Class sweep: banner-excluded editable docs 24 -> 16. The 8 dropped (CTO_CERTIFICATION, FULL_PLATFORM_AUDIT_2026, CTO_AUDIT, ops/RELEASE_PROCESS, ops/SELFHOST_RUNBOOK, history/DOCKER_GUIDE, evidence/salvage-pf-g2-1-catalogue-b-20261206, frontend/FRONTEND_STATUS): only FRONTEND_STATUS had pattern lines; the real tree reports 0. A first, stricter delimiter-only draft surfaced LOOP_FINDINGS, SPRINT_2_READINESS and history/SYSTEM_EXPLORATION_AND_FIXES (real `> **HISTORICAL EVIDENCE ...` banners), so bold-opened banners are accepted.
- INV-VERIFY-175 "Applies to" and "Falsified by" restate the rule (marker never a banner; delimiter or bold). No new clause or gate number.
- G1.5 floor `scripts/ci-local-gates.sh:1997` 5 -> 7 (= real test count), followed by its own `[ $? -ne 0 ] && fail=1`.

## Commands (last lines)
- `node --test scripts/g1-5-stale-examples.test.mjs` -> `# pass 7` / `# fail 0` (exit 0)
- `python3 -B docs/release/g1_5_stale_examples_check.py` -> `G1.5 unmarked stale examples: 0` (exit 0)
- `python3 -B docs/product/release-profiles/k14-tools/reconcile.py --check` -> `CHECK OK` (exit 0, after `git fetch --unshallow`; before it: `CHECK DRIFT`, exit 1, because 1033ef052 was absent)
- `node --test scripts/k14-reconciliation-freshness.test.mjs` -> `# pass 3` / `# fail 0`
- `bash -n scripts/ci-local-gates.sh` -> exit 0; floor scan: 209 `node_test_floor` calls, none without its status line (chained `&&` calls excepted, as before)
- `node scripts/check-spec-traceability.mjs` -> `PASS` (exit 0)
- suppression grep over added lines -> exit 1 (none)

## Mutation proofs (each restored with cp, cmp equal, final rerun `# pass 7`)
- M1 drop `and MARK not in line` -> `# fail 1` (not ok 6, marker-as-banner)
- M2 BANNER back to "first word, optionally bold" (no delimiter) -> `# fail 1` (not ok 7, plain blockquote)
- M3 delete the FRONTEND_STATUS.md marker above line 57 -> `# fail 1` (not ok 1, real tree)

## Not run in the cloud environment
- Full `scripts/ci-local-gates.sh` and the Docker backend battery (no Docker). Docs/scripts-only diff.

## Decisions needed from the CTO
- None. Merge order (verdict note 3): integration-wave1 carries the OLD banner regex and G1.5 floor 4; preflight-a sets 16; this branch sets 7. The integrator takes this checker, the new fixtures and the FRONTEND_STATUS markers, then sets the floor to the merged file's real count.

## LESSONS
- K14 check reports `CHECK DRIFT` on a shallow clone | fetched full history (`git fetch --unshallow`) | `docs/product/release-profiles/k14-tools/reconcile.py:106` reads 1033ef052 with `git show` and reports a missing object as drift | not added: the K14 freshness test already names the history need (d282045cd); a cloud brief should say "unshallow first" | n/a
- A marker line doubled as a file banner | per-line banner test excluding MARK | `g1_5_stale_examples_check.py:25` joined lines and searched them | fixtures 6 and 7 in `scripts/g1-5-stale-examples.test.mjs` | M1, M2 above
