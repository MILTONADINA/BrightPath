# Preflight section B, part 4: engineering half of G8.3, G6.2, G8.2, G8.1

Date: 2026-11-28. Clone: `w-preflight-b4-convergence-machinery-1128`, branch
`feature/batch34-preflight-a-gap2-gate56-20261128`, base HEAD `ef4c19816d`
(merge base with `origin/dev` = `168780f766`). Lanes: `scripts/**`, `docs/**`.
The evidence table (`docs/release/V1_PREFLIGHT_EVIDENCE.md`) and the gap list
(`docs/release/V1_PREFLIGHT_GAPS.md`) were not edited; the replacement text
proposed for them is below. Status words follow the evidence table header:
MET only when the whole row is proven by re-runnable evidence.

Host note: the shared host ran at load average ~100 during this job
(`uptime` → `load averages: 107.83 93.27 73.05`), so wall-clock times below
are not representative.

## G8.3 — changed facts/source/control/evidence invalidate the anchor and restart the earliest phase

### Before (re-measured on this tree)

- The gap said there was no executable invalidation/restart proof. The
  machinery exists: `graph_authorities.convergence` (`scripts/masterpiece/graph_authorities.py:40–48`)
  refuses an active anchor whose `audit_input_fingerprint` differs from the
  current clean snapshot (`"canonical anchor is historical; current audit inputs differ"`),
  `assert_current` (:105–116) refuses evidence observed before a change, and
  `graph_lifecycle.pending` (`scripts/masterpiece/graph_lifecycle.py:1459–1473`) routes the
  ZERO node to `BOOTSTRAP_LEDGER, ANCHOR_INVALIDATION, LEDGER_RENEWAL, ZERO`.
  The only existing test of `assert_current`
  (`test_graph_authorities.py:184`) mocks the snapshot, and no test drove a
  real changed input through convergence into the scheduler.
- Gate [66] is red on this tree, before any change of mine:
  `python3 -B scripts/masterpiece/ledger_integrity.py --state scripts/masterpiece/state.json --root .`
  → `FAIL: ledger[111] regression_test backend/src/grades/grade-upsert-one.helper.spec.ts changed since CLOSE`
  (and 7 more, entries 111, 117, 126, 128, 135, 149, 150, 151), exit 1; the
  floor block → `Ran 74 tests in 0.803s` / `FAILED (failures=1)`
  (`test_real_state_ledger_passes_integrity`). Cause and repair: see G8.2.

### Built

- `scripts/masterpiece/test_anchor_invalidation.py` (6 tests). A real git
  fixture; source identity from the real `control_plane.require_clean_snapshot`
  and `audit_input_fingerprint`; only the state/anchor documents are supplied.
  It changes exactly one bound input class (source
  `backend/src/...service.ts`, control `scripts/check-*.mjs`, evidence
  `docs/evidence/gate66/*.json`, clause `docs/architecture/specs/*.md`) and proves:
  the anchor is refused as historical; evidence observed before the change is
  refused (`inputs changed`); an uncommitted change is refused (`not clean`);
  and on the real engineering graph the scheduler restarts at `ZERO` with
  `BOOTSTRAP_LEDGER, ANCHOR_INVALIDATION` instead of advancing to `REPEAT-1`.
  Negative control: a change to the mutable output `scripts/masterpiece/state.json`
  does not invalidate the anchor.
- Gate [66] (`scripts/ci-local-gates.sh`) now runs it; floor raised 67 → 80
  (74 existing + 6 new).

### Commands and result lines

- New test: `python3 -m unittest -v scripts/masterpiece/test_anchor_invalidation.py`
  → `Ran 6 tests in 161.772s` / `OK`.
- Mutation (the fingerprint `raise` in `graph_authorities.convergence`
  replaced by `pass`): → `FAILED (failures=8)`, with
  `AssertionError: GraphError not raised` (4 input classes) and
  `AssertionError: 'REPEAT-1' != 'ZERO'` (4 input classes). Restored with
  `git show HEAD:scripts/masterpiece/graph_authorities.py > …`.
- Restored, gate [66] floor block with the new file:
  → `Ran 80 tests in 306.392s` / `FAILED (failures=1)`; the one failure is the
  pre-existing `test_real_state_ledger_passes_integrity` (G8.2).
- `node scripts/check-spec-traceability.mjs` → `PASS`;
  `node scripts/check-gate-mutation-proofs.mjs` → `PASS: INV-VERIFY-001 — 98 gates, 133 checker invocations, 53 mutation proofs run before the checkers they certify, no masked status`.

### Proposed evidence cell (G8.3 / 192) — PARTIAL

> 2026-11-28 section B4 (notes `docs/evidence/preflight-b4-convergence-machinery-20261128.md`):
> new `scripts/masterpiece/test_anchor_invalidation.py`, run by gate [66]
> (floor 80), changes one bound source, control, evidence or clause file in a
> real git fixture and proves the active anchor is refused as historical,
> pre-change evidence is refused, and the real engineering graph restarts at
> ZERO (`BOOTSTRAP_LEDGER, ANCHOR_INVALIDATION`) instead of REPEAT-1; a
> state.json-only change does not invalidate (`Ran 6 tests` / `OK`; with the
> fingerprint check removed `FAILED (failures=8)`). Not proven: per-module
> invalidation from the TypeScript import graph (INV-VERIFY-077 stays PROCESS:
> the fingerprint covers the whole tracked tree, so any change invalidates
> every module, which is safe but not module-granular); a live re-anchor on
> the real `state.json` (no active anchor is current on this tree), which the
> canonical lifecycle run closes (ENG, after G8.2).

Gap list line for G8.3, new wording:

> - G8.3 (PARTIAL) — invalidation/restart is now executable (gate [66],
>   `test_anchor_invalidation.py`). Closer: ENG. Next: module-granular
>   invalidation from the TypeScript import graph (INV-VERIFY-077), then bind
>   a new anchor through the canonical lifecycle.
