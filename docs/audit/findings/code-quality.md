# Phase 1 findings — code quality (in progress)

> Schema per finding: id, severity, file:line, evidence (command + output),
> root cause, proposed fix, regression guard. Statuses move only via /verify.

MEASURED 2026-06-10 @ feat/native-launch-readiness (pre-merge).

## CQ-1 — pnpm security overrides silently inactive — HIGH (config)
- **Evidence:** `pnpm audit --prod` emits `[WARN] The "pnpm" field in
  package.json is no longer read by pnpm. The following keys were ignored:
  "pnpm.overrides"` while `@isaacs/brace-expansion` (pinned `>=5.0.1` in those
  overrides) is simultaneously flagged vulnerable → pins not applied.
- **Root cause:** pnpm moved overrides out of `package.json#pnpm`; the repo
  still declares 13 security pins there (axios, dompurify, path-to-regexp, …).
- **Proposed fix:** move the overrides to the supported location for the
  workspace's pnpm version (`pnpm-workspace.yaml` `overrides:`), re-run
  `pnpm install`, confirm the WARN disappears and `pnpm audit` deltas.
- **Regression guard:** VERIFICATION.md S2 expectation updated to require a
  WARN-free `pnpm audit`.
- Status: **CORRECTED + CLOSED 2026-06-10.** The original "pins inactive" proof
  was WRONG: the advisory hits `brace-expansion@5.0.5` while the pin named the
  different `@isaacs/brace-expansion` fork, and pnpm-workspace.yaml already
  carried an active synced copy of the overrides. Real root cause: 5 pins
  stale/missing. Fix: pins added/refreshed in pnpm-workspace.yaml +
  package.json (sync) + backend npm overrides; backend lock regenerated on
  Linux (node:24). Evidence: `pnpm audit --prod` -> "No known vulnerabilities
  found"; backend `npm audit --omit=dev` -> "found 0 vulnerabilities";
  `npm ci --dry-run` -> OK. The stale package.json#pnpm WARN remains cosmetic
  (kept in sync per the workspace file's own transition note).

## CQ-2 — dependency CVEs: 6 moderate (workspace) + 12 moderate (backend), 0 high/critical — MODERATE
- **Evidence:** `pnpm audit --prod` → "6 vulnerabilities found, Severity: 6
  moderate" (@hono/node-server, postcss, uuid, qs, brace-expansion);
  `cd backend && npm audit --omit=dev` → "12 moderate" (transitive
  @hono/node-server, uuid via @google-cloud/storage).
- Status: **CLOSED 2026-06-10 with CQ-1** — workspace 6->0, backend 12->0; commands above.

## CQ-3 — ARCH-1 recount: 36 direct fetch/axios call sites (register says 32) — INFO→TRIAGE
- **Evidence:** calibrated grep (excl. tests, apiFetch/createFetch wrappers,
  and `axios.isAxiosError` type guards) → 36 across 19 files.
- **Classification (initial, to be confirmed per line in Phase 1):**
  LEGITIMATE-BY-CATEGORY: service-worker cache-strategy (fetch IS the SW API);
  OTPProvider (Supabase auth endpoints — auth is allowed to talk to Supabase);
  zoom/teams/google integrations + email providers (third-party APIs, cannot
  route through our backend client); web-vitals beacons; backend-api-client
  (it IS the client); integrations/supabase/client.ts (generated, off-limits);
  health probes (deliberately client-independent). SUSPECT: any remaining hit
  targeting our own /api/v1 — none identified yet; per-line confirmation owed.
- **Proposed fix:** per-line `// justified:` annotations for legitimate cases +
  ESLint no-restricted-imports/no-restricted-globals carve-out enforcing the
  rule for new code; route any true violations through the API client.
- Status: OPEN (classification 80% done; enforcement guard owed).

## CQ-4 — portal coverage thresholds are dead-letter — HIGH (process)
- **Evidence:** full `vitest run --coverage` → 59.86/46.15/54.14/62.24 vs
  configured thresholds 90/80/90/90 → command always red; CI runs shards with
  `--no-coverage`, so the red never gates anything.
- **Proposed fix (owner-approved policy):** set thresholds to the measured
  baseline (ratchet-only-upward), and add a CI coverage job so the gate is
  real. Track upward movement in TECH_DEBT.
- Status: OPEN.

## CQ-5 — Flutter testable-code floor regression (FIXED pre-merge)
- **Evidence:** PR #158 `analyze-and-test` → "Flutter testable-code line
  coverage: 83.44% … below 90% floor". Root cause: new clinic/security/
  dashboard feature code shipped with ~0–10% screen/provider/API coverage.
- **Fix:** +19 test files (clinic+dashboard agent: 125 tests; security agent:
  97 tests) bringing every new file to ≥97–100% line coverage; F5 floor calc
  added to VERIFICATION.md so this is checked locally before every push.
- Status: FIX APPLIED — verification pending full-suite coverage run + CI.

---
# Cross-referenced: audit-branch fix queue (verified by orchestrator 2026-06-10)
1. SEC-1 (HIGH): legacy communication/messages findOne/getThread/markAsRead — add participation check (mirror verifyParticipant). VERIFIED REAL: where = {id, tenant_id} only.
2. SEC-4: untrack backend/.env.development (2 credential-shaped lines; tracked file). VERIFIED.
3. SEC-3: gate the localhost CORS allowance behind non-prod in serverless.ts. VERIFIED (unconditional regex return).
4. SEC-2: parameterize/escape the Meilisearch tenant filter (defense in depth). VERIFIED (string interpolation).
5. CQ-1: move pnpm.overrides to the supported location; re-audit.
6. Guarded-zone (awaiting owner approval): migration column rename to unblock local staging.

---
# Closure log (orchestrator, 2026-06-10 — evidence = commit + suite output)
| Finding | Status | Evidence |
|---|---|---|
| SEC-1..4 | CLOSED | 972339ac; communication+search 502 tests pass |
| SG-4-CRIT backups + release preflight | CODE-FIXED (owner secret pending) | 6189ba5b; workflows fail-loudly, yml validated |
| CQ-1/CQ-2 CVEs | CLOSED | 0c69d469; pnpm audit + npm audit = 0 vulns, npm ci OK (Linux lock) |
| CQ-4 portal coverage gate | CLOSED | c439cfe2; floors 62/54/59/46 ratchet + weekly CI job |
| CQ-5 Flutter floor | CLOSED | 0e9279b9 (pre-merge); 94.22% testable, CI analyze-and-test PASS |
| FLT-1/2/3 sync queue | CLOSED | 0cff53d3; 6 regression tests, full suite 1,873 pass |
| BDB-1/2 money bounds | CLOSED | 1537c7c7; 5 validation tests, financial 168 pass |
| BDB-3/4 soft delete + 94-site sweep | CLOSED | 266c2cd3; FULL backend 10,531 tests pass |
| BDB-6/7 N+1s | CLOSED | e8d9f411; owner+messages 257 pass |
| BDB-10 OpenAPI 898 + freshness gate | CLOSED | 6dd1069d |
| BDB exports throttle | CLOSED | (this commit); export suite 82 pass |
| FLT-4 l10n adoption zero | OPEN — register entry (product-scale effort, trigger: post-launch i18n sprint) |
| Payment-journey E2E gap | OPEN — register entry (highest-risk untested journey; trigger: before M-Pesa Go-Live) |
| BDB 63× success:false-with-200 + 16 query-POST-201 | OPEN — envelope-consistency sweep (M6 register) |
| BDB 3 missing composite indexes | OPEN — GUARDED ZONE (migration) — queued for owner approval |
