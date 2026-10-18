# Phase 3: Top 3 improvements with before/after numbers

**Source:** Phase 2 analysis (2026-10-10 Graph A round, 332 min/cycle median, 1,382 min wasted on failed runs, 1,287 min voided by rejections).
**Scope:** Graph runtime check worker, preflight hooks, renewal tracking.
**Constraint:** `scripts/loop-graph/**` is protected. Changes go through `scripts/masterpiece/` or owner-signed maintenance route.

---

## M1: Fail-fast on first failing module

**Goal:** Surface the first failure immediately instead of waiting for all 20+ modules to finish.

**Phase 2 evidence:**
- 742 min on test-level basis. First failing test landed at +55.8, 14.8, 120.5, 21.7, 19.6, 1.9 and 1.3 min in 8 FAILED runs.
- Row 23: 709/709 tests passed but viewer witness failed — 127.4 min wasted.
- 106 min per FAILED run saved (21 min per binding = 6% of 332).

**Design (from Phase 2):**
```
- Emit FIRST_FAILURE (module and test) from module logs.
- Zero spec change: this is observational only.
- Explicit cancel records INDETERMINATE with partial inventory retained.
- Never a PASS from partial work. No elapsed abort.
```

**Implementation:**
1. Add `first_failure` field to module reports (`module-XX.json`)
2. Add `first_failure` field to the top-level report
3. The coordinator checks `result.wasSuccessful()` and emits `GRAPH_FIRST_FAILURE` when the first failure is detected
4. Cancel remaining modules (via the existing `_ModuleCancellation` mechanism) when fail-fast is enabled

**Spec clause:** `NEW-CLAUSE: INV-VERIFY-XXX` (fail-fast emission, not enforcement)
**Risk:** low (surface-only, no spec change)
**Expected savings:** 21 min per FAILED run, 6% of 332

---

## M3: Cheap preflights before the 145-min pair

**Goal:** Run L0 (5 min) + L1 (16 min) checks before the expensive GRAPH-RUNTIME pair to catch fatal issues early.

**Phase 2 evidence:**
- L0 (TOOL-PARITY): r11 wasted 651.7 min. Declares 22 modules against 29 registered. `gate[41]` never ran. Row 12 (133.4 min) had 2 doc-coupling tests (0.23 min each). Total: 785 min in 10 days (~79 per binding).
- L1 (modular preflight): 54 of 574 min (9.4%) for modules with median ≤15.5 min. 5 of 8 FAILED runs had a failing module there.
- L0 saves 22 min/binding. L1 saves 17 min/binding. Total: 39 min/binding.

**Design (from Phase 2):**
```
L0 (seconds):
- Compare declared vs CHECKS registry (22 vs 29 modules)
- Verify no obvious mismatches before starting the pair

L1 (minutes):
- Run the fastest 54 min of 574 min (9.4% of suite)
- 8 workers, ~16 min wall at 4 workers
- Fail early if any L1 module fails

Order: L0 → L1 → GRAPH-PROJECTION → GRAPH-RUNTIME
All tiers run within the same registered attempt.
```

**Spec clause:** `NEW-CLAUSE: INV-VERIFY-XXX` (preflight as first tier, not replacement)
**Risk:** L0 low, L1 medium (check-worker order change is a graph-code change)
**Expected savings:** 39 min per binding (6% of 332)

---

## M2: Safe renewal reuse (carry-forward unchanged renewals)

**Goal:** Skip renewal when the test set and all inputs are identical to a previous accepted binding.

**Phase 2 evidence:**
- 93 of 100 consecutive renewals reran identical test sets.
- A renewal costs 177 min. Upper bound savings: 165 min per clean change (0.93 × 177).
- 24% of time waiting on review (951.8 min over 10 rounds).

**Design (from Phase 2):**
```
Carry a record only if ALL hold:
1. Per-criterion test-id set is identical
2. All those ids PASSED in the new Runtime attempt
3. Criteria, trace and exclusions are identical
4. Git blobs of cited test files + input/write closure are identical
5. Prior record is ACCEPTED

The carry is its own reviewed record type.
RISK: med-high. It is a weakening unless the carry record is itself reviewed.
KEEP: the full pair for every binding (default).
```

**Spec clause:** `NEW-CLAUSE: INV-VERIFY-XXX` (carry record type, new record category)
**Risk:** medium-high (weakening unless carry record is itself reviewed)
**Expected savings:** 165 min per clean change (49% of 332)

---

## U1: gate:local embedding the full pair (bonus)

**Phase 2 evidence:**
- `gate:local` runs GRAPH-PROJECTION + GRAPH-RUNTIME in a fresh temp dir = +145 min per run.
- Graph A's 45-min cap is too small (likely too small even after removing the embedded pair).
- Fix: let the contract validate an existing registered PASS at the current binding.

**Expected savings:** Eliminates one 145-min redundant pair per gate:local run.

---

## Phase 3 Implementation Order

1. **M1 first** (low risk, small change) — 1-2 hours
2. **M3 second** (medium risk, requires spec change) — 2-3 hours
3. **M2 third** (medium-high risk, requires own reviewed record type) — 3-4 hours
4. **U1 fourth** (dependent on M1/M3 working) — 2 hours

**Before:** 332 min/cycle median, 1,382 min wasted, 1,287 min voided
**After M1 only:** ~311 min/cycle (6% saved on failed runs), +21 min per failure
**After M1+M3:** ~272 min/cycle (18% saved), +39 min per binding
**After all:** ~147 min/cycle (56% saved), assuming M2 carry-forward works

---

## Lessons Store

Phase 2 identified these lessons to persist:
1. Retry with context: never resubmit unchanged prompt after limit_hit
2. Bandwidth estimate per node: know manifest sizes before dispatch
3. Fingerprint the INDETERMINATE: zero-streak fingerprint for exact-repeat detection
4. Per-shard TMPDIR: avoid temp-churn crashes (test_control_plane failure)
5. L0-only rejection: cheap static checks kill bad rounds before expensive runtime
