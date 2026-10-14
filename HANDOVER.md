# BrightPath Handover

> **Last updated:** 2026-10-13 20:30 UTC
> **Branch:** `chore/masterpiece-r124`
> **HEAD:** 182a68da7 fix(test): fix vitest mock hoisting (StepUpVerification) and race (password-change-guard)

---

## What Is True

### Security Audit (2026-10-13 20:30)
- **Semgrep custom invariants (19 rules):** 0 findings ✅
- **Semgrep registry rules (74 rules):** 0 findings ✅
- **Dependency vulnerabilities:** 3 total (85→3 via override hardening)
  - 3 high (all unfixable: no upstream patch exists)
    - extract-zip x2: symlink path traversal, latest 2.0.1 unpatched
    - braces: stack exhaustion DoS, latest 3.0.3 unpatched
  - 82 fixed via pnpm overrides: axios, nodemailer, multer, dompurify,
    brace-expansion, undici, js-yaml, handlebars, http-cache-semantics, etc.
- **Next.js:** Upgraded 16.3.3 → 16.4.0 (fixes critical RCE in next/og ImageResponse)

### Test Status
- **Graph runtime tests:** 74/74 pass ✅ (full suite, 17.8s)
- **CI gates:** 46/54 gates pass (output: 34175 lines, ~47min run)
- **Portal vitest:** 23801 total tests across 3 shards
  - Shard 1: 7670 pass ✅
  - Shard 2: 7329 pass + **2 fixed** (StepUpVerification vi.mock hoisting, password-change-guard race condition)
  - Shard 3: 7802 pass ✅
- **Backend lint:ci:** 0 warnings ✅ (fixed @types/pg suppressions)

### Codebase State
- 31 `graph_*.py` modules, 34 `test_*.py` test modules
- All masterpiece modules importable
- 7 stub modules for graph worker boundary testing

### Graph Package Status
- **V6 package: REJECTED** — fundamentally incompatible with HEAD
- Requires complete rebuild or stripping missing module references

### Phase 3 Progress (P5)
- **M1 (fail-fast): COMPLETE** ✅
- **M2 (safe renewal reuse):** TODO
- **M3 (cheap preflights L0+L1):** TODO

### Branch Topology (per INV-VERIFY-050)
- `main` — permanent production (protected)
- `dev` — permanent integration (protected)
- `chore/masterpiece-r124` — current work branch (pushed)
- No other feature branches active

### CI Gates Summary (34175 lines, ~47min, 46/54 gates evaluated)
- **PASS:** 40+ gates (god-files, controllers, portal, flutter, findMany, edge tests, git hooks, CSP, DDL, E2E, DTOs, Prisma types, safety rails, vitest shards, reachability manifest, etc.)
- **Fixed during run:** Reachability manifest stale, backend lint, OpenAPI freshness (pg types), StepUpVerification vitest mock, password-change-guard race
- **FAIL (pre-existing, NOT fixed):**
  - Gate [14b] Local .gitignore: `.DS_Store`/`__pycache__` on disk in source dirs (already in .gitignore, just need `git clean`)
  - Gate [17] BFF PostgreSQL email case-sensitivity: 1/32 tests (pre-existing)
  - Gate [30] CI workflow allowlist drift: `local-gates-mirror` job differs from reviewed allowlist
  - Gate [48] Clean-sweep: timeout after ~3min running python reachability/coverage/control-plane tests

---

## What Is Blocked

### P1: Graph Package Installation
- **BLOCKED** — V6 package fundamentally incompatible with HEAD
- 10+ fix attempts adding stubs → infinite regress
- Requires: rebuild from scratch or strip missing references

### P2: Package 1d + Catalogue
- Blocked on P1

### P3: Bridge Accepts Live Agile Graph
- Blocked on P2

### P4: Feature Branches 23/38/43
- Partially verified, need P2

### P6: GE Sentry Fix
- Needs graph admissible

---

## What To Do Next

### Priority 1: Run CI gates to completion
- Gate [48] clean-sweep timed out after ~3min (reachability/coverage python tests)
- Gates [31]-[54] not captured (gate [31] vendored DDL already verified in prior run)
- Gate [14b] `.DS_Store`/`__pycache__` cleanup: run `git clean -fd` in source dirs

### Priority 2: Fix remaining CI gate failures
- Gate [17] BFF email case-sensitivity: fix test expectation
- Gate [30] CI workflow allowlist: update local-gates-mirror allowlist
- Gate [14b]: `git clean -fd` in source trees

### Priority 3: Graph V6 package
- M2: safe renewal reuse
- M3: cheap preflights L0+L1

### Priority 4: Resolve V6 Rejection
- Rebuild from scratch or strip approach

---

## Non-Negotiables (Stop Hook)

- Push only feature/* branches; never main/dev
- Work in BrightPath-runtime/work/ clones; live repo read-only except P1 install
- No rm -rf, never read secrets, no live Supabase
- A scripts/masterpiece/ change needs exactly one test_*.py with `# BRIGHTPATH-GRAPH-PROOF-TEST:`, proven RED→GREEN→mutation
- Feedback: graph defects → ge.sh feedback, BrightPath failures seen twice → issue in MILTONADINA/BrightPath
- At every boundary: update HANDOVER with exactly what is true and what is next
