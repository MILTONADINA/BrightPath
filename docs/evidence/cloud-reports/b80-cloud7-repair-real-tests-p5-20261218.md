REPAIR real-tests-p5: 1 blocker fixed, 0 should-fix fixed, 5 notes left (pre-existing or no reachable defect, listed below); decisions needed: merge order of the G6.4 batch (p1/p2/p3/p5 merged measure 1198, so the gate [11] floor and baseline must be re-derived again, once, on whichever merge lands them together)

DELIVER: feature/b80-cloud7-repair-real-tests-p5-20261218 (BASE feature/b80-cloud6-real-tests-p5-20261218 @ e048bac94)
Head SHA: the commit that adds this file (see `git log -1` on the branch).

## What changed (blocker 1: gate [11] red)
- Cause: scripts/assertion-free-spec-ratchet.sh MIN_BLOCKS (blindness floor) was not re-derived after the branch's legitimate repair took the count 2384 -> 2191, and the baseline was not tightened.
- Fix, by the procedure the script's own comment prescribes ("follow it down only with proof ... never above the live count"):
  - proof that the drop is repair, not blindness: per-file count with the detector's own `count_source` over the 66 changed spec files, BASE 3cb2ce2e9d vs HEAD:
    `changed files 66; blocks in them 197 -> 4 (delta -193); files with an increase: 0`; selftest still PASS (3 positive, 2 negative shapes).
  - MIN_BLOCKS 2300 -> 2150 (41 under the live 2191; the old gap was 84), provenance comment added.
  - backend/.assertion-free-spec-baseline 2384 -> 2191 via `sh scripts/assertion-free-spec-ratchet.sh --update` (shrink-only CLI): `baseline tightened -> 2191`.
- No product code, test, other floor or other baseline changed.

## Commands (last lines)
- before: `sh scripts/assertion-free-spec-ratchet.sh` -> exit 1, `FAIL: detector found only 2191 assertion-free blocks (floor 2300); the pattern may be blind`
- after, gate [11] as ci-local-gates.sh:634-636 runs it: `--selftest` -> exit 0, `PASS: assertion-free baseline parser (3 mutation shapes)`; gate -> exit 0, `PASS` (`assertion-free spec blocks: 2191 (baseline 2191)`)
- `npx jest --maxWorkers=3 <66 changed specs>` -> exit 0, `Tests: 1393 passed, 1393 total` (66 suites)
- gate [34b] invocation -> exit 0, `PASS (improved — tighten with: ...)` (22 vs baseline 26; left untouched, out of scope)
- `node scripts/check-ratchet-maintenance-policy.mjs` -> exit 0, `PASS: 31 maintenance/proposal paths are registered and shrink-only`
- `node scripts/check-spec-traceability.mjs` -> exit 0, `PASS`; `bash -n scripts/ci-local-gates.sh` -> exit 0

## Mutation proofs (saved copy -> break -> run -> cp back -> cmp equal -> run)
- M1 planted `try { await Promise.resolve(); } catch (_) {}` in search.service.spec.ts -> exit 1, `FAIL: assertion-free spec blocks INCREASED (2191 -> 2192).`
  (with the old baseline 2384 this +1 would have passed: the tightening is what catches it); restored -> `PASS`
- M2 MIN_BLOCKS set to 2192 (above live) -> exit 1, `FAIL: detector found only 2191 assertion-free blocks (floor 2192); the pattern may be blind`; restored -> `PASS`

## Notes left (verdict 2-6)
- 2: vacuous 'should have upload and list methods defined' (files.controller.spec.ts:53) and 'should be instantiable' (entitlements.module.spec.ts): pre-existing; [34b] still counts them.
- 3: assessments.controller.spec 'falsy tenant/sub' cannot tell sub from tenant_id; the sibling at spec:140 kills that mutant.
- 4: four `as Partial<X> as X` casts model an absent user; not on the RULES list, commented.
- 5: search.service.spec restores NODE_ENV by assignment; beforeEach sets NODE_ENV='test' (:43), so `previous` is never undefined there: no reachable defect, no mutation proof possible, so unchanged.
- 6: grades fixtures: legitimate per the verdict.

## Could not run here
- Canonical Docker backend battery (no Docker daemon); the full ci-local-gates.sh; full backend coverage run (the verdict ran it on this branch: 99.03/87.96/99.5/99.39).

## LESSONS
- anomaly: a test-repair branch turned gate [11] red by improving the metric it guards (blindness floor is absolute)
  | instance fix: floor re-derived with per-file proof, baseline tightened (above)
  | tool cause: scripts/assertion-free-spec-ratchet.sh:84-92 pins an absolute MIN_BLOCKS, and the real-tests task brief did not require running gate [11] before push
  | class check: not added (a new gate step needs a CTO-reserved clause id); proposed: real-tests briefs run gate [11] and [34b] before push, and re-derive with the per-file delta above
  | proof: gate [11] exit 1 before, exit 0 after; M1/M2 above
- anomaly: my first report write failed (docs/evidence/cloud-reports absent on this base) | instance fix: mkdir -p | tool cause: RULES.md asks for the report path without saying the directory may not exist | class check: always `mkdir -p` before writing | proof: this file exists
