VERDICT: ACCEPT — both findings of the earlier verdict are repaired (a G1.5 marker is no longer a whole-file banner, and a plain blockquote that only starts with a banner word no longer excludes a file); what remains are notes about how strict the banner rule is, one count in the worker's report that is wrong, and the merge order.

Branch under review: feature/b80-cloud7-repair-release-receipts-repair-20261218 @ 7bb709c40.
BASE: c3de3d9e88. `origin/feature/first-school-integration-20261215` no longer exists on origin (`git ls-remote` shows no match), so I used the merge-base with `origin/feature/b80-integration-wave1-20261218` and `-wave2-`. Both give c3de3d9e88, which is also the BASE of the earlier verdicts.
Range: 6 commits (14 files, +525/-16). The new work is one commit, 7bb709c40, on top of the reviewed tip 451eb871d (6 files, +79/-12). I read every hunk.
Earlier verdict: docs/evidence/verdicts/release-receipts-repair.md on origin/feature/b80-cloud3-verdict-release-receipts-repair-20261217 (79a07db14).
Verifier: independent cloud worker, 2026-12-18. I changed no product, test, gate or spec file.

## Earlier findings
1. Old 1 (should-fix: a marker in the first 15 lines counted as a banner, so its reach had no limit): REPAIRED.
   - `docs/release/g1_5_stale_examples_check.py:29` tests each of the first 15 lines on its own and skips any line containing `SUPERSEDED (preflight G1.5`.
   - My P1 (marker at line 3, an unmarked `supabase.from("fees")` at line 26): exit 1, count 1. On 451eb871d the same input gave exit 0.
   - Live instance `docs/frontend/FRONTEND_STATUS.md`: it is no longer banner-excluded. Markers at lines 55, 73 and 87 cover its pattern lines 57, 75 and 89.
2. Old 2 (note: `> Archived records live in cold storage.` excluded a file): REPAIRED for plain prose. My P2 gives exit 1, count 1. Notes 1-2 below list the forms that still get through.
3. Old 3 (merge order) and old 4 (clause ids): still true. See note 4.

## Findings (none blocks the merge)
1. note: a passing mention still excludes a file when it opens bold or is followed by a delimiter. In disposable trees, each of these gave `G1.5 unmarked stale examples: 0`, exit 0, with an unmarked example 20 lines lower:
   - P3 `> **Archived** records live in cold storage.`
   - P10 `> **Retired** staff keep read access.`
   - P4 `> Archived-data lives in cold storage.` (a hyphen counts as a dash)
   - P9 `> Superseded (by v2 design) sections are greyed.`
   The clause text allows all four ("opens a bold span", "followed by `:`, `(` or a dash"), but each is still the "passing mention" its falsifier names. A stricter rule would need `**WORD` followed by a delimiter or `**` before any other word, and a dash with a space after it.
2. note: a marker variant still counts as a banner. P5 `> **SUPERSEDED** (preflight G1.5): x` and P6 `> superseded (preflight g1.5): x` do not contain the literal MARK, so the checker counts neither as a marker. Instead each excludes the whole file (exit 0). No file in `docs/` uses such a variant today: my scan of `(?i)superseded\W*\(preflight` lines without the literal MARK found none.
3. note: no test fixes the 15-line banner window. My M4 (`lines[:15]` → `lines[:60]`) left the suite at `# pass 7`. A refusal fixture with a banner at line 16 would pin it.
4. note, evidence accuracy: the report (`docs/evidence/cloud-reports/b80-cloud7-repair-release-receipts-repair-20261218.md:9`) says "24 -> 16" and lists 8 dropped files, including CTO_CERTIFICATION and FULL_PLATFORM_AUDIT_2026.
   - My scan with both regexes over the same tree gives 24 -> 18, with 6 dropped: CTO_AUDIT, evidence/salvage-pf-g2-1-catalogue-b-20261206, frontend/FRONTEND_STATUS, history/DOCKER_GUIDE, ops/RELEASE_PROCESS and ops/SELFHOST_RUNBOOK.
   - CTO_CERTIFICATION and FULL_PLATFORM_AUDIT_2026 are still excluded, because their banners open bold.
   - Five of the 18 excluded files contain pattern lines: DEVELOPER_HANDOVER, LOOP_FINDINGS, SPRINT_2_READINESS, history/LOOP_ENGINE and history/SYSTEM_EXPLORATION_AND_FIXES. Each has a real file-level HISTORICAL/SUPERSEDED banner, so nothing leaks.
5. note, merge order: this branch and feature/b80-cloud7-repair-preflight-a-repair-20261218 conflict.
   - `git merge-tree --write-tree` reports CONFLICT in PLATFORM_INVARIANTS_SPEC.md and also touches g1_5_stale_examples_check.py, ci-local-gates.sh and g1-5-stale-examples.test.mjs.
   - The G1.5 floor is 7 here and 16 on preflight-a-repair. Each equals its own file's real count.
   - The integrator must keep this checker and these 2 new fixtures, then set the floor to the merged file's real count.

## Hygiene
- G1.5 floor 5 -> 7 (`ci-local-gates.sh:1997`) equals the real count (`# pass 7`). No floor or baseline was lowered.
- All `node_test_floor` calls (continuation lines handled) are followed by their own `[ $? -ne 0 ] && fail=1`. The python scan reports 0 missing at both BASE and HEAD.
- No suppression appears in the `+` lines of c3de3d9e88..HEAD (grep exit 1).
- No assertion was deleted. The spec diff restates INV-VERIFY-175 "Applies to" and "Falsified by" only.
- No new clause id or gate number. There is no backend, DTO or controller change, so typecheck and OpenAPI do not apply.

## Commands (last lines)
- `node --test scripts/g1-5-stale-examples.test.mjs` → `# pass 7` / `# fail 0`, exit 0
- `python3 -I -B docs/release/g1_5_stale_examples_check.py` → `G1.5 unmarked stale examples: 0`, exit 0
- `bash -n scripts/ci-local-gates.sh` → exit 0
- `node scripts/check-spec-traceability.mjs` → `PASS`, exit 0 (node_modules linked from a `pnpm install --frozen-lockfile` worktree)
- Banner census, old vs. new regex, same tree → `24 18`

## Own mutation proofs
Each mutation was restored with cp from a saved copy. `cmp` was equal and `git status` showed only the node_modules link. The final rerun gave `# pass 7`.
- M1: dropped `and MARK not in line` → `# fail 1` (not ok 6, marker as banner)
- M2: delimiter class removed from BANNER (`WORD + ")"`) → `# fail 1` (not ok 7, plain blockquote)
- M3: deleted the FRONTEND_STATUS.md marker at line 73 → `# fail 1` (not ok 1, real tree). The checker printed `docs/frontend/FRONTEND_STATUS.md:74: ...` and `G1.5 unmarked stale examples: 1`.
- M4: banner window 15 → 60 → `# pass 7`. This mutation survives (note 3).

## Collisions
The range adds INV-VERIFY-174/175 only, already reported in the earlier verdict: they are inherited from d282045cd and defined the same way everywhere. This repair adds no id and no gate number.

## Could not run here
- The full scripts/ci-local-gates.sh and the Docker backend battery: no Docker daemon. Neither is needed for a docs/scripts-only diff.
- K14 freshness: this repair does not touch it.
