VERDICT: FIX — the old finding is mostly repaired (a passing mention in prose or a title no longer excludes a file), but the new banner rule still accepts a `SUPERSEDED (preflight G1.5` marker in the first 15 lines as a whole-file exclusion, which is the clause's own falsifier "a marker accepted more than 15 lines above the example".

Branch under review: feature/b80-cloud7-repair-release-receipts-20261218 @ 451eb871d931. BASE c3de3d9e88 is an ancestor (`git merge-base --is-ancestor` exit 0).
Range: 5 commits. d0bb65bc0..d282045cd were reviewed in docs/evidence/verdicts/release-receipts.md (origin/feature/b80-cloud3-verdict-release-receipts-20261217). The repair is 451eb871d (5 files, +45/-11).
Verifier: independent cloud worker, 2026-12-18. No product, test, gate or spec file was changed.

## Old findings vs. this branch
1. Old 1 (should-fix: any supersed/historical/retired/archiv mention in the first 15 lines excluded the file): PARTLY REPAIRED.
   - `docs/release/g1_5_stale_examples_check.py:17` now requires a blockquote line whose first word (optionally bold) is SUPERSEDED, HISTORICAL, RETIRED or ARCHIVED. INV-VERIFY-175 "Applies to" and "Falsified by" (spec ~19060-19078) state the same rule.
   - A new refusal fixture (g1-5-stale-examples.test.mjs, "passing mention") replays the old "Data archiving runbook" case and gets exit 1, count 1.
   - The tightened rule surfaced the old M6 file `docs/API_CONTRACTS.md`. Its three `supabase.from("students")` examples now sit under G1.5 markers (lines 211, 228).
   - At this head the banner rule excludes 24 of 620 editable docs (86 before). Six of the 24 contain pattern lines. I read each banner line: five are real file-level HISTORICAL/SUPERSEDED declarations, and the sixth is finding 1.
2. Old 2-5 (notes): unchanged and still true.
   - K14 needs commit 1033ef052. After `git fetch --unshallow`, K14 passes 3/3.
   - The receipt's stale 617/612 figures are left to the owner/CTO.
   - There is no backend or contract change.

## New findings
1. should-fix: `docs/release/g1_5_stale_examples_check.py:17,25-26`. A G1.5 marker is itself a blockquote starting with SUPERSEDED, so a marker in the first 15 lines excludes the whole file, and its 15-line reach becomes unlimited.
   - Probe P1 (disposable tree): a marker at line 3, a covered example at line 5 and an unmarked `supabase.from("fees")` at line 47. `python3 -I -B g1_5_stale_examples_check.py` printed `G1.5 unmarked stale examples: 0` and exited 0.
   - Probe P3: the same marker at line 42, with the example 21 lines below it, gives exit 1, count 1.
   - This was also true before the repair.
   - Live instance: `docs/frontend/FRONTEND_STATUS.md:5` is a G1.5 marker, and its pattern lines 55, 71 and 83 sit more than 15 lines below it. They pass only through this rule. The marker text ("historical snapshot") reads as file-wide, so nothing leaks today, but the checker cannot tell a file banner from a marker.
   - Fix: do not count a line containing `SUPERSEDED (preflight G1.5` as a banner, and add a refusal fixture for P1. Then give FRONTEND_STATUS.md a separate banner line, or markers near lines 55, 71 and 83.
2. note: any blockquote whose first word is one of the four still excludes the file. Probe P2: `> Archived records live in cold storage.` gives exit 0, count 0. That matches the clause text ("first word ... in any case"), but it is still a passing mention, which the clause's new falsifier forbids. Requiring a delimiter after the word (`**`, `:`, `(`, `—`) would remove the ambiguity.
3. note, merge order:
   - `origin/feature/b80-integration-wave1-20261218` carries this branch's earlier commits (de25878484, 30d5dff3b8) with the OLD regex and G1.5 floor 4.
   - `feature/b80-cloud7-repair-preflight-a-20261218` sets that floor to 16; this branch sets 5.
   - The integrator must take the new BANNER regex, the API_CONTRACTS markers and the new test, then reset the floor to the merged file's real count.
4. Clause ids: INV-VERIFY-174/175 also appear on 8 other branches:
   - preflight-a/-b, list-paging, sanitizer-sweep, profile-r2-section8, b6, repair-preflight-a and release-receipts. Each contains this branch's earlier tip d282045cd (`merge-base --is-ancestor` exit 0), so they inherit the ids.
   - integration-wave1 holds the same two clauses (same titles) via rebased copies.
   - No branch defines them differently. Neither first-school-integration nor BASE defines 174/175.

## Hygiene
- G1.5 floor 4→5 equals the 5 real tests, and the K14 floor of 3 equals its 3 tests. No floor or baseline was lowered.
- All 208 `node_test_floor` calls are each followed by `[ $? -ne 0 ] && fail=1` (python scan: missing []).
- The `+` lines of the range add no suppression (grep exit 1).
- No assertion was deleted. The exclusion fixture's "banner" became a real blockquote banner, with the same assertions.

## Commands (last lines)
- `node --test scripts/g1-5-stale-examples.test.mjs` → `# pass 5` / `# fail 0`
- `node --test scripts/k14-reconciliation-freshness.test.mjs` → `# pass 3` / `# fail 0` (after `git fetch --unshallow`)
- `python3 -B docs/release/g1_5_stale_examples_check.py` → `G1.5 unmarked stale examples: 0`, exit 0
- `python3 -B docs/product/release-profiles/k14-tools/reconcile.py --check` → `CHECK OK`, exit 0; `git status --short` empty
- `bash -n scripts/ci-local-gates.sh` → exit 0
- `node scripts/check-spec-traceability.mjs` → `PASS`, exit 0

## Own mutation proofs
Each mutation was restored with cp from a saved copy (`cmp` clean); the final rerun gave `# pass 5`.
- M1: BANNER restored to the old `(?i)supersed|historical|retired|archiv` → `# fail 1` (the passing-mention test)
- M2: blockquote `>` made optional → `# fail 1`
- M3: second API_CONTRACTS.md G1.5 marker removed → `# fail 1`; the checker printed `G1.5 unmarked stale examples: 2`
- P1/P2 (probes for findings 1-2, disposable tree under scratchpad): exit 0 with an unmarked example present

## Could not run here
- The full scripts/ci-local-gates.sh and the canonical Docker backend battery: there is no Docker daemon. Neither is needed for a docs/scripts-only diff.
- The 5 A2 signing tests of sign-owner-receipt.test.mjs: blocked by this container's git signing config, as the original verdict recorded. This repair does not touch that file.
