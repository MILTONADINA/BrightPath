# Verification log — independent gatekeeper walks

> Appended by `verification-gatekeeper`. Nothing below is inherited — every
> result was produced by re-running the stated command in a clean context.

---

## Walk: 2026-06-10 — Definition-of-Done gate on `audit/fable5-final` @ `d2389292`

Stamp: `git log --oneline -1` → `d2389292 fix(api): envelope/status-code consistency sweep (SG-29/M6)` · branch `audit/fable5-final` · run date 2026-06-10 (CDT).
Heavy suites re-run fresh by the gatekeeper (backend full jest+coverage 137.6 s; full `flutter test --coverage` 6 m 41 s). FLUTTER_SUPPRESS_ANALYTICS=true used throughout.

### Checklist verdicts

| # | Check | Command | Decisive output | Verdict |
|---|-------|---------|-----------------|---------|
| B1 | Backend typecheck | `cd backend && npx tsc --noEmit -p tsconfig.build.json` | exit 0 | **PASS** |
| B2 | Backend lint zero-warning | `cd backend && npm run lint:ci` | exit 1 — `✖ 3 problems (3 errors)`: `prettier/prettier Insert ␍⏎` at `financial.controller.ts:22:10`, `financial-fee-structures.controller.ts:24:10`, `financial-invoices.controller.ts:24:10` (all touched by HEAD `d2389292`) | **FAIL** |
| B3 | Backend full suite ⏱ (fresh run) | `cd backend && npx jest --coverage --silent` | `Test Suites: 505 passed, 505 total · Tests: 10531 passed, 10531 total · Time: 137.642 s` — matches baseline 10,531/505 | **PASS** |
| B4 | Backend coverage gate ⏱ | same run, exit 0 | enforced `coverageThreshold` in package.json = 99/99/99/**81** (≥ documented 99/99/99/80); exit 0 with `--coverage` ⇒ gate held; zero "does not meet threshold" lines | **PASS** |
| B7 | Prisma schema | `cd backend && npx prisma validate` | "The schema at prisma\schema.prisma is valid" | **PASS** |
| P1 | Portal typecheck | `cd apps/portal && npx tsc --noEmit` | exit 0 | **PASS** |
| P2 | Portal lint zero-warning | `cd apps/portal && npm run lint:ci` | exit 0 (`eslint . --max-warnings=0`) | **PASS** |
| P3 | Portal sharded vitest | — | per DoD instruction: CI-validated on push | **DEFERRED-TO-CI** |
| F1 | Flutter analyze | `flutter analyze` | **0 errors, 0 warnings**, 101 info-lints (`101 issues found`, all `info -`; mostly `require_trailing_commas` in test files). Note: VERIFICATION.md says the info baseline is "tracked in GROUND_TRUTH" but GROUND_TRUTH carries no number — docs defect, non-blocking | **PASS** |
| F2 | Flutter full suite ⏱ (fresh run) | `flutter test --coverage` | `06:41 +1882: All tests passed!` — 1,882 ≥ baseline 1,873; the known image_picker isolation flake did not fire this run | **PASS** |
| F5 | Testable-coverage floor ≥90 | exact awk from VERIFICATION.md §3/F5 on the fresh lcov (regenerated this walk, 11:51, 151 SF records) | `testable coverage: 94.28% (4749/5037)` exit 0; raw §10 calc: `5267/7087 = 74.32%` (ratchet baseline 66.68% — moved up) | **PASS** |
| M1 | Marketing build | `cd apps/marketing && npm run build` | exit 0, all routes prerendered | **PASS** |
| M2 | Marketing typecheck | `npx tsc --noEmit` | exit 0 | **PASS** |
| Z1 | `supabase.from(` in clients | calibrated grep | **0** (target 0) | **PASS** |
| Z2 | `Navigator.push` | grep | **0** (target 0) | **PASS** |
| Z3 | TODO/FIXME source | calibrated grep | **3** — byte-identical to the 3 on `main` (gdpr-me.controller.ts:33, attendance_save_service.dart:157, grade_save_service.dart:165); **none new** | **PASS** |
| Z4 | unjustified `as any` | calibrated grep | **12** = baseline 12 (target 0; no regression) | **PASS** (at baseline) |
| Z5 | portal `console.log` | calibrated grep | **18** = baseline 18 (target 0; no regression) | **PASS** (at baseline) |
| Z6 | God-file CI gate (4 steps run verbatim from code-quality-gates.yml) | find/awk per workflow | steps 1–3 PASS (backend services ≤200, controllers ≤150, portal ≤300); **step 4 FAIL: `apps/flutter/lib/core/offline/sync_service.dart` = 204 lines > 200**. It was 190 on `main` — the overage was introduced by this branch's own `0cff53d3`, and it contradicts flutter.md's "File-size gate: 0 files >200" clean check. CI will reject the push. (Bonus: unbounded-findMany gate re-run → `OK: zero unbounded findMany queries.`) | **FAIL** |
| Z7 | Tree gitleaks | `gitleaks detect --no-git --source . --no-banner` | `leaks found: 45` → fully classified: 33 hits in **untracked** files (.env/.env.bak/.env.local/server/.env, build artifacts, .audit/, dist, .playwright-mcp, google-services.json); 12 hits in tracked files, every one a fixture or publishable client key (base64 decodes to `test-encryption-key-…` ×7; `key123456789`/`idem-bank-123`/`abc123def456`; Supabase **anon** JWT used as `VITE_SUPABASE_PUBLISHABLE_KEY` in ci-comprehensive.yml; PostHog `phc_…` key that observability-gaps.md itself documents as publishable). Matches pentest.md's documented expectation: no real secrets tracked | **PASS** (as documented) |
| Z8 | direct fetch/axios in portal | calibrated grep | **44** = baseline 44 (CQ-3/ARCH-1 register entry exists in TECH_DEBT; no regression) | **PASS** (at baseline) |
| — | Semgrep invariants config | `semgrep --validate --config .claude/semgrep/brightpath-invariants.yml --metrics=off` | "Configuration is valid - found 0 configuration error(s), and 5 rule(s)." | **PASS** |
| — | Workflow YAML validity | node + js-yaml load ×4 | VALID: backup-database.yml, flutter-release.yml, code-quality-gates.yml, portal-coverage.yml | **PASS** |
| — | Guarded zones untouched | `git diff main...HEAD --name-only \| grep -E "backend/src/auth/\|supabase/functions/\|supabase/migrations/"` | **empty** (exit 1, no matches) — exactly as expected (security_ops migration came via main) | **PASS** |
| — | Registers: every finding dispositioned | walk of all 8 findings/*.md vs closure log, STACK_GAPS, TECH_DEBT, FINAL_AUDIT_REPORT + code-state spot checks on HEAD | **11 findings lack a valid disposition** — see list below | **FAIL** |

### Register-completeness failures (item 9) — findings with NO CLOSED-with-evidence / OPEN-with-register-entry+trigger / BLOCKED-EXTERNAL status

Code state was checked on HEAD for each; "unfixed" = the flagged code is still present verbatim.

1. **BDB-5** (LOW, clinic hard delete) — unfixed (`clinic_visits.delete` still at clinic-visits.service.ts:141); absent from closure log, STACK_GAPS, TECH_DEBT, and FINAL_AUDIT_REPORT's ledger entirely.
2. **BDB-8** (LOW, per-item create loop) — unfixed (communication-templates.service.ts:41); no disposition anywhere.
3. **BDB-9** (LOW, float-money pattern) — unfixed; the semgrep/hook "Float-money" guard is regression-prevention, not a closure or register entry for the migration-to-Decimal work.
4. **BDB-15** (INFO, ResponseInterceptor registered twice) — unfixed (app.module.ts:245 + common.module.ts:22 both present); no disposition.
5. **BDB-16** (LOW, dead tenant-unscoped `user_roles.count`) — unfixed (stats-dashboard.service.ts, still discarded and unscoped); no disposition.
6. **BDB-18** (LOW, legacy payment path missing `deleted_at: null` on invoice lookup) — unfixed (financial-payments.service.ts invoice `findFirst` has no deleted_at filter); no disposition.
7. **BDB-17** (LOW, 5 in-memory aggregations) — unfixed; named in FINAL_AUDIT_REPORT's OPEN list which claims "register entries with explicit triggers", but **no entry exists** in STACK_GAPS or TECH_DEBT.
8. **FLT-5** (LOW, minSdk 21-vs-24 comment/doc drift) — unfixed (stale comment verbatim in build.gradle.kts:44-48); absent from the 4d771b74 LOW batch (which covered FLT-6/7/8/9 only) and from every register.
9. **FE-8** (LOW, stat-cards render 0 on API failure) — unfixed (`stats?.total || 0` still at Students.tsx:70); FINAL_AUDIT_REPORT simultaneously lists it among "LOW (12, all CLOSED)" AND in the OPEN list (there mislabeled as "FE-4"); no register entry exists.
10. **SEC-5** (LOW, conditional JWT issuer validation — guarded auth zone) — disposition is the word "noted"; the owner decision it requires (mandate SUPABASE_URL at boot) is NOT in FINAL_AUDIT_REPORT §7 owner actions and has no register entry. Should be BLOCKED-EXTERNAL with an explicit owner line.
11. **SEC-6** (LOW, 3 `Record<string,unknown>` bodies) — "noted"; the delegated validation WAS verified by the auditor (sync-upsert.service.ts:49-61), so this is the closest to acceptable, but the proposed regression guard was neither implemented nor registered. Needs an explicit CLOSED-as-accepted-risk line or register entry.

Also recorded (outside findings/*.md scope but claimed by FINAL_AUDIT_REPORT §3): the "grades createMany tombstone-slot P2002" OPEN item likewise has no register entry despite the "register entries with explicit triggers" claim. Verified-CLOSED spot checks that DID hold: BDB-14 (`@Throttle medium 10/60s` present on all 3 export controllers), FE-1 (`studentsResponse ?? []` at Students.tsx:60), FE-2/3/5 (queryClient.clear() at AuthContext.tsx:101; offlineQueue.clearAll() + authContext_roles_* sweep in auth-helpers.ts), FE-4 (.crawl-routes.txt now 370 lines incl. `/students` + shared family), SG-29 (STACK_GAPS entry with trigger, residuals registered).

### Overall verdict: **NOT-DONE**

Failing list (each alone blocks the DoD; the first two would also fail CI on push):
1. **B2** — backend `lint:ci` red: 3 prettier CRLF errors in the three financial controllers touched by HEAD `d2389292`.
2. **Z6** — god-file CI gate step 4 red: `sync_service.dart` 204 > 200 (regression introduced by `0cff53d3`).
3. **Registers** — the 11 findings above lack a valid terminal status; FINAL_AUDIT_REPORT's "every one dispositioned" claim is overstated as written.

Everything else on the Definition-of-Done is green, including both heavy suites re-run fresh at this HEAD (backend 10,531/505 with the 99/99/99/81 gate enforced; Flutter 1,882 pass with 94.28% testable coverage vs the 90% floor).

### BLOCKED-EXTERNAL register (owner/human items — unchanged by this walk)

- **Owner secrets (GitHub Actions):** `DATABASE_URL` (backups remain impossible — SG-4/OBS-1 CRITICAL), `SENTRY_DSN` (SG-5/OBS-3), `API_BASE_URL`/`SUPABASE_URL`/`SUPABASE_ANON_KEY` (release preflight), delete stale `RENDER_DEPLOY_HOOK_URL` (OBS-2). Vercel: `VITE_POSTHOG_KEY` (SG-8), `VERCEL_TOKEN` for portal auto-deploy.
- **Guarded-zone approvals:** migration `20260207000003` 2-column rename (unblocks local staging → pentest steps 1/5/7/8: two-tenant IDOR, ZAP, sqlmap, k6); the 3 composite-index migrations (BDB-11); SEC-5 SUPABASE_URL-at-boot decision (auth zone); SG-28 history purge (destructive filter-repo).
- **On-device / accounts (docs/NATIVE_LAUNCH_PENDING.md):** on-device E2E + offline-sync pass, low-end/3G load pass, store submission (SD-1 iOS signing), SD-2 domain purchase (cascades to SG-1 DNS, SG-14, SG-15), SD-4 live-SMS confirmation, SD-5 M-Pesa Go-Live, SG-7 support-widget vendor, SG-9 UptimeRobot.

*Gatekeeper sign-off withheld. Re-run this walk after the three failing items are remediated; closure requires a clean re-run at the new HEAD.*

---
## RE-WALK after remediation — 2026-06-10, HEAD `e09ef321`

Prior verdict NOT-DONE (3 blockers). Re-verification (gatekeeper agent + orchestrator direct re-runs):

| Prior blocker | Re-run | Result | Verdict |
|---|---|---|---|
| B2 backend lint:ci | `npm run lint:ci` (orchestrator, fresh) | exit 0 | **PASS** |
| Z6 god-file gate | all 4 CI steps verbatim (orchestrator, fresh) | 4 steps, 0 failed; sync_service.dart = 200 (trim verified behavior-identical by the gatekeeper agent) | **PASS** |
| Register completeness | gatekeeper agent re-audit of all 11 findings at HEAD | code fixes present (BDB-15/16/18, FLT-5 verified at their exact sites); SEC-6 whitelist-test evidence confirmed; TECH_DEBT "Audit residuals" carries BDB-5/8/9/17, FE-8, GRD-1, GRADES-P2002 with triggers; SEC-5 in FINAL_AUDIT_REPORT §7 | **PASS** |
| Backend full suite at HEAD | `npx jest --silent` (gatekeeper-launched, completed post-session) | **Test Suites: 505 passed / Tests: 10,531 passed** | **PASS** |
| Flutter offline suite | `flutter test test/core/offline/` | 133 pass | **PASS** |
| Guarded zones | `git diff main...HEAD` filtered | empty | **PASS** |

### Overall verdict: **DONE-pending-owner-items**

All code-side Definition-of-Done lines PASS. The BLOCKED-EXTERNAL list (owner
secrets, guarded-zone approvals, on-device/store items) stands as recorded in
the first walk and FINAL_AUDIT_REPORT §7.


---

## Phase C — independent gatekeeper verification (launch-final)

Branch `audit/launch-final` @ **a534e8d1** (Phase-B head; c0de1682=Phase-A).
Re-run in a CLEAN context against the local backend (localhost:3000, remote prod
DB, READ-ONLY) + portal build. Date: **2026-06-11**. Every verdict cites the
command + decisive raw output. Adversarial: a claim whose command does not pass
is REJECTED.

| Finding / Gate | Decisive output | Verdict |
|---|---|---|
| F-001 transaction_reference purged | grep supabase/functions = 0; 5 initiation fns insert from('subscription_payments') with payment_reference; webhooks reference both payments + subscription_payments | CONFIRMED |
| F-002 IDOR mark-phone-verified | markPhoneVerified uses req.user.sub; dto.userId ignored; no body/path id for write | CONFIRMED |
| F-072 IDOR phone-verified read | live GET .../phone-verified/<uuid> = HTTP 404; self path (no id) = 200; controller uses req.user.sub | CONFIRMED |
| F-011 no payment simulation | grep simulation/mock (minus 'simulation: false') = 0; each fn returns PROVIDER_NOT_CONFIGURED (5/5) | CONFIRMED |
| F-015 get-network-usage authz | verifies JWT via authClient.auth.getUser(); requires platform_admin (403 else); live Math.random = 0 (only a comment); usage fields null, no fabrication | CONFIRMED |
| F-013 role-fetch baseURL | source fetch('/api/v1 = 0; after build grep -RFo over src+dist/assets = 0; uses backendApi.defaults.baseURL (L88) | CONFIRMED |
| F-036 provider secrets | import.meta.env.VITE_*(API_KEY|SECRET|TOKEN) = 0; SENDGRID/RESEND/AFRICASTALKING/INFOBIP = 0; providers.ts+OTPProvider.ts deleted; ESLint ban rule eslint.config.js:53 | CONFIRMED |
| F-005 org-init atomicity | post-RPC writes in $transaction (L98); idempotency resume guard L42-59 | CONFIRMED |
| F-042 Wave-D @@index | every named Wave-D model declares @@index([tenant_id]); prisma validate = valid | CONFIRMED |
| F-014 cross-tenant analytics | enrollment-stats active=19 (was 21); onboarding/funnel total=1 (was 6); service filters tenant_id (stats-metrics.service.ts:126/151/103). Leak CLOSED | CONFIRMED |
| F-017 limit cap (live) | GET /communication/messages?limit=99999 = HTTP 400 'limit must not be greater than 100' (validated @Max(100) handler wins) | CONFIRMED |
| F-017 dup-route scan | python verb+fullpath inventory (comment-stripped): 1371 keys, 0 duplicate verb+path | CONFIRMED |
| F-035-auth (subset) | grep success:false backend/src/auth/ (minus spec/test) = 0 return statements (2 hits are F-035 comments); auth/ throws | CONFIRMED |
| F-034 god-files controllers <=150 | CI step verbatim: 155 backend/src/auth/auth.controller.ts OVER LIMIT. Grew 150->155 in a534e8d1 itself (F-035-auth fix). No CI exclusion | REJECTED |
| F-034 god-files services <=200 | empty (PASS) | CONFIRMED |
| F-034/F-055 god-files portal <=300 / flutter <=200 | both empty w/ CI skip_list+l10n exclusion (app_localizations.dart=400 is CI-excluded) | CONFIRMED |
| GATE B1 backend tsc | npx tsc --noEmit -p tsconfig.build.json: exit 0, no error TS | PASS |
| GATE B3 backend jest | npx jest --silent: Test Suites 663 passed/663; Tests 11652 passed/11652; exit 0 | PASS |
| GATE P1 portal tsc | npx tsc --noEmit: exit 0, no error TS | PASS |
| GATE unbounded-queries | python CI step: 'OK: zero unbounded findMany queries.' exit 0 (F-016/F-032 fixed) | PASS |
| GATE openapi.json | valid JSON, openapi 3.0.0, 1086 paths | PASS |
| GATE S4 semgrep | 20 findings (18 no-float-money + 1 supabase-from cast userConsents.ts:64 + 1 skiproles plan-templates global). NOT 0; calibration noise per F-068 | RESIDUAL (F-068 LOW) |
| GATE L3 unauth authz | unauthenticated curl x5 admin endpoints = all HTTP 401 | PASS |
| F-029 RTL (residual) | stylis-plugin-rtl declared package.json:86 + DirectionProvider reactively re-themes; node_modules/stylis-plugin-rtl NOT installed -> CacheProvider wiring pending Linux npm install | RESIDUAL-honest |
| F-030 bundle (residual) | npm run build: 3 chunks >500KB raw: recharts 539KB (lazy), exceljs 936KB (lazy), entry index 1,535KB (was 1,527 - NOT reduced). manualChunks present, budget unmet | RESIDUAL-honest (NOT fixed) |
| F-035 full (M6 envelope) | grep success:false backend/src (minus spec/test) = 71, IDENTICAL to Phase-A baseline; 7 controllers still carry it. Backend-wide sweep NOT done | NOT FIXED (residual) |
| Owner gate MPESA_WEBHOOK_SECRET | mpesa-webhook reads MPESA_WEBHOOK_SECRET + fail-closed (rejects all if unset, L100). Owner must supply secret + deploy fn | BLOCKED-EXTERNAL (honest) |

### Phase C overall verdict: PASS WITH EXCEPTIONS

All CRITICAL+HIGH targeted claims (F-001, F-002, F-005, F-011, F-013, F-014,
F-015, F-017, F-035-auth, F-072, F-042) independently CONFIRMED. Core gates green:
B1, B3 (663/11652), P1, unbounded-queries, openapi (1086 paths), L3.

REOPEN / not-clean:
1. F-034 (god-files controllers) REJECTED: backend/src/auth/auth.controller.ts is
   155 lines > 150 CI limit. The Phase-B commit a534e8d1 itself introduced the
   regression (150->155) via the F-035-auth fix. The god-files CI gate FAILS.
2. F-035 (full M6 envelope) NOT FIXED: backend-wide success:false still 71
   (unchanged from Phase-A). Only the auth subset was remediated.
3. S4 semgrep (F-068): 20 findings, not 0. Improved from 54 but gate not clean.
4. F-029, F-030 honest residuals (RTL needs Linux npm install; bundle entry chunk
   still 1,535KB - fix code present, budget unmet).

Phase B's headline "70/76 fixed + verified" does NOT fully hold: F-035 (full) and
F-030 are not actually fixed, and the F-035-auth fix introduced a NEW god-files
gate failure (F-034 reopened). The engagement is NOT DONE until auth.controller.ts
is split (<150) and F-035/F-030 are either fixed or explicitly reclassified as
residual in the register.

---

## R124 local harness repair evidence — 2026-09-05

Implementation-author observations only; independent gatekeeper review and
the canonical central battery remain open. This entry does not close a finding,
publish a receipt, establish a zero anchor, or advance the sweep counter.
Checkout HEAD: `1906d120d317b0ad9e0271e5b0ea7b8a270131cb`, with uncommitted
changes. Runtime: Python 3.14.6 and Node v26.3.0.

- `INV-VERIFY-041`: the handoff accepted a substituted calibration finding when
  the sample hash in mutable state was updated too. The added end-to-end
  regression first failed with `AssertionError: 'COMPLETE' != 'INDETERMINATE'`
  (one test, exit 1). The repair reconstructs the deterministic sample from
  retained validated detector findings on every handoff. The ordinary
  calibrate → ingest → learn path remains accepted; changed state, staged
  state, verdict bytes, product source, and rehashed substituted samples refuse.
- `INV-VERIFY-058`: detector findings now require nonempty evidence for both
  current-impact and activation reachability. Missing-field runner tests reject
  each omission without publishing a dispatch. Semantic correctness of that
  evidence still requires independent review.
- Removed the obsolete output JSON example from the common detector prompt;
  the runner's canonical schema supplies the complete output contract.
- Restored the verify adapter's existing independent `verification-gatekeeper`
  handoff. Provider receipts and semantic review limitations are explicitly
  separated from automated enforcement in the invariant specification.
- Repaired two bootstrap test fixtures to produce nonzero findings through
  the actual detector receipt graph. Previously they edited an artifact after
  signing and were rejected for a stale digest before reaching their intended
  finding-count/preservation assertions.

Executed evidence:

| Command | Decisive result | Scope |
| --- | --- | --- |
| `python3 -m unittest scripts.masterpiece.test_loop_learning` | `Ran 23 tests ... OK` | Learning suite after deterministic sample repair. The end-to-end handoff test was also rerun successfully after the detector schema change. |
| `node --test --test-name-pattern='findings must record both\|mandatory outcome-to-recovery' scripts/masterpiece/run-round.test.mjs` | 2 tests passed, 0 failed | Runner rejects missing recovery and either reachability field. |
| `python3 -m unittest scripts.masterpiece.test_control_plane.ControlPlaneTests.test_nonzero_complete_partition_cannot_bootstrap_digest_ledger scripts.masterpiece.test_control_plane.ControlPlaneTests.test_failed_bootstrap_preserves_existing_ledger_bytes` | `Ran 2 tests ... OK` | Genuine nonzero dispatch is refused; existing ledger bytes preserved. |
| `node --test scripts/check-masterpiece-lifecycle.test.mjs` | 26 tests passed, 0 failed | Lifecycle and adapter controls. |
| `node scripts/check-spec-traceability.mjs` | `236 clauses, 66 gates, 204 mechanical, 8 PROCESS, 24 UNENFORCED ... PASS` | Current traceability, without weakening the debt ratchet. |
| `node scripts/check-masterpiece-lifecycle.mjs` | `PASS` | Current lifecycle contract consistency. |
| `node --test supabase/migrations/tests/r122_postgrest_privilege_boundaries.test.mjs` | 9 tests passed, 0 failed | Local PGlite boundary regressions; not deployed-provider evidence or a full chronological migration rehearsal. |
| `python3 scripts/masterpiece/reachability.py --write` followed by `--check` | 164 entry points, 5,409 reachable files, exact current-tree match | Regenerated the source inventory; no audit coverage created. |
| `python3 scripts/masterpiece/loop.py status` | `PREBOOTSTRAP_NO_EVIDENCE`, 0/5,409 audited, zero consecutive clean rounds | No qualified anchor exists. Historical calibration rate remains 62.5%; it is not current detector evidence. |
| `git diff --check` | exit 0 | Whitespace only. |

Relevant source SHA-256 values:

- `scripts/masterpiece/loop.py`: `e09c28ec70a6a61e35e1500e192a656a0a99e8782c1c8a0ad485a9e9668f79ec`
- `scripts/masterpiece/control_plane.py`: `510efbd45e77316ddd41d88806b988e71b146167eace314ab6d791dc6437a858`
- `scripts/masterpiece/test_loop_learning.py`: `b07510be3288e5689e106201a6acf4538bd1b8dbeb286f32be22efeab8607fd5`
- `scripts/masterpiece/test_control_plane.py`: `09afd1f2801e9c1a5ab3c5fabd6824faec34f9746080864a7e889a3d0774866c`
- `scripts/masterpiece/run-round.test.mjs`: `9e6833c0d4201d9b719d3d3ff38e3397a68bcb4d33445cdd46f9cd8f66d5a3a6`
- `scripts/masterpiece/reachable_files.json`: `c2bb6eba793b7b0779bede65254ca0e949ef73ac4879c1caba0c7f1ab3427402`
- `supabase/migrations/20260904220000_emergency_supabase_boundary_containment.sql`: `da5455a0f8d7b86522a6115f6e449a95540d13d67bd84f5630af7cadddb34424`

Next required work remains: finish the interrupted native-session and managed
Supabase migration reviews; finish Blueprint semantic reconciliation and its
required independent review; resolve product implementation/acceptance gaps;
run the complete central battery on quiescent source; then establish a fresh
zero anchor and execute the two unchanged, qualified repeats. The three review
agents terminated on a usage limit; none supplied a final approving review.
Production settings, migrations and deployments remain unchanged by this work.

## R124 native credential migration repair — 2026-09-05

Clause `INV-SEC-024`, acceptance criterion `SEC-STORE-AC-002`. The pre-repair
regression failed with `Expected: null; Actual: 'stale-plaintext'`: a secure
session's existence skipped plaintext cleanup. The repair verifies transfer,
preserves newer secure state, checks cleanup, and prevents Auth/business
startup after failure through an explicit localized retry gate. SDK startup
disposes a partially initialized singleton before retry.

From `apps/flutter`, ran
`FLUTTER_SUPPRESS_ANALYTICS=true flutter test --no-pub test/core/auth/secure_supabase_local_storage_test.dart test/startup_recovery_test.dart`:
14 tests passed. An over-broad migration mutation (`current == null` changed to
`current != null`) failed the preservation test with expected secure-session
bytes versus actual stale plaintext. Restored the guard and reran the same
14 tests successfully. Then ran
`FLUTTER_SUPPRESS_ANALYTICS=true flutter analyze --no-pub`:
`No issues found!` (exit 0). `git diff --check` and spec traceability passed.

Source SHA-256 values after restoration:

- `apps/flutter/lib/core/auth/secure_supabase_local_storage.dart`: `766321b3fc9372e9bfb4630a9268cdd463e9d72a7b7c272aa94e211074d7c947`
- `apps/flutter/lib/startup_recovery.dart`: `dbaa1419097d4a4e1b37a10c93420a9cff9cd105fde75daa95b9987b93c722eb`
- `apps/flutter/lib/main.dart`: `56c96bbd9818126bc62bd409bfaeab0b2a865762abf5ac232aed1b3d9b92c826`
- `apps/flutter/lib/app_bootstrap.dart`: `32f5eb82753d0e995a5769935795e6ed28cd51c2344938bf1486656f0e0decb3`

Native custody review evidence and remaining work are recorded in
`docs/security/NATIVE_SESSION_CUSTODY_REVIEW.md`. The installed SDK contradicts
simply stripping access tokens while keeping its present session-recovery
mechanism. Duplicate session stores, refresh concurrency and account fencing,
transient-error handling, operation-specific replay, and device custody proof
remain open. This migration repair does not resolve those requirements or
approve the proposed refresh-only design. Full central verification,
independent review and both clean repeats remain pending; no finding closure
or zero-counter advance is claimed by this log.

## R124 request-triggered native refresh repair — 2026-09-05

Clause `INV-SEC-025`, acceptance criterion `SEC-SESSION-AC-001`.
`AuthInterceptor` now uses a refresh worker that returns a credential-free
unavailable outcome for transport, timeout, rate-limit/5xx, unknown provider,
malformed-success and storage failures. Those outcomes do not instruct the
interceptor to clear identity or retry the business request. Raw refresh runs
only without an initialized SDK and uses canonical validated configuration
with bounded timeouts. SDK errors never trigger a second raw refresh; an SDK
response must match the session the SDK actually installed before persistence.

Focused verification from `apps/flutter`:
`FLUTTER_SUPPRESS_ANALYTICS=true flutter test --no-pub test/core/api/native_session_refresh_test.dart test/core/api/auth_interceptor_coverage_test.dart test/core/api/auth_interceptor_revoked_identity_test.dart test/core/offline/sync_connectivity_retry_test.dart`
passed 44 tests. The real Dio pipeline and real queue-failure handler prove an
unavailable refresh leaves both queued intents pending with zero retry charges.

Regression mutation: make the raw transport catch return terminal null on
connection loss. The connection-loss test failed with expected `old-access`,
actual null. Preservation mutation: remove `session_not_found` from the terminal
classification. Its test failed with expected null, actual `old-access`.
Both mutations were restored before final verification.

Full verification from `apps/flutter`:
`FLUTTER_SUPPRESS_ANALYTICS=true flutter test --no-pub --reporter expanded`
passed **2,966 tests**, exit 0. Raw log:
`/tmp/brightpath-native-refresh.luVHaW/flutter-test.log`, SHA-256
`93f52ea1e90b652c3d6fe5fc2f9cd89633f81c24e2267def09a1127137d5639c`.
`FLUTTER_SUPPRESS_ANALYTICS=true flutter analyze --no-pub` reported
`No issues found!`, exit 0. Spec traceability, Flutter platform-TLS policy,
reachable-inventory check (5,411 paths) and `git diff --check` passed.

Relevant source SHA-256 values:

- `apps/flutter/lib/core/api/native_session_refresh.dart`: `3519606c63b3b3e901e4ae4a74762d1a020a9a6e34ffaf60c00235804b6974f4`
- `apps/flutter/lib/core/api/auth_interceptor.dart`: `56baad470c2f09761e6463ae725017ab50d338818b171dddf27386019a659ed9`
- `apps/flutter/test/core/api/native_session_refresh_test.dart`: `19639cf46004a547968fce8b0f37ed05bf4271c80ea55d2f066da218b95d0bca`

These are implementation-author test results, not an independent review or
full session conformance. SDK automatic refresh and its event consumers,
duplicate persistence, cross-engine coordination, crash atomicity, operation
replay policy and account-change/terminal-clear fencing remain open in
`docs/security/NATIVE_SESSION_CUSTODY_REVIEW.md`. No clean sweep or production
action was performed or counted.

## R124 central verification failure triage — 2026-09-05

The canonical backend run failed: 1,701/1,705 suites and 24,541/24,545 tests
passed; one suite could not load its migration input. Lines 98.91%, statements
98.60%, functions 98.70%, branches 84.46%. B4 correctly rejected a missing PASS
receipt. Retained initial raw log:
`/tmp/brightpath-central-r124.99UvyI/backend-initial-failure.log`, SHA-256
`584dc2daca2621b74948c97dc79192a265b7e53a152015091e28722de76067bc`.

Corrections under `INV-CONTRACT-023`, `INV-VERIFY-010`, and the existing
signup/import contracts:

- Fifteen nullable-string fields and six sibling nullable number/boolean/date
  fields now publish their actual scalar type instead of Swagger's reflected
  `object`. The regression exports the real DTOs through Swagger and checks
  required/nullability/format plus unaffected neighbors and numeric bounds.
- The student bulk-import test now executes the transaction callback and fails
  the second actual student insert; it proves one success, one sanitized error,
  and exactly one post-commit audit for the successful student. Its old mock
  returned an obsolete internal transaction result, bypassing the callback.
- Group signup expects both canonical tenant and organization identities. A
  second stale signup fixture now supplies both, and its formerly vacuous
  client-currency assertion verifies the canonical NGN/Africa-Lagos preset
  against a crafted USD override.
- The ten durable realtime producer DDL assertions moved from the backend-only
  Jest mount into `supabase/migrations/tests/r124_durable_realtime_producers.test.mjs`.
  The migration runner requires the new path and increases its discovery/test
  floors by one file and ten tests. No SQL was changed, and these structural
  assertions are explicitly not database-execution or deployment evidence.

Focused backend command (from `backend`):
`node node_modules/jest/bin/jest.js --runInBand --runTestsByPath src/students/students.service.spec.ts src/organization/organization.service.spec.ts src/openapi-nullable-string-contract.spec.ts src/openapi-nullable-response-export.spec.ts`
passed 173/173 tests in four suites. Migration command:
`node --test supabase/migrations/tests/r124_durable_realtime_producers.test.mjs`
passed 10/10, none skipped. Logs are `backend-focused.log` and
`realtime-migration.log` in the directory above.

Mutation proof: remove `type: Number` from grade score metadata and mark the
required highest-score field optional. The real export test failed twice:
score became `object`, and highestScore disappeared from `required`. Restore
both: 22/22 export assertions pass. The canonical nullable-string enumeration
already failed on the original fifteen omissions in the initial central log.

`npm run swagger:export` passed the complete backend build. The pinned mobile
and legacy Dart generators completed; the legacy surface reported 98 APIs,
955 models and 1,064 generated sources for 1,728 operations. Independent OpenAPI
freshness and the eleven legacy surface-guard tests passed. Spec traceability,
applied-schema dependency ratchet and reachable-manifest exact-match checks
passed. Pending migration debt remains visible; passing a ratchet is not its
closure. Full central verification is being repeated; no finding closure,
coverage-floor waiver, zero anchor or clean-repeat credit is claimed here.

The repeat central run resolved the initial failures but exposed one unstable
cursor assertion: 1,704/1,705 suites and 24,566/24,567 tests passed. Lines
98.92%, statements 98.61%, functions 98.73%, branches 84.46% still fail the
unchanged 99/99/99/81 requirement. Raw log `backend-repeat.log` in the same
directory, SHA-256
`d653d1865d5ea8dedccb5c4e2e2a7899b8ac3f91eaf23d0ed2d67399ee80b24d`.
B4 again correctly rejected a missing PASS receipt.

Under `INV-VERIFY-003` and the ADR-003 opaque-cursor contract, the cursor test
no longer asserts that random base64 text cannot contain the short digits
`42`. It independently authenticates/decrypts the complete envelope with the
platform AES-GCM primitive. Its corruption cases now flip actual version,
nonce, tag and ciphertext bytes; replacing the last base64 character with `A`
could be a no-op or affect only unused bits. Original central output records
the random-substring failure. Removing `decipher.final()` in the codec makes
the corrected tag-corruption case fail (it returns a cursor rather than null).
Restoration passes 8/8 tests. Raw mutation/restored logs:
`cursor-mutation.log` and `cursor-restored.log`. The production cursor codec is
unchanged after mutation restoration. Full central coverage remains open; the
CI mirror is now a diagnostic run and cannot produce a qualified zero without
a current successful canonical backend receipt.

## R124 recovery transfer and bounded import evidence — 2026-09-05

The diagnostic CI mirror is terminal, not waiting: exit 1, `GATES: FAILED`.
Its raw `ci-local-gates.log` under `/tmp/brightpath-central-r124.99UvyI/` has
SHA-256 `229604775977102fb3641a370b9b78695e039333be1dffb76896fd52d40412b3`.
The Python control-plane group ran 146 tests in 2,491.951 seconds with seven
failures and eleven errors; the frozen-runner group passed 31/51. These results
explain why this run cannot count and identify targeted repairs before another
expensive full run. No canonical backend receipt or clean-repeat credit exists.

After that run ended, the prepared 32-file recovery bundle was transferred only
after checking all 23 existing-file hashes and absence of the nine new targets.
It separates uncertain import effects from checkpoint failures, recovers the
same started row before cancellation, scopes and snapshots complete passkey
inventories, preserves uncertain Stripe reservations on malformed rejection
shapes, and retains every failed portal shard's raw output. Original import
controller metadata tests were preserved. The relevant clauses are
`INV-CONC-036`, `INV-TRUTH-006/007`, `INV-CONC-014`, and `INV-VERIFY-014`.

Retained worktree checks (not a replacement for B3/B4):

- Actual main backend Jest sources, run with `env -i`, `NODE_ENV=test`, main
  `backend/package.json` config and pattern
  `/import/|/auth/passkey.*spec.ts$|/finance/subscription-stripe.*spec.ts$`:
  196/196 in 27 suites. `recovery-main-focused.log`, SHA-256
  `5ceafe4328a9fe410da324dd6c271a71a33df5758e9ae30a843c5770adafee23`.
- B2 `npm run lint:ci` and B1
  `node node_modules/typescript/bin/tsc --noEmit -p tsconfig.build.json` both
  exited 0. Logs `recovery-main-lint.log` and `recovery-main-typecheck.log`;
  the latter is intentionally empty compiler output, not standalone exit proof.
- `bash scripts/run-r124-finance-postgres-regression.sh`: all seven required
  groups passed (1/9/8/8/2/11/21 cases), with owned runner cleanup.
  `recovery-main-postgres.log`, SHA-256
  `7429a5262bae9f509b85331492bbd55a6f06aa602ea2c7b6e9135591ae933c8d`.
  The import coordinator/store proof uses a simulated downstream effect boundary;
  it is not complete student/staff effect, managed-schema or deployment proof.
- `node --test scripts/portal-shard-runner.test.mjs`: 4/4.
  `recovery-main-shards.log`, SHA-256
  `bdddab712fa5e1d3c007024522b0dd5278f045867b2e7d0239e0dbabfe61c06d`.
- Four targeted `scripts.masterpiece.test_control_plane.ControlPlaneTests`
  tests now supply and forward the current frozen protocol/prompt/source inputs:
  `test_roll_forward_consumes_captured_bytes_and_rejects_a_b_replacement`,
  `test_roll_forward_rejects_a_b_a_path_restoration`,
  `test_historical_matrix_replay_rejects_checkout_transformed_bytes`, and
  `test_historical_worktree_cleanup_failures_are_blocking_and_targeted`.
  `python3 -m unittest` passed 4/4 in 36.992 seconds, without weakening production
  guards. `harness-signature-repair-main.log`, SHA-256
  `0722aefc884cbdc55613f6b71b1b1ee8d62b5a85b33019329de86a3bd11322c1`.

The platform-navigation test was reconciled with `ROUTE_CLASSIFICATION.md`:
deployment is external release operations, not a registered portal route.
Seven positive workflow assertions remain, plus absence checks for both the
phantom label and href. Focused suite: 49/49. Injecting the phantom menu caused
1/49 to fail; byte-exact restoration passed 49/49. Logs
`navigation-contract-mutation.log` and `navigation-contract-restored.log`
(restored SHA-256
`c7b106d3c0c4b3d860b678c1c6ecf3609e94364557140ac9cb3dec679f2830cd`).
The production navigation file was not changed by this repair.

The remaining import pager had a five-request guard but no pre-append row
ceiling. A malformed single or final page could publish 501 errors as complete.
The `INV-CONC-036` clarification derives its 500-row limit from the canonical
request DTO, preserves every permitted failure, rejects cumulative overflow
before append, and retains the empty-page request bound. New tests failed twice
on the original hook; corrected hook plus API suite pass 14/14 with no skips.
Logs `import-error-bound-red.log` (SHA-256
`bd5dcc337a0b67f9ae01fa502aab83e06d3bac92d9babcae94bc5fb48bbd7ef3`)
and `import-error-bound-green.log` (SHA-256
`3222aafb1f8e3b69b0ffef85cb51f5184941e9b2a82fa402b8b94981fe213894`).
Command: portal `vitest run --no-coverage --reporter=verbose` for
`src/tests/components/import/bulk-import/useImportWizard.test.tsx` and
`src/tests/lib/api/imports.test.ts`, using the CI sandbox fixture environment.
No truncation, false terminal toast or partial state is accepted on overflow.
Detection uses the existing refresh-error logger; transport response-byte
bounds, recovery-pointer retention and principal-change fencing are separate
open concerns, not proved by this array bound.

`node scripts/scan-unbounded-materialization.mjs --selftest` passed 16 cases;
`--list` scanned 96 loops and classified all 80 accumulating pagers as CEILING,
with 0 unbounded and 0 trim (unchanged zero baselines).
`node scripts/check-spec-traceability.mjs --selftest` and its live check passed:
238 clauses, 66 gates, 24 still honestly UNENFORCED. Scoped portal ESLint passed
with zero warnings. No source was deployed, no production-owner action was
performed, no finding is declared CLOSED and no zero anchor was created.

## R124 verification wiring and corpus-ownership contradiction — 2026-09-05

`INV-VERIFY-002/010/027/054`: the R122 wiring suite expected 36 migration files
and obsolete test floors even though discovery and the runner admitted 38.
The runner now tightens its minimums to the independently executed inventory:
38 files, 108 portable tests, 46 finance PGlite tests, 5 school PGlite tests,
159 combined. No test or file floor was lowered. The thin Claude verification
adapter correctly delegates to `VERIFICATION.md`; the wiring test now follows
that delegation instead of requiring a private duplicate command. The canonical
Flutter battery now explicitly requires both SDK and Flutter source generation
before any consumer. The existing direct CI/loop/release generation assertions
remain intact.

`node --test scripts/r122-verification-wiring.test.mjs` passed 43/43. Mutating
the runner's file floor back to 37 and removing the canonical generation command
made the two corresponding tests fail; restoration passed 43/43. Logs under
`/tmp/brightpath-central-r124.99UvyI/`:
`recovery-wiring-mutation.log` (SHA-256
`629a1fc2e0fd5a046e20e6ea7a34846c3c36f165e9170ffee59d408c5cb22f5b`),
`recovery-wiring-restored.log` (SHA-256
`ba447c8fbf288895cb26878b9dea75997b21f605ec81528952ecbeb7dcf83938`).
An initial migration run overlapped that temporary source mutation and is
diagnostic only. After restoration, a new
`bash scripts/run-migration-regression-gate.sh` run completed on stable inputs:
38 files, 159/159 portable/PGlite tests, 17 PostgreSQL-runner hostile selftests
and all seven independently floored PostgreSQL groups passed. Stable raw log
`recovery-migration-floors-stable.log`, SHA-256
`edacf7c7c65b4efa112c5cbd01d1a54833b79a46fb0ace5c2f40302b81fdf22f`.
Runner-owned databases were cleaned by the runner; no production data changed.

**OPEN, reproduced control-plane defect:** this is not solely stale fixtures.
`INV-VERIFY-027` requires every explicitly reachable runtime input to have sweep
ownership. `_build_partition_matrix` admits only corpus rows classified
`semantic`; `_derived_bootstrap_audited` and anchor validation then require all
reachable paths, including the non-semantic rows. The canonical class selectors
put generated Dart in `mechanically-derived`, making those guarantees mutually
unsatisfiable. Current-source reproduction:
`PYTHONDONTWRITEBYTECODE=1 python3 -m unittest scripts.masterpiece.test_control_plane.ControlPlaneTests.test_ignored_generated_reachable_input_is_explicitly_source_bound`
fails in 14.812 seconds before reaching its intended mutation, with
`bootstrap dispatch omits reachable sweep ownership: ['src/generated.g.dart']`.
Raw `recovery-generated-ownership-red.log`, SHA-256
`d9bd4d9c374a61196bdf4c5751a4f0fd37be9f92fbbeaf165183dd8366ba4d0d`.

A path-selector replay against the current 5,413-entry reachable manifest found
5,389 semantic, 9 mechanically-derived and 15 opaque runtime paths. This is a
diagnostic selector comparison, NOT full sealed-corpus validation or audit
coverage. It also exposes a sibling mismatch: broad `*secret*`/`*credential*`
path selectors hide executable authorization code such as
`backend/src/auth/auth-hook-secret.guard.ts`,
`backend/src/auth/passkey-credential-inventory.helper.ts`, and
`backend/src/common/guards/cron-secret.guard.ts`. `_looks_secret` repeats that
filename heuristic, so editing only JSON selectors cannot safely repair it.
Retained complete path inventory: `recovery-runtime-classification-diagnostic.log`,
SHA-256 `7047d5f01888d8e4e1001a5fbcd41bb6a5380ba25f1d9567adcbbd0795654b46`.

Immediate next control-plane work: reconcile corpus confidentiality,
generated-runtime review and `INV-VERIFY-027` ownership at the classification
boundary, with positive executable-source and negative real-secret canaries.
Preserve the requirement to cover reachable implementation; do not remove the
bootstrap/anchor ownership check or merely alter fixture filenames to gain a
green result. Reseal only after the generalized policy and its proofs agree,
then rerun the affected generated-input/anchor tests before full harness CI.
Reachability generation/check currently agrees at 5,413 paths; that inventory
is not audited coverage. The goal remains active with no clean-repeat credit.

## R124 corpus ownership, historical replay and scheduler repair — 2026-09-05

The preceding contradiction is now repaired in implementation under
`INV-VERIFY-027`; full harness verification and independent review remain open.
Executable/compiled source has semantic-class precedence over path selectors,
including generated Dart and source whose filename contains `credential` or
`secret`. Recognized secret bytes in such source block admission; they cannot
be hidden as opaque executable code or disclosed to a detector. Environment
and key/data files remain opaque, including `.env.ts`/`.env.dart`. The limited
pattern recognizer is not represented as an exhaustive secret scan. The exact
runtime-only classification covers all 5,413 current reachable paths as semantic.
Partition planning now rejects a reachable non-semantic input before fan-out.

Historical replay previously assumed a Git worktree contained ignored generated
runtime files. It now reconstructs those files from dispatch-pinned captured
prompt segments, verifies segment descriptors/bytes, complete reconstruction
and the source digest, and supplies them only for non-Git paths. Git-owned paths
cannot be overridden. The existing checkout-filter tampering and targeted
cleanup proofs remain passing. No generator is executed as historical proof,
and no current generated file is substituted for an audited one.

Corpus maintenance now previews non-ignored additions and Git-reported deletions
without staging the engineer's changes. Missing paths still declared reachable
are retained in that preview and fail sealing. The normal qualifying-source
snapshot remains strict: this preview does not qualify a dirty tree. Sealing
also correctly rejected `docs/LOOP_FINDINGS.md` as supposedly unreferenced
historical control: `scripts/check-release-authority-readiness.mjs` actually reads
it. That document was returned to semantic scope, not deleted or treated as
current product authority. Its historical banner is unchanged.

All logs below are in `/tmp/brightpath-central-r124.99UvyI/`:

- Initial classification proof: three tests with eleven failing subcases on
  the old code, `corpus-classification-red.log`, SHA-256
  `7a0ee89087d27e613e447da237f520e6836a6b85526258e689e069e28367f887`.
- Disabling source-class precedence and the pre-fanout ownership guard failed
  twelve subcases. Restoration passed the focused group. Mutation log
  `corpus-guards-mutation.log`, SHA-256
  `94e9fda7d0b2b54eca9050455109c7f2b35c587288f2538aaabbc82125a10a82`.
- Removing the captured-source digest check made the hostile-digest test fail;
  byte-exact restoration passed. `corpus-captured-source-mutation.log`, SHA-256
  `a1f0ef0f794b5308766b8eb5f4b9f80df083d6541726cbe44194b9c6661daacb`.
- Maintenance preview failed on the original deleted-file path and passed after
  repair, preserving the Git index and rejection of a dirty qualifying source:
  `corpus-maintenance-red.log` and `corpus-maintenance-green.log`.
- Final `PYTHONDONTWRITEBYTECODE=1 python3 -m unittest` affected group: 12/12
  passed in 258.216 seconds, `corpus-twelve-final.log`, SHA-256
  `e97c1a27856c508ee2b500983f38078e1a7664549bb7db28170ff722fc78855c`.
  This includes six new classification/capture/preflight/maintenance cases,
  three generated-input/anchor cases, the rehashed-input/publication case, and
  two historical checkout/cleanup cases. The publication fixture no longer
  falsely assumes scalar rehashing can rewrite captured segment provenance;
  it proves full admission rejects substitution and separately exercises the
  first-Git-publication guard with accepted original and rejected forged input.

**A second real loop defect was repaired:** `run-round.sh` scheduled the IDs of
the original ten angle declarations even when its run plan expanded them into
more bounded source shards. Terminal dispatch then failed because task `c11`
had never executed. Scheduling now reads every task ID from the exact
SHA-256-bound run-plan bytes and validates their non-empty contiguous inventory;
the declaration-count check remains a separate preflight guard.

The new behavioral test runs the actual shell runner with an independently
calibrated fixture detector, requires expansion beyond ten declarations, and
compares every call, expected/completed task and successful receipt against the
expanded plan. Restoring the original declaration-limited scheduling reproduced
the missing `c11.receipt.json`; restoration passed. Command:
`node --test --test-name-pattern='fresh angle manifests schedule every expanded source shard' scripts/masterpiece/run-round.test.mjs`.
Raw RED `expanded-scheduler-original-behavior-red.log`, SHA-256
`b6b1acb2cd26ee1d6f270dfacb01ce3cbb8d018d696c2a6d4551d3c5ea7f41b9`;
GREEN `expanded-scheduler-restored-green.log`, SHA-256
`840d34b539ba3bb646f6594ffe4153ff54282f374ba20d89a62f411847153dc9`.
The earlier `expanded-scheduler-red.log`/`expanded-scheduler-green.log` attempts
instead failed calibration because the fixture was accidentally configured
always-zero; they are not scheduling-defect evidence. Calibration was preserved.

`update-corpus-contract --root .` successfully sealed the proposed 14,075-path
inventory after these classification repairs (14,019 semantic, 6 derived,
41 opaque, 9 historical-control); these are proposal counts, not audit credit.
Spec traceability, shell syntax and diff whitespace checks pass. A final reseal
after recording this entry is required because documentation is itself source.
No production access, deployment, database migration, Git staging or commit was
performed. The zero anchor remains absent and the repeat count remains zero.
Next: run the remaining frozen-runner regressions against the corrected
scheduler; reconcile their stale schema/task-count fixtures without weakening
the current contracts, then finish the other recorded CI failures before a
full central verification run.

## R124 anchor eligibility and Blueprint source replay — 2026-09-05

**Scope:** local maintenance under `INV-VERIFY-053` and `INV-VERIFY-027`;
no anchor, repeat credit, release claim, or production-owner action.
Raw logs below live in `/tmp/brightpath-central-r124.99UvyI/`.

The runner and dispatch writer previously treated an unanchored raw
`repeat_sweep` label as qualification-eligible, with satisfied preconditions.
The final qualification transition still required an anchor, but these earlier
claims were false. Both boundaries now require an actually validated frozen
anchor. Fresh anchor establishment remains separately eligible and does not
count as a repeat. The specification explicitly covers dispatch metadata.

- RED: `node --test --test-name-pattern='unanchored repeat labels' scripts/masterpiece/run-round.test.mjs`;
  `unanchored-eligibility-red.log`, SHA-256
  `4a6e923044c7ea362c5b46250a5ac7732669c8850462aabda0db1184d1351979`,
  failed on the actual `true` eligibility claim.
- The anchored/unanchored preservation run passed six of seven cases,
  including real fixture bootstrap/freeze/repeat, retirement rejection, and
  explicit zero-writer attestation. The remaining case was correctly rejected
  by the earlier anchored control-input cleanliness guard instead of the old
  raw-run shell guard. The test now asserts both exact earlier diagnostics and
  zero detector calls; its focused rerun passed.
  `anchor-eligibility-preservation.log`, SHA-256
  `26d6186f8cc77c9966a4e51f5701026971c419ee9c926ac75fa1f07ab92becd9`;
  `anchored-dirty-source-green.log`, SHA-256
  `1f4ab003c0b9d47438f746a20260c1c539d5a2ce79cac0aa888bb270df810962`.
- An owned hostile fixture removes only the runner anchor check. The independent
  dispatch writer rejects its false eligibility claim after the complete task
  inventory executes and publishes no terminal dispatch. Focused test passed;
  `anchor-eligibility-writer-guard.log`, SHA-256
  `a108e51d25b9d12d02a2b790bccc557a1b91f42e0e67af6db17a195de8157492`.

Six expanded-matrix preservation tests passed: recovery with retirement,
truncated-output fresh retry, quota exhaustion/fresh retry, changed tracked
brief, changed rendered prompt, and the actual concurrency ceiling. Fixtures
compare calls against the hash-bound expanded plan, not ten original lenses;
the separate scheduler test still requires actual expansion beyond ten.
`expanded-matrix-preservation.log`, SHA-256
`0a1fad1e4c10dffc36cbe508ae30542f5ff428ebf5a69a2ca37af389a55ad057`.

The next five-test replay run passed stable semantic matrices/fresh nonces,
copied prior-round evidence rejection, and prompt-injection/stale-pin rejection.
It exposed two remaining defects in separate boundaries:

1. The forged-readiness fixture parsed and reserialized the whole dispatch in
   JavaScript, rounding large integer provenance before reaching its intended
   assertion. It now changes only the exact readiness boolean in the original
   bytes, leaving contract/provenance evidence untouched.
2. Blueprint execution included explicitly reachable ignored runtime inputs,
   while its current-source receipt validator used tracked files alone. Valid
   generated inputs therefore caused a false stale-source rejection before the
   ordinary sweep. Current-source replay now includes the canonical reachable
   inventory. The runner test additionally modifies a generated file at the
   same path, requires stale-source rejection, restores its bytes and requires
   acceptance, then requires missing-source rejection after removal.

RED replay log `runner-replay-remaining.log`, SHA-256
`f5c20a6bbe8d27277455aea1500c5a17228f62cda16bb107a66321d7cb8ff028`.
The existing Python hostile Blueprint capture/source-mutation test passed after
the denominator change (one test, multiple hostile subcases):
`PYTHONDONTWRITEBYTECODE=1 python3 -m unittest scripts.masterpiece.test_control_plane.ControlPlaneTests.test_blueprint_review_replay_rejects_hostile_capture_and_source_mutations`;
`blueprint-replay-hostile-preservation.log`, SHA-256
`0a26f0d71e516dd6dc684dda582504aa8e0fb24947550ed47194766f55914fc7`.
The four-case runner repair rerun completed with all four tests passing:
unanchored eligibility, hostile runner/independent writer, fresh anchor readiness
(forgery, active writers and retirement), and generated-runtime source binding
(changed, restored and missing bytes). Command:
`node --test --test-reporter=tap --test-name-pattern='fresh anchor readiness|runner source-binds|unanchored repeat labels|dispatch writer independently' scripts/masterpiece/run-round.test.mjs`.
`runner-replay-repairs-green.log`, SHA-256
`bdea9c46dd2c54d70da3bc80d4921ad69fd8becd75476c9c43d1fbe024071baa`.

Spec traceability/selftests and all 26 lifecycle tests passed. These focused
results do not replace the full runner suite or the central battery. A read-only
god-file check still reports the owner service, M-Pesa card, and Flutter push
service above their caps; other previously recorded central failures remain
open. Corpus resealing is maintenance only and is required after these edits.
Next verification: the complete `scripts/masterpiece/run-round.test.mjs`
suite, retaining all results rather than extrapolating from these selected
tests; the other known control-plane and central failures remain next in scope.

## R124 publication, historical-matrix fixtures and two-repeat obstruction — 2026-09-05

Three previously recorded control-plane failures were reproduced against the
current implementation in `control-plane-next-three.log` (all three failed;
SHA-256 `5e5191b8e05ab620b918275c3e98e2f1aebf5409e94da14d51540fb158b4de6c`).
The corrected tests preserve their actual intended guarantees:

- Publication policy now binds each parsed publication call to its owning
  function, including multiplicity, instead of counting matching text and
  function declarations. The existing immutable destination, collision,
  manifest and mutable-output assertions remain. A same-count relocation
  mutation is independently rejected.
- The self-review-ref fixture reseals its changed source before committing the
  new review target, so the expected mismatch reaches the tracked-manifest
  authority check rather than failing the unrelated stale-corpus guard.
- The obsolete `include`-field mutation remains an explicit noncanonical-schema
  rejection test. A separate historical-matrix test proves exact reconstruction
  from committed inputs despite a changed live angle manifest, then injects a
  contradictory rebuilt contract and proves the historical validator does not
  ignore it.

Four publication/historical tests passed in
`publication-and-historical-contract-green.log`, SHA-256
`ca5c0532be1fd20c7345e238f1ffb2232c4899c2dd1a5a066ab82afd4bef184e`.
The self-review-ref test passed in `self-review-ref-current-corpus.log`, SHA-256
`b853f5a6f83e8d4052d9020f4207de5906155a8e3b9ed1d1b77c103d704429fd`.
All logs are under `/tmp/brightpath-central-r124.99UvyI/`; commands use
`PYTHONDONTWRITEBYTECODE=1 python3 -m unittest` with the named
`scripts.masterpiece.test_control_plane.ControlPlaneTests` methods.

**A real two-repeat obstruction is now reproduced, not fixed:** the atomic
advance fixture formerly copied first-round receipts and rehashed a second
dispatch. It now creates the second round through actual fresh detector
processes, calibration and task receipts, with the real round number and
explicit equal-matrix/different-nonce assertions. Both repeat qualifications
succeed, but second advancement fails while validating the first historical
qualification: `validate_historical_qualification_receipt` calls the live
`compare_repeat` path, which requires that old dispatch's HEAD and source to
match the current checkout. The legitimate first-repeat state commit makes
that requirement impossible. The first historical receipt must instead replay
its exact committed/captured source and retained evidence; new qualification
must retain the strict current-clean-source checks.

RED command:
`PYTHONDONTWRITEBYTECODE=1 python3 -m unittest scripts.masterpiece.test_control_plane.ControlPlaneTests.test_activate_and_atomic_advance_publish_exact_next_repeat`.
Despite its provisional filename, `two-real-repeat-fixture-green.log` is RED
(one error, 102.772 seconds), SHA-256
`ab0fac6e439615295b79ce6bbeb62506c138a2ca1e0eec151da212874c62416f`.
It grants no real or simulated completion credit. Production replay code is
unchanged in this entry; repair this boundary under `INV-VERIFY-053` next.
The full runner suite started before these fixture edits is still independently
running; its production control-plane inputs have not been changed mid-run.

The six runtime immutable-publication preservation tests also passed (raced
file collision, existing bytes, dangling leaf symlinks, directory collision
kinds, JSON validation before publication, and manifest validation before
directory publication). Log `publication-runtime-preservation.log`, SHA-256
`d1a3bdcaa925bbf92cc120237c5ab1078f911832e5f3bbdd16fd82aab85d59fa`.
`INV-VERIFY-053` now explicitly requires independent historical replay while
preserving current-qualification strictness; enforcement repair is still open.

The separate four-test qualification baseline finished with one failure and
three errors in `qualification-next-four.log`, SHA-256
`b84a84f028825c393e03bf9302e1fa081d3adecc79a64a9178085e091190a68f`.
It confirms the same historical-live-source defect after removing the mutable
build artifact. The other two hostile fixtures still need to admit their
intended mutation before freeze: one modifies an artifact without resealing
its corpus, another edits the anchor verification commands without maintaining
the exact canonical plan. The old copied-second-round fixture failed its stale
run-plan binding; the new fresh-process fixture above is the authoritative
reproduction of the deeper historical replay obstruction.

Immediate implementation priority after the live full runner suite terminates:
separate historical repeat replay from current source validation. Reuse the
existing frozen task-prompt/receipt validation, committed-source reconstruction,
and captured non-Git segment proofs. Preserve default current-source admission;
historical replay must bind the recorded state blob, source commit, full matrix,
calibration, task artifacts, journal, nonces and frozen anchor. Do not merely
skip the source check or relabel a copied receipt. Rerun both historical
artifact-independence and two-fresh-repeat state-machine tests, including
tampered evidence and current-source rejection preservation.

## R124 historical qualification replay repair — 2026-09-05

**Status:** implemented on the main worktree and locally regression-verified
under `INV-VERIFY-053`; not centrally closed and not real sweep credit.
The prior entry's reproduced obstruction is repaired. The real state remains
round 123, next round 124, no active anchor and zero qualifying repeats.

The full frozen-runner baseline finished before this production-code change:
54/54 tests passed in 1,224.309 seconds. Log
`/tmp/brightpath-central-r124.99UvyI/runner-full-after-anchor-repairs.log`,
SHA-256 `495956741dabad6a8341750a00da413cafebf21985a010fea2cba549313f3f61`.
This is a pre-repair baseline, not a full-suite claim for the new replay code.

Historical qualification now explicitly opts into an exact-anchor-bound replay:

- Recorded source HEAD, tree, manifest and every tracked digest must match Git;
  the full audit-input fingerprint must match the verified frozen anchor.
- Non-Git source comes from complete, hash-verified captured segments. Source
  reads for calibration, canaries and prompts use those captured bytes or
  verified regular Git blobs, never later generated or build output.
- The original canonical state is a strict JSON object in a regular blob at
  the recorded commit. The current HEAD/index/worktree cannot replace it.
- Historical matrix reconstruction, frozen question, calibration, journal,
  process receipts, fresh nonces, task artifacts, evidence digests and retained
  verification logs still replay. Historical replay does not bypass these
  checks, and a second repeat cannot reuse the first repeat's evidence.
- New/current qualification remains current-clean-source-bound. Only historical
  receipt replay selects the historical mode; no new CLI bypass was added.

The fix was developed in `/tmp/brightpath-historical-replay.j3u7SJ/` while the
full runner baseline remained live, then transferred with `apply_patch` and
verified byte-identical. The initial scratch attempt lacked the corpus template
and is not defect evidence. The next attempt exposed additional live-source
dependencies in calibration and state replay; these were repaired rather than
masking the failures. Final scratch three-test proof passed in 243.555 seconds:
`historical-replay-scratch-attempt-3.log`, SHA-256
`34b6aa6b7544b8b7f467bbb10306087c242fd523985a4b7e7dc1c986ea8824a9`.

Main-worktree verification:

- `PYTHONDONTWRITEBYTECODE=1 python3 -m unittest -v` with
  `ControlPlaneTests.test_safe_finalize_writes_and_validates_all_bound_evidence`,
  `test_activate_and_atomic_advance_publish_exact_next_repeat`,
  `test_historical_repeat_replay_binds_captured_generated_source`, and
  `test_historical_state_requires_recorded_regular_blob_not_live_state`
  (module `scripts.masterpiece.test_control_plane`): **4/4 passed**, 259.258
  seconds. This executes two fresh calibrated repeats through actual atomic
  state advancement, validates historical evidence after later live artifact/
  generated-file deletion, preserves current-source rejection, and rejects
  substituted retained evidence plus missing/non-object/symlink state blobs.
  `historical-replay-main-green.log`, SHA-256
  `8199be7049e94eca6f3a77475e214fa94d7efb0edb1dd08812ca4693d5a18601`.
- Mutation: the owned scratch copy was changed to read historical state from
  current HEAD. The state test failed on round 123 versus recorded round 122;
  restoration passed alongside both publication-policy tests (**3/3**). The
  main worktree was never mutated for this probe, and scratch/main bytes were
  compared after restoration. RED `historical-state-head-mutation-red.log`,
  SHA-256 `23b83782c60139c8729c59079f3377d2e445f3bb9d22ec1cfebbbf102edadd74`;
  GREEN `historical-state-restored-green.log`, SHA-256
  `55dacaadf119606045c5aaeffe3188f631d48aafe2d33770762b5c89d93dd9b2`.
- `node --test --test-reporter=tap --test-name-pattern='qualifying anchored run|unanchored repeat labels|fresh anchor readiness|runner source-binds|source movement during fan-out|canonical prompt replay|all-zero, token-only' scripts/masterpiece/run-round.test.mjs`:
  **7/7 passed**, 265.420 seconds. Log `runner-replay-fix-preservation.log`,
  SHA-256 `cbe8b7c31b3ca4049cd079b0d7c6360479b79e2e9141bf45b575c35c246511e7`.
- Spec traceability/selftests and all 26 lifecycle tests passed. Lifecycle log
  `historical-replay-lifecycle.log`, SHA-256
  `84d569f78db75cea17a0bb4f9826596740797830f5e71dee1e47b0084ef73222`.

Relative logs above are under `/tmp/brightpath-central-r124.99UvyI/`.
The verified control-plane bytes have SHA-256
`8a9d2f2468fa4d30dd496cec72ea34a4a131409750ba4a8ae69d0dc2afd4802c`.
Two explanatory docstrings were briefly added and removed after that test run;
the exact verified bytes were restored. No functional mutation was applied to
the main worktree during the preservation runs.

The hostile finalization fixtures were also corrected to use a new immutable
anchor path when re-freezing, preserve previous evidence, reseal an intentionally
changed artifact before exercising immutable bootstrap coverage, and avoid
rebinding the deliberately invalid old anchor during recovery. The three-test
run finished with **2 passed, 1 failed** in 394.160 seconds: recovery and the
publication race passed; the empty-artifact setup was still rejected earlier
by the lane source-origin guard. It was not a clean run. Log
`qualification-hostile-restoration-green.log` (the historical filename does not
denote success), SHA-256
`fd2bb613001f69925d8431ca158944849c04a9f000030ce04430b871f0f8eef6`.
Other known central failures, coverage, release-profile decisions and
production-owner evidence remain open.

## R124 guard-specific fixtures and product validation feedback — 2026-09-05

The preceding goal turn produced evidence changing the next action: hostile
finalization stopped at source-origin rejection, not the artifact check its
fixture claimed to exercise. This continuation repaired the fixture rather
than changing production admission. Its central command now exits successfully
while producing an empty artifact **after clean admission**. The finalizer's
required-artifact guard rejects it. The central-failure and false-green power
canary cases also pass. `control-plane-remaining-fixtures.log` records that
test passing, followed by three known stale-diagnostic fixture failures
(4 tests, 290.795 seconds, overall FAIL), SHA-256
`7b4597cbb4991c2215727d0dd9fca1a766b5d7f7eee3807df0097a257095c451`.

Under `INV-VERIFY-053` and the evidence-integrity contract, fixture repairs now
separate schema semantics, source/evidence pinning and assignment integrity:

- Noncanonical result arrays are rejected directly by the real result parser,
  with a valid positive control. A replaced artifact with a recomputed dispatch
  hash is independently rejected by the task receipt's caller pin.
- Missing assignments, duplicate task IDs and duplicate review units exercise
  their actual guards after a valid dispatch baseline. The obsolete handcrafted
  41-file dispatch was not a valid capped-shard probe; the existing rehashed
  manifest-derived plan test proves the actual 40-to-41 distinct-file boundary
  and was rerun, not removed or replaced by a weaker diagnostic assertion.
- Five focused tests passed in 125.693 seconds:
  `control-plane-schema-assignment-green.log`, SHA-256
  `79f948cc768c6e67ed270a419e79bdd4082dcca7562ac5cbb5fad8d4edc141b2`.
- An owned scratch mutation removed the result parser's closed-key guard:
  all three hidden-finding-array subcases failed. Restoration passed and the
  scratch/main control-plane bytes were compared exactly. RED
  `detector-result-schema-mutation-red.log`, SHA-256
  `2de1c95d9be32dcd28c9b3919b9219b16d7ef26e381c68a4870f47a6d2bfd735`;
  GREEN `detector-result-schema-restored-green.log`, SHA-256
  `9b090405aa59675471fb96354280591973f38b842c02c824b0fa8a9ec499fbf1`.

No production control-plane guard was changed by those fixture corrections.
Its SHA-256 remains
`8a9d2f2468fa4d30dd496cec72ea34a4a131409750ba4a8ae69d0dc2afd4802c`.
The complete Python control-plane and Node runner suites were then started;
both are still pending at this entry's creation. Their logs are
`control-plane-full-after-historical-repair.log` and
`runner-full-after-historical-repair.log`. Their fixture zeros never count as
real project sweep credit.

### Product error handling: tests must not bless a crash

`INV-TRUTH-009` was clarified before the product fix: local validation must
preserve input, expose actionable errors, prevent the mutation, and consume
the installed validator's supported issue shape. An exception in the error
formatter is not an accepted alternative outcome. Real M-Pesa form controls
proved the current handler crashed on invalid credentials. Shared validator
tests explicitly swallowed that crash; those expectations were replaced by
real invalid-value assertions, not adjusted to preserve broken behavior.

The confirmed obsolete Zod property was corrected in the M-Pesa/SMS/WhatsApp
cards, invoice/payment export and student fee search, shared validation/input
sanitization, student/course CSV import, and both affected signup paths. A
real signup test also proved the old literal `errorMap` option lost the intended
consent message; the current `error` option restores that message without
changing the requirement that consent be true. Unrelated business error arrays
and React form-state errors were not rewritten.

Evidence (all logs in `/tmp/brightpath-central-r124.99UvyI/`):

- Original M-Pesa behavior: 3 passed, 1 failed with an uncaught `TypeError`.
  `mpesa-form-preservation-baseline.log`, SHA-256
  `2ff0a4ddc3b3410651c7529828739741b821c87eb393eb493d3380c35b7aaccd`.
- Strengthened shared-validator tests against the defect: 7 failed, 11 passed.
  `zod-validation-contract-red.log`, SHA-256
  `053bc8017d3910b2cf14ae01e6e0f620a7145912592cf3b3c83ba0d85f621a53`.
- Sibling preservation: 183 tests / 13 suites passed.
  `zod-validation-sibling-preservation.log`, SHA-256
  `17b7dd71dc385359b6635a7ca7807dde6549b54f33c1e793f9fa55a77dc2ecf0`.
- Final real-boundary checks: 53 tests / 4 suites passed, including precise
  import row/error feedback and no write for invalid rows, nested validation,
  signup errors, and real M-Pesa controls. An intermediate import assertion
  used the wrong wording (`Full name` versus the schema's `Name`); it failed,
  was corrected from the schema, and is not counted as defect evidence.
  `zod-real-boundary-final-green.log`, SHA-256
  `5b7a7744259f3138e5a7e9e9aac32f13d23e7dce6898476887889d1b4bf2f104`.
- `brightpath-no-obsolete-zod-errors` was added to the canonical Semgrep rules,
  not a standalone gate. Real-engine positive and negative fixtures distinguish
  validator errors from business error arrays. All 16 rule mutation proofs
  passed: `zod-semgrep-rule-proof.log`, SHA-256
  `a51a8933c6ba8e6323a09417b8b21ef00d00e25d31f18a5086dba9ca9003eb65`.
  Live ratchet passed with 0 findings / 0 fingerprints / 0 scan errors:
  `zod-semgrep-live-ratchet.log`, SHA-256
  `75f1202f3236bb110f2124f89c3413b88ab6089c269004e07f72d649aa32dd10`.

### Structural preservation, not line compression

Under `INV-STRUCT-001/002/006`, the owner facade now consumes the existing
`CreateInstitutionDto`, `CreateSchoolDto` and `UpdateSchoolDto` types instead
of duplicating their fields. The service is 200 lines. Independent TypeScript
transpilation before/after produced identical JavaScript, SHA-256
`44fffbbb7d9852195325941de5b363872402edf5a51b4136fa4c1d673edc355b`;
`pnpm --filter backend exec tsc --noEmit -p tsconfig.build.json` passed.
This is type/emit preservation, not a new canonical backend coverage receipt.

The M-Pesa credential fields were extracted as a controlled MUI component;
the card retains validation, query state and backend mutations. All six
existing/new card tests passed after extraction, including blank-secret
preservation, edits, environment selection and the exact test request:
`mpesa-form-extraction-green.log`, SHA-256
`e2f727b6e464fd72f2644cd4969622de8fb61507b90d42883be666192c401e61`.

The unchanged no-op Flutter background-isolate policy was extracted to a
top-level `@pragma('vm:entry-point')` callback, retaining OS notification
display and foreground NestJS reconciliation. After canonical SDK then app
generation, 26 notification tests passed, including actual engine callback
identity lookup and no foreground wake from background payload data:
`flutter-notification-extraction-tests.log`, SHA-256
`3c6541e5bb3da36257ea174bf670211b882ae2dc5bde5e1c96e4680686eef5ad`.
Focused analysis subsequently found two trailing-comma information diagnostics
in the new test. Formatting alone did not fix them; explicit constructor/call
trailing commas did. The final combined SDK generation, app generation,
focused analysis and notification-test command passed: analysis reported no
issues and all 26 tests passed. `flutter-notification-final-restored-checks.log`,
SHA-256 `87181dda2d1fd6d40631a8370ffc08952842cba58c4766130ac8ad558ae03d56`.
This does not prove release-mode FCM/APNs delivery, and existing
method-signature-only tests are not behavioral evidence.

`python3 scripts/code-quality-subgates.py god-files` now passes all four
surface floors. Portal lint on every changed production validation file passes.
Full portal typechecking first identified two other current-tree diagnostics:
the student gender select's narrower callback type and an import test's use of
`.at()` outside its configured library. The callback now narrows actual string
values to the existing enum; the test uses indexed lookup with the same final
row assertion. Both were repaired without increasing the baseline. The
typecheck ratchet passed at 2825 diagnostics versus 2918, with zero new
identities: `portal-validation-typecheck-restored.log`, SHA-256
`2975f40aaf579728646d375b685b121b6f09804c6cc68c39aca055df8e379e70`.
That is a passing ratchet, not a zero-diagnostic claim. Real MUI select and
import tests also passed (26 tests); MUI reports transient initial empty-option
registration warnings, which remain visible in their raw log
`portal-real-select-preservation.log`, SHA-256
`b10817d36054d815dbbca6f3239a2a3c0944a8d4170c9f5fd25f8ac9edf93131`.

The source corpus seal is maintained only after these edits and this entry:
`python3 scripts/masterpiece/control_plane.py update-corpus-contract --root .`,
with its result retained in `corpus-seal-after-validation-repair.log`. This is
dirty-worktree maintenance, never qualifying source admission. No anchor,
qualification, live deployment, owner approval or real sweep count was created.

## R124 — current fixture bootstrap and behavioral transport evidence (2026-09-05)

This is mutable-cycle work, not a zero sweep or canonical backend receipt.
Logs below are retained in `/tmp/brightpath-central-r124.99UvyI/`. The full
Python control-plane run remains live as session `41168`; it must be polled,
not restarted because an observation window elapsed. Its production source
remains SHA-256
`8a9d2f2468fa4d30dd496cec72ea34a4a131409750ba4a8ae69d0dc2afd4802c`.

### Harness results and isolated diagnostic state

The complete Node runner suite after the historical-replay repair finished
with exit 0: 54 passed, zero failed/skipped/cancelled, 1271383.392125 ms.
`runner-full-after-historical-repair.log`, SHA-256
`bcecfbe643b6bf0d0a6b1d2ae1fc1205b9e07f44eb90e3b2bafb62cc5de4d030`.
This is real harness test evidence, not 54 real audit lanes or sweep credit.

The loop self-test's handwritten bootstrap fixture predated the mandatory
Blueprint/current bootstrap pipeline. It now constructs `PartitionFixture`
through the actual detector/calibration/Blueprint/bootstrap path, with its
legacy diagnostic inputs admitted before sealing. The remaining legacy
dispatch/qualification fixtures intentionally stay legacy: they must be
diagnosed and refused advancement, not silently upgraded into clean evidence.
`loop.py`'s `_test_state` now uses explicit independent defaults rather than
reading the engineer's live project state. No admission validator was relaxed.
This repairs verification reliability under `INV-VERIFY-014/027`.

- Ten loop diagnostic/ledger checks passed:
  `loop-selftest-modern-bootstrap.log`, SHA-256
  `b9417e5e2aed4423c789d7e143c80cdfa7465454c318cb03bce8ea5f31b43e53`.
- Four focused state/plan/root tests passed:
  `loop-selftest-state-preservation.log`, SHA-256
  `3b392123fe29e09b2931fef1abd1d5e18543dae9358ac899a07c3a8c04f3b24b`.
- An isolated in-memory mutation restoring a call to live `load()` failed the
  new isolation test with `AssertionError: read live state`:
  `loop-selftest-live-state-mutation-red.log`, SHA-256
  `eb05f94ef4be79a6db4c8da99d57af92f5d9291faf9e31e44dc0aa7322f446b6`.
  No main-worktree mutation was made.
- The complete `python3 -m unittest -v scripts.masterpiece.test_loop_learning`
  then passed all 24 tests in 121.926 seconds:
  `loop-learning-after-selftest-repair.log`, SHA-256
  `8c1aa68966489815475163bcd7483a1a7d4c4d290617db103c9843cc21e98feb`.

### Retired binding, not a weakened live contract

Under `INV-CONTRACT-007/027`, the DTO-bound inventory removes only the retired
`CreateApiKeyDto.rate_limit -> api_keys.rate_limit_per_hour` binding and changes
its floor from 86 to 85. Current API-key controller/service/OpenAPI expose
inventory and revocation, not tenant key issuance; restoring an unsupported
issuance API merely to satisfy the old inventory would violate the product
contract. No live write binding was dropped. Checker self-tests pass 12/12;
the live scan passes 85 bindings across 456 DTO files, 1660 bounded decorators
and 301 Prisma models. `dto-retired-key-binding-final.log`, SHA-256
`42476b109cdb1b699d0f82600189e1da306a0fb4050b2746b714fdbb6273e980`.

### Causal Flutter waiting

`INV-VERIFY-029` applies to the conversation event/initial-load race test. Its
100-scheduler-turn loop was a reproduced new finding, not a real deadline.
It now uses the existing monotonic `waitForCondition` helper, naming the two
causes independently, and registers controller disposal before waiting.
The assertions still require authoritative REST content and reject forged hint
content; no wait baseline, timeout contract or product behavior was weakened.

- Original live checker: exit 1, one new Flutter finding.
  `flutter-event-reconcile-wait-red.log`, SHA-256
  `57e957905b6665d7a995483eb28cb1cafaf54d3c30d14c10d4a11d0007db0ce7`.
- Detector self-test: 23 assertions; current cross-surface scan: zero findings.
  `flutter-async-wait-detector-green.log`, SHA-256
  `fa265d00f63b874d6a310a6704aead0832cb2b5887d6067d2e7b285690ed9498`.
- Canonical SDK generation then app generation, focused Flutter analysis and
  the event-reconcile/realtime tests: exit 0, no analysis issues, two tests
  passed. `flutter-event-reconcile-complete-green.log`, SHA-256
  `708759e45d6528d8576429e358da723d01cf4d271160162ab632a605df896a39`.
  This is focused preservation evidence, not full F2/F3 coverage.

### Event transport at the mounted HTTP boundary

Under `INV-VERIFY-024` and ADR-003 `RT-AC-004/007`, the former gateway test no
longer substitutes source regex absence for behavior. A Nest application mounts
the real controller, role guard, DTO pipe, event service and cursor service.
Only provider authentication and database responses are fixtures. Actual HTTP
requests prove finite JSON completion, active-role rereading followed by 403 on
revocation, 404 for the retired stream path, and 400 before querying data for
unknown credential/scope parameters and out-of-range page sizes. The service
test is accurately named role-context revalidation, not authentication proof.

The first HTTP run failed because its new database fixture omitted the
retention-watermark delegate; `events-http-transport-green.log` therefore
contains a real failed run despite its filename. Adding that delegate from the
real query boundary fixed the fixture. No production code was changed.

An external Jest setup applies the actual Nest `Sse` decorator to the loaded
controller in that test process only. The finite JSON test rejects this
mutation (HTTP 500 instead of 200): `events-http-sse-mutation-red.log`, SHA-256
`28f5176886eb9633c19328ab9b9178226397063801f4abf29225fae3ecb9c189`.
The final unmodified run, with `env -i`, `NODE_ENV=test` and the main backend
Jest configuration, passes 14 tests in two suites:
`events-http-transport-final.log`, SHA-256
`698f3bed98b812d5dedf3481768379e359f4dfe4bec3dc0164b092e15c8395c8`.
Focused ESLint and backend build typechecking also exited 0.

The source-only proof checker previously rejected this file's new debt:
`events-source-proof-baseline.log`, SHA-256
`3203c9c0361a2d97405d3cce6c37edaceb34e536979734fcf63aa2e95c6f82ad`.
It now passes without an exemption or baseline increase:
`events-source-proof-green.log`, SHA-256
`f10ca440d2dab9af1f8f7aec604f7abc66a337c44c7de11504d9b485dd6bece9`.
This does not prove credential intake, complete lifecycle authorization,
cross-instance database delivery, applied migrations or release readiness.
Those require their separate authoritative evidence; B3/B4 remain outstanding.

## R124 — central-gate inventory reconciliation (2026-09-05)

The previously live control-plane session `41168` finished with exit 0:
`python3 -m unittest -v scripts.masterpiece.test_control_plane` passed all 114
tests in 2894.349 seconds. Raw log
`/tmp/brightpath-central-r124.99UvyI/control-plane-full-after-historical-repair.log`,
SHA-256 `3b8fd0f01b67c72cd1526859f7351486b5341107440fc2272fdd6382ff98925c`.
This supersedes the earlier live-status entry, not the requirement for a
subsequent canonical integrated battery. It grants no real anchor or repeat.
All further log names below are relative to the same temporary evidence root.

### Browser resolved-error inventory: 106 to 86

The actual AST detector was applied to both HEAD and current bytes of all 118
changed admitted browser production files. Those files contain 55 relevant
calls at HEAD and 35 now: an exact net reduction of 20, accounting for the
whole live-floor difference. Current replacements/retirements were inspected:

| Changed boundary | Direct calls removed | Current disposition |
| --- | ---: | --- |
| `ReceiptGenerator.tsx`, `edgeFunctionService.ts` | 2 | Already-deleted legacy component/general Edge adapter; no production imports remain |
| `AttendanceReportCard.tsx`, `ClassReportCard.tsx` | 2 | NestJS report-dataset operations |
| `useRealtimeEvents.ts` | 1 | Shared durable backend feed, no session-derived query credential |
| `AnalyticsService.ts` | 2 | NestJS onboarding event; configured product-analytics adapter |
| `lib/auth/passkey.ts` | 5 | NestJS ceremonies and exact verification retry helper; transitional Auth OTP call remains counted |
| `timetable-generator/generator.ts` | 2 | One NestJS entries-replacement operation |
| Analytics and parent report-card generators | 2 | Canonical report-card PDF operation |
| Group-organization, group-schools, standalone onboarding | 4 | Canonical setup/school operations and shared Auth context |

This is inventory reconciliation under `INV-CONC-005`, not proof of every
replacement's product/security semantics. In particular, the remaining direct
browser Auth is still a release non-conformance, not approved by this gate.
The supported guarded `--update` path alone rederived the call floor. The
source-file floor increased from 2878 to 2901; marketing remains 22. Both
surfaces have zero unchecked/unknown sites and the method-inventory digest is
unchanged. No detector skip or debt identity was added.

- Before evidence JSON, FAIL only for 86 < 106 calls:
  `browser-call-retirement-before.json`, SHA-256
  `584fa83b72adf104d3f9be343720c5f373f74c5aabea112e9cf906b88ae1fab6`.
- After evidence JSON, PASS:
  `browser-call-retirement-after.json`, SHA-256
  `267248a222d8c3c3cea43403ddefd3fe80edcbad5492464e05e15ec28921fa32`.
- Final self-test and live scan passed:
  `browser-call-retirement-final.log`, SHA-256
  `33640f06afafdc14845cdb59cb7347618e3ca273db5dba2d8f8db1a39d994e28`.

### Reviewed Edge workflow semantics

`INV-VERIFY-057` requires the locked least-privilege wrapper. The existing
workflow diff replaced all three direct unrestricted Edge invocations with
that wrapper and added its hostile test suite to the local mirror. Review
found the dedicated Edge job still selecting `v2.x`, although the wrapper
rejects anything except `.deno-version` (2.9.0). Both installer jobs now pin
`v2.9.0`. Their exact semantic digests were updated only after this review;
full-suite exit, ignored-test and test-floor enforcement were preserved.

The clause also contradicted the existing isolated temporary-file boundary by
prohibiting every write. It now explicitly permits only the runner-created
private test directory with exit cleanup, retaining the prohibition on host
or repository writes and runtime network/subprocess/FFI/system access. This
permits bounded temporary-file fixtures, not ambient application access.

- Prior workflow guard rejected both changed jobs:
  `workflow-guards-current-red.log`, SHA-256
  `8f434b9fc2391b4d473591f02a72eb42a0ec27b4d65995cb6385c66b6c51d812`.
- Four wrapper tests passed, including a wrong-version executable rejected
  before its test command executes:
  `edge-runner-version-proof.log`, SHA-256
  `3727c8f9a64abeee91b34a1e2e1fecc60493f699dfbba64d8e8fd398760dad23`.
- Real canonical wrapper execution of `_shared/constant-time_test.ts` passed
  all five tests with frozen dependencies and the empty application environment:
  `edge-runner-real-deno-green.log`, SHA-256
  `e61b463fc0442ff5b125c598e502086c5d05c2907de2306211f8e7a35f73d91d`.
- Full workflow guards passed (39 files; seven comprehensive fail/pass cases):
  `workflow-guards-edge-pin-green.log`, SHA-256
  `34f9d6b36a5c54e603de4bcad2256a4814cd307e740f09f32edbddb20b8d7fdc`.

### OpenAPI response inventory: fourteen stale entries

Under `INV-CONTRACT-023/027`, eleven entries refer to already-retired routes:
event stats/stream, bank transactions/sync, enrollment-batch creation, platform
deployments, maintenance read/write, rate-limit read/update and API-key write.
Three owner organization-school/principal operations still exist under the
extracted controller and now publish concrete response DTOs; they were not
removed to evade the scanner. The supported shrink-only update removed only
these fourteen stale identities from the pre-turn baseline.

- Independent deterministic export matched `backend/openapi.json`:
  `openapi-retirement-freshness.log`, SHA-256
  `08165c974e533136f5dd13ae092c6f2479b6753b3da899c0ac5a89f1c8a6df65`.
- Main-config backend focused controller coverage passed 88 tests / six suites:
  `openapi-retirement-controller-proof.log`, SHA-256
  `7107f105c32cd7cb4e249e5b9234a09b8d14e94f4f91fa5ef696ae2139af9ba2`.
- All five OpenAPI ratchet hostile tests passed:
  `openapi-response-ratchet-proof.log`, SHA-256
  `5dd23000779b9d125e2695df834c122777c63c1301bb27e4225eca8ef90001bb`.
- Final self-test/live gate passed over 1728 operations and 1713 success
  responses, with **1588 remaining schema omissions**, not zero API debt:
  `openapi-response-retirement-final.log`, SHA-256
  `c27f379e4d40e9c0810088dbaa41ddfaaf428d6333018709c9337ba104446b05`.

Spec traceability passed all 30 self-tests and the live scan: 238 clauses,
66 gates, 24 UNENFORCED unchanged, zero non-falsifiable clauses. Thirteen
generated `.pyc` files were moved from the two inspected `scripts/**/__pycache__`
directories into `/tmp/brightpath-python-cache-retirement.sew3Eg/` for recovery;
none was deleted. The ignored `scripts/` inventory is now empty. Corpus sealing
follows this record. The next central work must still satisfy backend B3/B4
and the complete local CI mirror; these focused checks cannot replace them.

## R124 — canonical backend result and real-signature passkey coverage (2026-09-05)

The canonical backend run in session `72574` is terminal, exit 1. Docker was
verified first and the source remained unchanged during execution. All 1711
suites and 24628 tests passed, but the unchanged 99/99/99/81 floors correctly
rejected statements 98.68% (68629/69541), lines 98.99% (62635/63269) and
functions 98.92% (11697/11824); branches were 84.54% (40678/48113).
The chained receipt check did not run because `run` failed. No current PASS
receipt or central qualification is claimed. Raw evidence:
`/tmp/brightpath-central-r124.99UvyI/backend-after-harness-and-inventory-repair.log`,
SHA-256 `f1d021a9ec383ac2bcadad6e784dfe7a6596a90d6a59ac4dbe74eb69d7d7bb24`.
All further log names below are relative to the same evidence root.

The full lint check independently found two owner-facade formatting errors:
`backend-lint-after-central-inventory.log`, SHA-256
`c3052a790cbab1837ed8be895ae2b4b440a64726ed60ef644c2f5bfcf1dff61a`.
Canonical formatting fixed them; no owner behavior or coverage floor changed.

### What was missing and what now proves it

The fresh coverage identified a real verification gap: cryptographic
verification had genuine ES256 fixtures, but successful registration and
authentication did not exercise the facade through credential/counter writes,
the durable receipt state machine, principal revalidation and provider grant
issuance. Under `INV-SEC-014/015` and the existing idempotent ceremony contract,
`passkey-ceremony-commit.spec.ts` now exercises that complete orchestration with
real signatures, real verification and real AES-GCM encryption. Database
responses and provider issuance are explicit fixtures; transaction callbacks
run, but PostgreSQL rollback/locking and provider redemption are NOT proved.

The existing independent authenticator encoders/signers were extracted into
`backend/test/support/passkey-authenticator-fixture.ts`, retaining all original
cryptographic acceptance/rejection tests. A formerly invalid root
`node:crypto` type import was exposed by moving the helper into a typechecked
location; the fixture now uses the actual overloaded WebCrypto return type
without a cast. No cryptographic production implementation was changed.

New checks cover exact registration and grant receipt replay; scoped counter
and ceremony compare-and-set failures; revocation and principal-read outages;
malformed assertions; registration uniqueness/write errors; changed or expired
locked state; a credential removed after completion; missing receipt ciphertext;
and provider rejection, missing token, resolved error and lost completion
ownership. Option issuance rejects missing/ambiguous identifiers and inactive
tenants without exposing their credentials. Stored-key checks independently
decode canonical COSE and legacy attestation, reject unsupported encodings,
preserve non-Latin labels, bind operation digests, and separate keyed identifier
namespaces. RP tests reject incomplete, query/fragment and unsupported-protocol
configuration even outside production.

- Final seven-suite run: 73 tests passed, no failures or skips, after the
  isolated mutation was removed from execution:
  `passkey-final-restored.log`, SHA-256
  `60a6e468502358078bf6ac2da0716632d376608f0020fcd7f2566cc4f7393d02`.
- Mutation proof: an external Jest transformer changes exactly
  `if (result.error || !tokenHash)` to `if (!tokenHash)` in the loaded helper.
  Main source remains untouched. The resolved-error test fails by receiving a
  grant instead of a rejection; 32 preservation tests still pass:
  `passkey-final-provider-mutation-red.log`, SHA-256
  `4924df82128459a4bad86dcb3400fa047895e928f5809d587e829d38bb13dbad`.
- Focused seven-file production denominator (`auth/passkey*.helper.ts` and
  `auth/passkey.service.ts`), with the original thresholds unchanged: 99.42%
  statements (343/345), 99.39% lines (331/333), 100% functions (56/56), 93.43%
  branches (242/259); all 73 tests pass and the coverage command exits 0.
  `passkey-final-adverse-coverage.log`, SHA-256
  `47bf9572785f327824bd0c99f4a6aa3b10bc0177ae88c17c06dfa7de44d75569`.
  Earlier focused coverage runs failed their unchanged floors and are retained
  as `passkey-real-commit-focused-coverage.log` and
  `passkey-real-commit-race-coverage.log`; neither is a passing coverage claim.
- Full backend lint passed after owner/fixture formatting and type repair:
  `backend-lint-after-passkey-proof.log`, SHA-256
  `80b12ee12495b273c1fd51caae115ee50a4b78e86d513b4109293f76ed6d194c`.
  The last eight added adverse cases separately passed zero-warning ESLint.
  Backend build typechecking, source-proof ratchet, god-file caps and spec
  traceability also passed their scoped checks.

The focused comparison covers 110 additional passkey statements relative to
the last canonical run. It is diagnostic evidence for the next work item,
not a reconstructed full-backend percentage or receipt. Remaining import and
other backend coverage gaps must be addressed before another canonical B3/B4
and full CI mirror. No zero anchor, repeat credit or production-owner action
was created. Corpus sealing follows this record.

## R124 — import admission, authority and recovery evidence (2026-09-05)

**Classification:** verification gaps under `INV-CONC-036`, not new product
scope. The intended outcome is a roster import that preserves actor/school
authority, gives actionable validation failures, and never lies about partial
effects or cancellation. The clause already requires those outcomes; no
normative acceptance criterion or coverage threshold was weakened. The new
preflight suite is added to the clause's enforcement citations.

The last canonical B3 remains failed on aggregate coverage. This work adds
behavioral evidence; it is not a new B3/B4 receipt, zero anchor, repeat credit,
migration application to a managed environment, or production-readiness claim.
No production implementation was changed in this slice.

### Tests and scope

- Service tests exercise all four job operations after school access revocation,
  owned-job error pagination, truthful cancellation-request status, safe status
  projection, retry without request-time row effects, and bounded school options.
- Store tests exercise tenant/actor ownership, raw-intent replay conflicts,
  active-slot uniqueness, terminal cancellation, retained retry cursors,
  write/read failures, and truthful paged error totals. Raw SQL parameter tests
  check driver-bound scope and bounded diagnostics; they do not by themselves
  prove SQL semantics.
- Preflight and validation tests exercise missing identity, staff batch limits,
  inactive/non-operational schools, school-specific grant authority, role-read
  outages, strict/impossible/future dates, unsupported student fields, complete
  batch rejection, stable source rows, warning truncation and omitted unknown
  columns. Real DTO validation and role-ceiling helpers run against explicit
  database fixtures.
- One initial test incorrectly called `owner` a valid staff role. Actual DTO
  validation disproved the fixture. The test now checks a valid higher-authority
  `principal` grant, and a separate test asserts that `owner` is invalid input
  with no executable prepared rows. The failed first output is retained as
  `import-preflight-first.log`; production code was not changed to satisfy that
  mistaken assumption.
- The actual PostgreSQL import suite now checks both started/not-started
  cancellation failure transitions and stale-owner defer/fail attempts after a
  new claim. Its independently enforced case floor rises from 8 to 11. These
  tests run the actual coordinator/store and migration with a deliberately
  simulated downstream effect table, not the complete student/staff effect path.

### Retained evidence

All logs below are in `/tmp/brightpath-central-r124.99UvyI/`.

- `bash scripts/run-r124-finance-postgres-regression.sh`: all seven isolated
  PostgreSQL groups passed, respectively 1, 9, 8, 11, 2, 11 and 21 cases (63
  total). `import-recovery-postgres-expanded.log`, SHA-256
  `6f7dde0dd5710eda3d2f2bc7ef70d7dc10c68b1e4c6ccc95f5ed2d2cd1c41a45`.
  This is disposable local PostgreSQL 17 evidence, not managed Supabase proof.
- Mutation proof: an external Jest transformer removes exactly the four
  current-school guards from the loaded `BulkImportJobService`. All four new
  revoked-access tests fail by receiving a result instead of a rejection; the
  other 12 service tests pass. Main source is untouched.
  `import-school-scope-mutation-red.log`, SHA-256
  `c3ca8f913e3b5a0c9b15373656d54f0fd66b606803747819606f5af2418dc126`.
- Ordinary restored run of the service/store suites: 41 tests passed.
  `import-school-scope-restored-green.log`, SHA-256
  `a3d0efdbda8e46e9495f02f4fb35bb4f2fbe92e47b593a6b46afac45ac04c3ed`.
- Final run from `backend`, with cleared application environment:
  `env -i PATH="$PATH" NODE_ENV=test node node_modules/jest/bin/jest.js
  --runInBand --testPathPatterns='src/import/.*spec.ts$' --coverage
  --collectCoverageFrom='import/bulk-import-job.service.ts'
  --collectCoverageFrom='import/bulk-import-job.store.ts'
  --collectCoverageFrom='import/bulk-import-preflight.helper.ts'
  --collectCoverageFrom='import/bulk-import-validation.helper.ts'
  --coverageDirectory=/tmp/brightpath-central-r124.99UvyI/import-final-focused-coverage
  --coverageReporters=json --coverageReporters=json-summary --coverageReporters=text`:
  191 tests across 19 suites passed; four-file coverage is 100% statements
  (264/264), lines (246/246), functions (53/53), and 91.53% branches (227/248).
  The existing 99/99/99/81 thresholds were retained. In this environment the
  PostgreSQL integration file checks explicit-database admission only; its 11
  actual SQL cases are the separately enforced run above.
  `import-final-focused-coverage.log`, SHA-256
  `166537de4e8640f9b57831a004f8bef9a7aa042d46ce655e8e16108ee267e8a2`.
- Changed specs pass zero-warning ESLint; backend build typechecking and the
  cross-surface behavioral-source-proof selftests/ratchet pass. The pnpm
  workspace-configuration warning remains visible, not suppressed.

The focused four-file comparison covers 50 previously uncovered import
statements. Together with the prior passkey work this guides the next canonical
run; it is not a reconstructed global coverage claim. Aggregate B3/B4 and the
full CI mirror remain outstanding. Production observation, recovery ownership
and managed migration/release evidence remain open under the existing import
contract. Corpus sealing follows this record; the clean-repeat count is still
0/2.

## R124 — payment uncertainty and generated finance schemas (2026-09-05)

**Classification:** verification gaps under `INV-CONC-002`, `INV-MONEY-002/004`
and `INV-CONTRACT-004`. No production code, provider request, database migration,
or acceptance threshold changed. The existing exact-money clause named only
integer minor units despite its established Decimal-based tests and arithmetic.
Its parenthetical now explicitly permits arbitrary-precision decimals too;
the prohibition on float arithmetic remains unchanged. This reconciles the
specification with the intended exactness guarantee, not with a rounded result.

Five subscription suites now cover malformed/ambiguous provider response bodies,
OAuth failure before dispatch, uncertain intent recovery, failed cancellation
reconciliation, provider amount bounds, unavailable/occupied invoices, and
exact-scope handoff/retirement acknowledgement. Existing reservations are never
released merely because a retry or recovery failed. The lifecycle tests check
the same stored callback alias and rejection of malformed/contradictory aliases.
Provider transport, reservation responses and database delegates are fixtures;
this proves orchestration and response classification, not live Stripe/Daraja
behavior, webhook delivery, or transactional rollback.

The schema suite runs actual Nest Swagger generation with concrete response
roots and recursively checks their nested array references, exact-money string
patterns and required bounded pagination metadata. Existing controller-binding
suites remain separate. This is stronger than merely checking DTO decorators,
but does not claim complete API coverage or runtime response conformance. The
initial new test guessed a `PaymentListPageItemDto` that does not exist; the
declared list contract correctly reuses `PaymentExportPageItemDto`. The expected
reference was corrected after inspecting that declaration; no extra duplicate
production model was invented. The failed output remains available.

Decimal tests reject malformed and non-finite numeric data rather than silently
publishing zero; accepted exact values retain cents above the safe integer
range. Null aggregates preserve the documented zero identity.

### Evidence before the next canonical run

Logs are in `/tmp/brightpath-central-r124.99UvyI/`.

- Five subscription suites: 89 tests passed; the five production files cover
  281/281 statements, 260/260 lines, 33/33 functions and 235/247 branches
  (95.14%). Original thresholds retained.
  `payment-final-focused-coverage.log`, SHA-256
  `f6c5794d4f390820af4e92775f62fa93f420998f1459d6351df88427e78d71fa`.
- Isolated mutation removes the exact retirement-count guard from the loaded
  lifecycle helper, without writing main source. The new lost-retirement test
  fails by resolving instead of rejecting, while 11 preservation tests pass.
  `payment-retirement-mutation-red.log`, SHA-256
  `76ea918ef9ec808dbd6eee82fb5e1c65cbc2ccee495ce494f1ee94e003cb6b8d`.
  The restored ordinary run passes all 12:
  `payment-retirement-restored-green.log`, SHA-256
  `2f77bd9aa39900bf996afc37cc1f10290a2c134d0cc23b85df67cf1547a785d8`.
- Six schema/decimal/controller/analytics suites: 186 tests passed; the five
  selected production files cover 351/351 statements, 339/339 lines, 30/30
  functions, and 65/67 branches (97.01%).
  `finance-schema-final-focused-coverage.log`, SHA-256
  `4b39d78fdc61d28fa89b3c2209c196c03e033e7ddc59f886d2ec29d5c2cea5a9`.
  The earlier focused run omitted the existing analytics-service suite and
  failed its original coverage floors; it is retained as
  `finance-schema-focused-coverage.log`, not represented as passing.
- Changed specs passed zero-warning ESLint. Full backend lint, corpus sealing,
  then canonical B3 followed by B4 are the next central checks. Their outcomes
  must be read from the actual run/receipt, not inferred from this entry.

The scoped comparison identifies 58 additional finance statements beyond the
prior canonical run. With the earlier passkey/import work, there is now enough
new evidence to warrant rerunning canonical B3. This is a diagnostic scheduling
decision, not a substituted or merged global percentage. The real sweep count
remains 0/2; no anchor or release action is authorized by these focused checks.

## R124 — Verification gate corrections and real PostgreSQL retry-clock evidence (2026-09-05)

**Status: locally exercised changes; central verification pending, not CLOSED.**
Clauses: INV-CONTRACT-008, INV-VERIFY-001/007/008/011/014/024,
INV-CONC-036. No new clause identifier, weaker threshold, production migration,
deployment, approval, or clean-sweep credit is introduced.

The initial full CI run (session 39672) failed pending fixture labels and the
reachability inventory. Its source was held unchanged while bounded corrections
were prepared outside the repository. At 2026-09-05 13:57:37 UTC the run was
explicitly demoted to diagnostic-only so an already-failed run would not block
local fixes. It remains running without restart. Later results are mixed-tree
diagnostics, never exact-tree acceptance. Its Python harness section reported
158 passing tests against its 143 floor; this is harness-fixture evidence, not
blueprint approval or a real zero sweep. The prior backend B3 receipt is now
STALE, as confirmed by B4, and must be replaced after the corrected tree settles.

Changes and independent boundary evidence:

- The applied-schema checker recognizes literal PostgreSQL `query()` SQL and
  syntax-resolved immutable/conditional Jest aliases. Genuine references and
  labels remain required; comments, string decoys, unrelated imports, and
  shadowed/non-Jest bindings cannot satisfy them. Twenty-four selftests pass;
  removing driver-call recognition or alias resolution separately produced RED,
  and restoring each produced GREEN in an isolated copy. A real installed Jest
  reporter probe confirmed the conditional suite label appears in the report.
- The real import PostgreSQL fixture retains its existing `describePg` alias
  and pending-job disclosure. Only the unexercised row-effect-table coverage
  claim was removed. Coordinator/store proof still does not claim downstream
  student/staff effect coverage.
- Flutter CI, Android CI, iOS CI and the local mirror now enforce F1's zero
  errors/warnings/infos contract. Executable clean/severity/crash probes and six
  hostile shell/flag mutations cover all four bindings. The old four commands
  failed the new probes; corrected commands and existing workflow guards pass.
  Real Flutter confirmed an information diagnostic exits 1 normally and 0 with
  the removed flag. The real app, after SDK-then-app generation, reports No
  issues found. Generated legacy SDK policy is not silently conflated with F1.
- Supported reachability regeneration added exactly
  `apps/flutter/lib/core/notifications/push_background_handler.dart`, removed
  no path, and passes the exact current-tree check.
- Re-running the real PostgreSQL suite then exposed retry scheduling that mixed
  an application timestamp with database-clock eligibility. Two deterministic
  one-hour positive/negative host-skew tests were RED before correction.
  Retry now writes its eligibility and update timestamp using PostgreSQL `now()`
  while preserving tenant/actor/status predicates, row intent and cursor.
- A real competing-import constraint test exposed Prisma 7.9.1's actual raw
  error contract: P2010 with driverAdapterError.cause.originalCode=23505 and
  kind=UniqueConstraintViolation. The initial flat-meta fixture did not represent
  that contract and its real database test was RED. Handling and unit fixtures
  now cover the observed contract and preserve unrelated errors unchanged.

Retained evidence root: `/tmp/brightpath-r124-pending-proof.MeXvL0/`.

- `postgres-after-corrections.log`: original cancellation recovery failure,
  SHA-256 `b3b6f3888d9fd70460a423d955fdd9eccaf62af500e384d455d17e8f195d6f0d`.
- `postgres-clock-skew-red.log`: two clock-skew failures, eleven preservation
  cases passing, SHA-256
  `5ca828e6b7719fe983e76c48361954a324b3d43a4bb960ba7a9dfb9faa157960`.
- `postgres-retry-race-contract-red.log`: actual adapter mismatch, thirteen
  other cases passing, SHA-256
  `7ec2bbf02ec4249e913e8e300bd24d5ed261669aaa10d48514030e0759ddfe05`.
- `postgres-final-clock-race-green.log`: all seven real PostgreSQL groups pass,
  66 tests total (1 + 9 + 8 + 14 + 2 + 11 + 21), SHA-256
  `b105ba01cb195068c701aa02f2075ecbed7ba73b305a1cbc1ab4abb072a4de22`.
  The import proof floor increased from 11 to 14. Disposable proof databases
  were owned and cleaned by the runner; no managed schema was changed.
- `import-store-final-clock-race.log`: two store suites, 38 tests pass,
  SHA-256 `1b4cca865a7a1ab9658af399cdd5f6e9e6f6b52b620e44db3fe3ccc3c50ea313`.
- Backend build typecheck and full zero-warning lint pass after the clock/error
  correction; see `backend-final-clock-lint.log` for lint output.

**Open sibling work before declaring the clock family resolved:** `claimOne`
still derives lease expiry from the host clock, and the processor's eligible
backlog count uses a host timestamp although claim eligibility uses database
time. These need independent skew proofs and correction, not an exemption or a
sleep-based test repair. Finish that bounded work, reseal the changed corpus,
run fresh B3/B4, inspect the original CI's terminal diagnostics, and then run one
fresh complete CI mirror. Blueprint reconciliation, required owner decisions,
R122 publication/roll-forward and the real zero-anchor/repeats remain open.

### R124 follow-through — import clock siblings and schema-loader integration

The preceding clock-family follow-up is now implemented and locally exercised,
but central verification is still pending. INV-CONC-036 now explicitly binds
lease age and eligible-backlog reporting to the database clock, and invocation
budgets to monotonic elapsed time. Cancellation/reconciliation and ownership
rules are unchanged.

- Eight PostgreSQL skew cases crossed positive/negative one-hour host offsets
  with fresh/expired leases and ready/delayed jobs. Before correction, four
  cases failed and eighteen preservation cases passed: an ahead host stole a
  fresh lease, a behind host missed an expired lease, and backlog counts were
  wrong in both directions. `postgres-sibling-clocks-red.log`, SHA-256
  `2ff550d6f05a344f7114a7e40ddc76b3dabe96bcf34a46c584a7828709633753`.
- `claimOne` now uses database `now() - interval '15 minutes'`. The processor
  obtains both backlog classes from one database-clock aggregate snapshot and
  rejects missing, malformed, negative or numerically unsafe measurements
  instead of manufacturing a successful zero.
- Forward/backward wall-clock corrections during a drain independently failed
  the previous budget logic (two RED, twenty-one preservation passes):
  `import-monotonic-red.log`, SHA-256
  `1808f2a7da05cb46f4c9b70ad41626393a9ac82da42c972f84a8f1c8a41a95b5`.
  The worker now uses `performance.now()` for elapsed-time limits.
- Four additional real PostgreSQL cases remove the required table or column
  and invoke the actual claim/backlog boundary. All preserve the named
  PendingMigrationException rather than turning an absent schema into zero
  work or a generic success.
- Final PostgreSQL runner: all seven groups pass, 78 tests total
  (1 + 9 + 8 + 26 + 2 + 11 + 21). The import floor increased to 26.
  `postgres-final-all-clocks-green.log`, SHA-256
  `cfc8090bbd47f52162c79bea8835eb17c7d3951fe50b0cfccc44b7c6ee8e7bf6`.
- Final focused store/lease/processor run: three suites, 61 tests pass.
  `import-final-sibling-clocks-green.log`, SHA-256
  `55ae62e3a93bcc8b7dac7afa3c2583a75537591a75585b51fed8b00c853eabf4`.
  An intermediate test-table formatting/BigInt-title mistake and an ESLint
  formatting error were corrected in the tests, not hidden or called passing.
- Gate 52's data-URL parser loader initially failed on gate 43's new TypeScript
  dependency. It now resolves that package through the installed module
  resolver before importing the inert parser. Its 35 selftests and actual
  full-corpus scan pass with zero new pending-schema debt. The import failure
  was an integration defect introduced by the parser change, not a reason to
  weaken either schema gate.
- On-disk CI shell syntax, backend build typecheck, zero-warning backend lint,
  file caps, clause/gate traceability, and the remaining static gates pass.

Original CI session 39672 is terminal with exit 2. After its 158 Python and
54 Node harness tests, it encountered a shell read/syntax failure while the
running script had been edited. The current on-disk script passes `bash -n`.
This mixed-tree run remains rejected in full, as declared before editing.
Operational lesson: never mutate an actively interpreted verification script
and expect its remaining execution to be coherent; use an immutable snapshot
for diagnostic concurrency or wait to edit that script. Do not reuse its
partial result as current B5 evidence. The next verification is a fresh corpus
binding, canonical B3/B4, then one full CI run on the unchanged corrected tree.

### R124 — central clock verification and initial Blueprint classification

Fresh canonical B3/B4 completed successfully before the specification publication
below: 1,716 suites and 24,832 tests, with coverage 99.00% statements, 99.30%
lines, 99.24% functions and 84.89% branches. It bound HEAD
`1906d120d317b0ad9e0271e5b0ea7b8a270131cb` and tracked state
`95740dc924b5c6313e5733d3a0db385f529f9d159a7b314206f93f201d5e6654`.
The raw log is
`/tmp/brightpath-r124-pending-proof.MeXvL0/canonical-after-clock-fixes.log`,
SHA-256 `7d0999b5020b6093bf39f1f074605ac0a767924171e5a786c43edfa01b60e278`.
These are historical exact-tree results after later tracked edits, not a claim
that the current receipt remains valid.

The following complete local CI process (session 33183) is terminal with exit 1.
Its only reported failing gate was 14b: an ignored `scripts/__pycache__/`
directory, containing only `shrink_only_ratchet.cpython-314.pyc`, existed before
the run. The directory was not tracked and was moved intact to
`/tmp/brightpath-r124-pending-proof.MeXvL0/quarantined-scripts-pycache/`.
The exact gate 14 source block subsequently passed both halves in a fresh bash
process; no ignore rule or check was weakened. That isolated result does not
retroactively repair the failed aggregate.

- Complete CI log: `ci-local-after-all-clock-fixes.log` under the same evidence
  directory, SHA-256
  `2878b551aa37789273ddbc0ccaf85366e40effbd631b855535dc05c2cf897a4a`.
- Gate 14 recheck: `gate14-after-cache-quarantine.log`, SHA-256
  `cc4db6cf58cce62fe3cb1a3a146b39d1c9e9425faada369e4f269c57f1cb7f00`.
- Portal unit aggregate passed 22,807 tests across three isolated shards;
  marketing type/lint/build and 10 contract plus 18 browser tests passed.
  Portal browser evidence remains explicitly partial: 59 local passes and
  45 NOT VERIFIED skips in its 104-test report, not 104 executed passes.
- Real PostgreSQL import proof passed 26/26 and the broader finance/authority
  proof groups passed their separate floors. Schema-dependency gates and the
  exact 5,414-file reachability denominator passed.
- Audit-harness fixtures passed 158 Python tests and 54 Node run-round tests.
  These test harness behavior and never constitute product clean sweeps.

During that process, Blueprint classification was prepared outside the worktree.
Only after its terminal result were the preamble and chapters 1–9 published to
the canonical reconciliation ledger/manifest: 280 nonterminal candidates,
456 total spans and 17 still-unclassified segments. BP-CAND-0097 retains the
revocation/download-boundary ambiguity and its invitation/role siblings;
BP-CAND-0148 retains the factor-ownership wording conflict. Both are spec
precision issues awaiting resolution, not newly proven runtime defects.
Historical March architecture topics are now labeled historical rather than
misrepresented as exact spans in the rewritten Blueprint.

`PYTHONDONTWRITEBYTECODE=1 python3 scripts/masterpiece/blueprint_reconciliation.py
--root /Users/milto/Projects/BrightPath --structure` passes on the published
manifest. The same command with `--anchor` correctly fails because reconciliation
remains INCOMPLETE. The existing 23 reconciliation unit tests also pass:
`blueprint-reconciliation-after-publication-tests.log`, SHA-256
`581f7a180bcc2d5baf318d4639d1618d2e9c23db51f234bf4b91259910aa4adc`.
No accepted requirement, owner approval, independent semantic review, deployment,
R122 roll-forward, zero anchor or qualifying repeat was manufactured.

Do not restart the expensive aggregate for every documentation increment.
Continue the remaining Blueprint classification/traceability and resolve the
material decisions, then reseal and centrally verify the intended final batch.
Keep Python-dependent diagnostics bytecode-free and run gate 14 preflight before
the next aggregate. The source freeze for session 33183 is over; the goal and
all genuine convergence prerequisites remain open.

#### R124 Blueprint extension — communication and offline contracts

The published reconciliation now reaches the preamble and chapters 1–11:
332 nonterminal candidates, 531 spans and 15 unclassified segments. It preserves
every previously published classified span and candidate's prior source/rationale
prefix; only previously unclassified sections and additional occurrences of
existing candidates were admitted. The two wording conflicts remain open.

Canonical structural validation and the existing 23 reconciliation unit tests
pass. Scratch hostile proposals still reject byte gaps, stale span hashes,
hidden normative mappings and unsupported acceptance; anchor mode rejects the
incomplete ledger. Evidence under `/tmp/brightpath-r124-pending-proof.MeXvL0/`:

- `blueprint-published-chapters-1-11-structure.log`, SHA-256
  `15120e08ccb423b7214eb2824dbee5351f946f5a5cfe83af5c247717edd74b7b`;
- `blueprint-published-chapters-1-11-mutations.log`, SHA-256
  `d5d744f7e45af1c1529a84b0747f5465c7b9fc7d5af89e6fbb6e631eaffcc742`;
- `blueprint-reconciliation-chapters-1-11-tests.log` records 23 tests and OK.

Published manifest file SHA-256:
`09fd273d47da18950c1e7f30c19b0f2e40d0b14aa80ef07dc69405de30c6a022`.
This is classification preparation, not semantic approval, implementation
conformance, a fresh central verification run or sweep credit.

#### R124 Blueprint draft.2 — source revision and country-profile preparation

Blueprint draft.2 clarifies the three revocation summaries to distinguish new
NestJS-authorized work from already-issued byte authority under
`API-FILE-AC-004`, preserving prior-effect reconciliation and immutable audit.
Section 4.10 now scopes Supabase ownership to configured provider controls,
without deciding the pending section 4.8 factor-authority choice. This is an
editorial correction, not newly proved runtime behavior or security approval.

The bounded source-revision transformation verified that only version/date and
the four intended wording blocks changed. It preserved all published span
classifications and candidate IDs, recomputed source/segment/span/statement
hashes, and moved only BP-CAND-0097 and BP-CAND-0148 from CONFLICT to nonterminal
CANDIDATE. Restoration of each block and an unrelated source edit were rejected.
Archived preimages and the executable transformation remain under
`/tmp/brightpath-r124-pending-proof.MeXvL0/`. A malformed scratch preparation
field was corrected before publication; canonical validators were not weakened.

The unchanged additive generator then admitted chapter 12, preserving the
existing classified prefix. Current preparation covers lines 1–2771, bytes
0–159507: 356 nonterminal candidates, 572 spans and 14 unclassified segments.
It distinguishes design-time target-profile proposals from later exact-artifact
release activation, retaining country/cohort, legal, provider, device and
operational decisions as open rather than inventing continental defaults.

The canonical structure command, four hostile-manifest checks and the existing
23 reconciliation tests pass; anchor mode still rejects INCOMPLETE. Exact commands,
exit codes and raw output are in `blueprint-draft2-chapter12-validation.log`
under the same evidence directory, SHA-256
`80bf8d20c478805608712a95f617cf83d3b8d29b50ba9a417f5a215eb8f7ee3e`.
Published manifest ID:
`07e5f2935daddd52c40b221b43ab8a1daddf43b9bff7c9af246b879719df05b1`;
manifest file SHA-256:
`3843cea57e626e2d0ca828c8fa74c63accc67f95efe15755e86de61716208325`.
Blueprint source SHA-256 is now
`dc441f2da5c8a52774c7386dc5169603d7324675d26aad6a255e98e939fddde9`.

No acceptance, independent semantic review, owner signature, runtime fix,
deployment, R122 roll-forward or qualifying clean sweep is claimed. Earlier
backend verification is stale after these tracked edits; a fresh aggregate
belongs after the intended source/spec batch, not after each documentation row.

#### R124 Blueprint extension — UX and API boundaries

The published preparation now covers preamble and chapters 1–14, lines1–3288,
bytes0–188257, without changing Blueprint draft.2 itself. The unchanged additive
generator preserved the classified prefix and earlier candidate identities.
There are 415 nonterminal entries (413 CANDIDATE, two CONFLICT), 660 spans and
12 unclassified segments. UX requirements were compared with the complete
current UX_SPEC.md, including its experience/state/attendance/accessibility/
localization and recovery acceptance boundaries.

Two API precision conflicts were recorded, not silently normalized into approval:

- BP-CAND-0394: Blueprint's every-list cursor wording omits the API spec's narrow
  STATIC_BOUNDED/immutable-SNAPSHOT offset exception. Mutable live offset remains
  prohibited; this is not a reason to weaken pagination completeness or bounds.
- BP-CAND-0398: literal path concealment conflicts with an allowed signed transfer
  URL containing bucket/key route syntax. The installed storage-js2.111.0 source
  and API-FILE-001/internal-key contract distinguish transient byte authority
  from client-selected or separately persisted/confirmed business storage paths.
  The already-recorded separate public path field/lifecycle blocker is not
  approved. This does not justify replacing all direct byte transfers with a proxy.

Detailed source observations and proposed editorial boundaries are retained in
`/tmp/brightpath-r124-pending-proof.MeXvL0/blueprint-api-wording-conflicts.md`.
Shared Axios and Flutter auth interceptor source also still supports the API
chapter's existing generic refresh/replay activation warning; no transport fix
or runtime provider probe was performed in this classification increment.

Canonical structural validation and 23 existing reconciliation tests pass;
hostile proposals reject gaps, stale hashes, hidden normative candidates and
unsupported acceptance, and INCOMPLETE still prevents an anchor. Exact commands,
exit codes and raw results are retained in `blueprint-chapters13-14-validation.log`
in the same evidence directory, SHA-256
`9b55882db89a79d37e58bce667cbee5ed5d373afdf4d00b3041683d22042d330`.
Manifest ID:
`ab6c47d4c9e49af76d5828a83724f193c1003609553251c009c0a49887da89f8`;
file SHA-256:
`e79d91365e085d54b17722d859cbaa62e10e78f6bef0f070b498a8c2153450f6`.
This is preparation and specification challenge, not acceptance, independent
semantic review, fresh central verification, release readiness or clean-sweep
credit. Resolve the recorded wording before it can drive code/gates. Retain
owner-pending decisions and finish the source/spec batch before full B3/CI.

#### R124 Blueprint extension — security, providers and workflow transitions

Preparation now covers preamble and chapters1–17, lines1–3975, bytes0–227034:
492 nonterminal candidates (490 CANDIDATE and the unchanged two API CONFLICT
entries), 783 spans, nine unclassified segments. Blueprint draft.2 bytes are
unchanged. Both additive publications preserved prior classified spans and
candidate source/rationale prefixes; no prior candidate was accepted or removed.

The complete current SECURITY_SPEC.md was read against the security/provider
chapters. Its provider-only factor restrictions remain operative despite a
proposed future alternative authority; reserved INV-SEC-022/023 identifiers do
not constitute accepted clauses. Portal Classroom/Teams/Zoom prototype source,
the secret-free IntegrationsManagementService.publicSelect/getByProvider path,
and the broad portal vercel.json provider-origin policy support the existing
activation warnings. They do not authorize exposing tokens, enabling providers,
loosening factor custody, or claiming deployed header behavior. No external
provider ceremony or production action was performed.

Workflow classification preserves per-transition actors/scope/base versions,
idempotency, precommit and postcommit-response-loss recovery, effect-time
revocation with minimum prior-effect reconciliation, per-item batch truth,
separate file confirm/scan/attach, immutable correction, and bounded durable
lease/schedule/cursor behavior. Existing SaaS/account/release candidate rows are
pending owner decisions, not duplicate NEW-CLAUSE gaps. Blanket containment
does not remove admitted prototype paths from conformance scope.

Canonical structural validation, the existing 23 reconciliation tests and four
hostile-manifest checks pass. Anchor mode still rejects INCOMPLETE. Exact commands,
exit codes and raw output: `/tmp/brightpath-r124-pending-proof.MeXvL0/blueprint-chapters15-17-validation.log`,
SHA-256 `9258029d941570b98ea613cf24e7537dc93ad6331ff616feaca63a0f9cade93e`.
Current manifest ID:
`1791531f97906829645c430649a2f91c16b36abf90d68e19768538f4da36493d`;
file SHA-256:
`5d207e77debb3656e0265419260b67b87d76487e75b9a0fcf8d66c544ebe4c18`.
Intermediate chapter16 output is retained separately and is not current evidence.
This is source-bound preparation, not independent semantic review, accepted
requirements, runtime conformance, fresh B3/full CI, R122 roll-forward or zero
credit. Continue chapter18 and resolve the recorded precision conflicts before
the complete traceability/review and frozen convergence phases.

#### R124 Blueprint extension — tertiary topology and course registration

Full chapters18–19 were read, with the accepted ADR-006 topology and Product
Specification's nonterminal tertiary-family/BP-CAPABILITY-AC-001 boundary checked.
The published classification now reaches lines1–4741, bytes0–257479: 543
nonterminal candidates (541 CANDIDATE and the unchanged two API wording
CONFLICT entries), 904 spans and seven unclassified segments. Blueprint draft.2
source bytes remain unchanged and no approved release profile was invented.

Explicit institution/calendar/timetable examples stay discovery input, not
default policy. Prescriptive school-leaf scope and versioned-policy constraints
inside mixed lists/sketches remain normative candidates rather than being
discarded under an example label. Discovery table fields authorize no migration.
Course prerequisite/capacity/waitlist/add-drop/timetable rules preserve atomic
scope/version/race semantics and separate money/notification outcomes.
Attendance capture signals, committed decisions, projections, exam eligibility,
warnings and guardian disclosure retain separate authority and acceptance.
Biometric/QR/NFC/USSD examples do not activate capture or prove presence, and
75percent, credit21, duration and grace-period examples are not defaults.

The unchanged additive generator preserved all prior classified source spans
and candidate source/rationale prefixes. Canonical structure, four hostile
manifest proposals and the existing 23 reconciliation tests pass; anchor mode
continues to reject INCOMPLETE. Commands, exit codes and raw output are retained
in `/tmp/brightpath-r124-pending-proof.MeXvL0/blueprint-chapters18-19-validation.log`,
SHA-256 `9c879bdc3cd3d7d1cc92b47c02ed5096a00b1fbb497aa9da2b552a323716fc5a`.
Manifest ID:
`7907db0907eb0c4b0a0f1dc92ae09fb22c7bb1ffded143b725cfcb5db2656474`;
manifest file SHA-256:
`baa0fbfc06488f53a0d6a17529a5bbcbc603da961a56a9805374545c5ccb7c9f`.
No independent semantic approval, acceptance, runtime fix, schema change,
provider action, full B3/CI refresh, R122 roll-forward or zero credit is claimed.
Continue chapter20 and the remaining complete source, then finish conflict
resolution, traceability and independent review before convergence admission.

#### R124 Blueprint extension — tertiary lifecycle and transcripts

Full chapters20–21 are classified without changing Blueprint draft.2 source.
The published prefix now covers lines1–5480, bytes0–287314: 594 nonterminal
candidates (592 CANDIDATE, the unchanged BP-CAND-0394/0398 wording CONFLICTs),
1012 spans and five unclassified segments. The additive generator preserves all
previously classified bytes/candidate identities and prior rationale prefixes.

The classifications preserve separate applicant/offer-response/enrollment/money,
progression/standing/deferral/award/clearance/ceremony and exam registration/
sitting/result authority. Candidate schemas do not authorize migrations or make
mutable counts/status/timestamps into capacity or academic truth. Exam access to
accommodation exposes operational adjustments rather than diagnosis/evidence.
Historical admission, GPA, credit, duration and fee numbers remain examples.

Transcript requirements distinguish completeness (interim/final) from issuer
authenticity (official/unofficial). Scale boundaries, units, inclusion, repeats
and every rounding stage require versioned academic authority; illustrative
weighted-average arithmetic cannot choose those policies. Result correction,
appeal, dependent projection supersession, exact-byte issuer verification,
rotation/revocation and recovery remain independent acceptance obligations.

Canonical structure, four hostile manifest proposals and the existing23
reconciliation tests pass; anchor mode still rejects INCOMPLETE. Exact commands,
exit codes and raw output are retained in
`/tmp/brightpath-r124-pending-proof.MeXvL0/blueprint-chapters20-21-validation.log`,
SHA-256 `97b718b11c312cee1ae5eebd0ffc256c5300bd0039090aea128d3a60608120d5`.
Manifest ID:
`1a0f0f1366ed2ce0b7e1a583ca9b5d88b9daaa2abfa4bdbc620c9ec77658cb03`;
manifest file SHA-256:
`02a59923a1a185134d145380bb39852e3ea3a98e0bbed0691a9879a5c836df38`.
This is preparation, not accepted academic policy, independent semantic review,
runtime/schema correction, fresh B3/full CI, R122 roll-forward or sweep credit.
Continue chapter22 and the remaining source before completing conflict resolution,
acceptance traceability and calibrated independent review.

#### R124 Blueprint extension — research, competency and LMS

Complete chapters22–23 are classified against unchanged draft.2 source bytes.
The published prefix now covers lines1–6715, bytes0–329403: 683 nonterminal
candidates (679 CANDIDATE and four CONFLICT), 1179 spans and three unclassified
segments. The existing API path-wording conflict BP-CAND-0398 has an LMS sibling.
New BP-CAND-0638 distinguishes draft/quarantine references from independently
inspected usable attachments; BP-CAND-0646 challenges unconditional post-submit
explanation disclosure against the chapter's versioned publication policy.
Neither is claimed as a proved runtime defect or newly selected product policy.

Research ethics, supervision, academic examination, competency, placement and
LMS schemas remain candidates, not legal/institutional defaults or migrations.
Native signed offline authorization leases still need accepted custody, threat,
clock and recovery design. No lease implementation or release activation is
implied. Exact backend-issued one-purpose byte capabilities remain permitted;
the wording findings do not mandate a universal byte proxy or direct DB access.

Initial structure validation rejected a too-short FORMAT_ONLY rationale for
lines6697–6698. Only that separator description and the content seal changed;
no source bytes, classification or candidate mapping changed to address it.
The canonical validator was not modified. The corrected structure passes;
four hostile proposals are rejected, all23 reconciliation tests pass, and the
unchanged additive generator and scratch copy reproduce the canonical manifest.
Anchor mode continues to reject INCOMPLETE.

Exact commands, initial failure, correction, successful exit codes and raw
outputs are retained in
`/tmp/brightpath-r124-pending-proof.MeXvL0/blueprint-chapters22-23-validation.log`,
SHA-256 `180f88cb1be6204a82af77666294c87182e7ff4bbdb93c9b8e2caf5ceb9a9314`.
Manifest ID:
`ce6a295cab7baf596f4de2b9580ae5cb1bf62d1c8aac223ba635b17e3b198751`;
manifest file SHA-256:
`7172211258300bb20e019e63e0b18de6d7fc9adb622159286b30b0adaa5fb849`.
This is classification preparation, not independent semantic review, accepted
requirements, runtime conformance, fresh B3/full CI, R122 roll-forward or zero
sweep credit. Continue chapters24–26, then bounded wording reconciliation,
complete acceptance traceability and calibrated independent semantic review.

#### R124 Blueprint extension — complete source classification

Full chapters24–26 were read and classified against unchanged draft.2 bytes.
All7646 lines/366645 bytes now have an explicit preparation classification:
27 segments, 1313 spans, 767 nonterminal candidates (763 CANDIDATE and unchanged
four CONFLICT entries BP-CAND-0394/0398/0638/0646), zero UNCLASSIFIED spans.
No previous classified bytes, candidate identities or rationale prefixes were
discarded. Complete classification is not complete reconciliation or approval.

Alumni classification preserves distinct academic history, identity, consent,
directory field/search access, contributions, events, mentorship, jobs and
communications. Intersecting-filter inference and bounded offline disclosure
need independent acceptance. The hosted-versus-external career application
decision remains owner-gated; analytics examples authorize no collection.

Conduct classification distinguishes emergency safeguards, allegations,
investigation, findings, evidence disclosure, sanctions, appeal and correction.
Role labels do not grant protected partitions; no offense ladder or automated
punishment is approved. Jurisdiction/notice/representation/retention policy and
fair-process evidence remain required. Emergency response cannot rely on sync.

Assets classification separates identity scans, custody, ownership, accounting,
maintenance and append-only inventory movement. Reservation math cannot count
holds twice; physical counts do not rewrite history. Exact currency/unit,
partial receipt, concurrent transfer, safety class and offline recovery each
need their own acceptance. One stock class cannot certify specialist inventory.

Canonical structure, four hostile proposals, 23 reconciliation unit tests and
unchanged-generator/scratch golden reproduction pass. Anchor mode rejects the
still-INCOMPLETE manifest even with zero unclassified spans. Exact commands,
exit codes and raw output:
`/tmp/brightpath-r124-pending-proof.MeXvL0/blueprint-chapters24-26-validation.log`,
SHA-256 `b0a7e6139eb66f4f17f0e3936505ca97c6f20fd1ee2f600b6fed2a822ca1927b`.
Manifest ID:
`245e6605d7b6579bc90982c0b88b90ffe76e5ed4c283f3eaf74e05b051ed26e3`;
manifest file SHA-256:
`21c0c7a45018c71927916e3f029751fdf9e56ccb5fe5311952d78f5b55d6c1cf`.
No source wording correction, runtime fix, approved policy, independent semantic
review, fresh B3/full CI, R122 roll-forward, anchor or repeat-zero is claimed.
Next: resolve four recorded wording conflicts in a bounded source revision,
then complete disposition/acceptance traceability and required independent
semantic review before ordinary detector or convergence admission.

#### R124 Blueprint draft.3 — four bounded wording reconciliations

The source revision changes only document version line4, pagination3157–3161,
byte-capability3182–3187, LMS material5867–5868, submission6031 and explanation6183.
It preserves the API's narrow STATIC_BOUNDED/immutable SNAPSHOT offset exception,
exact transient signed byte capability versus separate provider path identity,
USABLE/authorized attachment versus draft quarantine reconciliation, and
policy-authorized explanation disclosure rather than automatic post-submit
access. It mandates no universal proxy and selects no new product/security
policy. Quarantine grants no read/attach authority.

Exact before source/manifest/ledger are retained as
`/tmp/brightpath-r124-pending-proof.MeXvL0/BLUEPRINT.before-draft3.md` and
`BLUEPRINT_RECONCILIATION.before-draft3.json/.md` in that directory.
`rebind-blueprint-draft3.py` checks all preimage hashes and exact changed lines,
rejects restoration of each corrected range and unrelated edits, preserves all
span classes/identities and candidate authority fields, and uses the canonical
segmentation/seal/structure validator. Four CONFLICT entries become nonterminal
CANDIDATE only; no accepted requirement, signature or review is fabricated.

Draft.3: 7646 lines, 367068 bytes, source SHA-256
`88c5fc578313517abc20d37a513faff2de1ae2b0b335aaab25dc880104f0dc27`.
All27 segments/1313 spans remain classified; all767 candidates remain open.
Canonical structure, four hostile manifests, 23 reconciliation unit tests and
unchanged-generator/scratch golden reproduction pass. INCOMPLETE still blocks
anchor admission. Exact commands, exit codes and raw output are retained in
`/tmp/brightpath-r124-pending-proof.MeXvL0/blueprint-draft3-validation.log`,
SHA-256 `730a691d07836772ae9af218c453f5ad6e5ad686fc8a322830f3fe574c714d15`.
Manifest ID:
`d3eb5b82b1a5ce3817ad3d82172b1333d749cda95e8b808123f9396cc8d3bbb7`;
manifest file SHA-256:
`17c156891516544e6dee7774e24929e22703624fa17a5a35237e8b422f7ef927`.
Editorial conformance is not runtime conformance or independent semantic
approval. Complete disposition/acceptance traceability, central verification,
R122 roll-forward and qualified anchor/repeats remain open; no full CI/B3
refresh or clean-sweep credit is claimed for this documentation revision.

#### R124 Blueprint trace working set — boundary evidence, not approval

Added `docs/architecture/BLUEPRINT_TRACEABILITY_WORKING.json`, a non-authoritative
preparation crosswalk for BP-CAND-0394/0398/0638/0646 only. It binds twelve exact
source files and all four candidate statement/span identities to manifest
d3eb5b82b1a5ce3817ad3d82172b1333d749cda95e8b808123f9396cc8d3bbb7.
763 candidates remain unmapped by this working set; canonical manifest entries
remain CANDIDATE with no terminal authority, approval or evidence added.

Read current Product atomic file/pagination rows and their acceptance criteria,
the register, API lifecycle/offset contracts and INV-VERIFY-056. Product rows
remain PENDING_OWNER_DECISION. A roadmap family is not an atomic requirement;
the inspected register contains no quiz/explanation atomic requirement. File
attachment criteria are necessary but cannot stand in for the LMS attempt,
deadline/publication and submission transaction contract.

Current source inspection confirms that requestUploadUrl returns a separate
path, ConfirmUploadDto accepts it, registerConfirmedFile creates entity links
while consuming the intent, and the LMS submit DTO/service accepts/persists
file_urls strings without expressing the separately inspected USABLE-object
attachment contract. Inspected mock tests prove different/narrower behaviors;
their existence or prior green result is not lifecycle conformance. These are
activation-boundary observations, not new live-impact or execution claims.

Each working entry separates proposed requirement/criterion references,
architecture gaps, inspected implementation observations, evidence limits,
required adversarial verification, proposed signals/recovery and owner decisions.
Independent/runtime/production evidence and approval fields remain empty.
No application code, API, migration, gate, canonical verifier or policy changed.

Scratch source-binding validation passes and rejects six hostile proposals:
stale source, wrong candidate, fabricated evidence, fabricated approval, family
shortcut and false complete coverage. Canonical Blueprint structure and all23
reconciliation tests also pass. These checks verify preparation integrity, not
independent semantics, runtime behavior or a clean sweep. Exact commands,
exit codes and raw output are retained in
`/tmp/brightpath-r124-pending-proof.MeXvL0/blueprint-trace-working-validation.log`,
SHA-256 `4ffc63b4f67fd1ae27b0136020010a02d15f55134366a7e558b76b1d374bf4cc`.
Working crosswalk SHA-256:
`a1294c3d4bd67751ac3f155e2cb8657d00e7a354d23b941cf95b9723ccf99496`.
Next: extend atomic trace preparation from actual sources, resolve missing
requirements/decisions without inventing approval, and retain exact independent
verification before terminal dispositions or anchor admission.

#### R124 Critical-path check — product decision precedes further convergence

Re-read the current lifecycle, Product decision table, candidate validator,
INV-VERIFY-056 and state completion boundary before extending the working trace.
Current CSV parsing finds173 rows, all profile PILOT_TEMPLATE_UNAPPROVED and
all PENDING_OWNER_DECISION. Current Blueprint manifest has767 CANDIDATE entries
and independent_review=null. These are current file observations, not inferred
from the historical owner backlog. State still records round123/streak0;
next_round_plan READY is scheduling metadata, not proof of anchor admission.
The historical R122 reconciliation binds an earlier source and is not current
roll-forward proof. No live provider, billing or migration state was rechecked.

`node scripts/canonical-backend-verification.mjs check` exits1 with:
`FAIL: canonical backend receipt is stale: tracked state changed`.
Another full run before pending substantial edits would not resolve product
authority or independent review. It remains required on the final fixed tree.

The existing Product section11 already names OWNER-PILOT-001, OWNER-DOC-001,
OWNER-BLUEPRINT-SCOPE-001 and the domain/security/legal/operations decisions.
Do not create a duplicate decision catalogue or treat four more working maps
as resolution of those decisions. Next user input requested: first deployment
country, institution type/cohort and real-user workflows. From that context,
prepare coherent proposed policy/acceptance decisions for accountable approval;
do not invent a country, legal basis, cohort or release profile.

This request is not a proposal to remove roadmap or dormant admitted code from
the audit. An initial release choice cannot terminalize remaining Blueprint
candidates or replace full-goal evidence. Engineering analysis can continue,
but no approval, exclusion, review, anchor or production action is fabricated.
The goal stays active; strict repeated-impasse conditions for marking it blocked
have not been established.

#### R124 R122 historical-origin replay — recovered evidence revalidated

While the first-deployment product question remains unanswered, invoked the
existing control plane's historical-origin replay through the scratch
`/tmp/brightpath-r124-pending-proof.MeXvL0/replay-r122-origin.py` wrapper.
The wrapper uses RetainedFileCapture and explicit pins; it grants no override
of a verdict or source identity. Canonical replay creates and cleans an exact
detached origin worktree, validates the explicit uniform-origin correction,
and revalidates every lane/fleet receipt at the historical commit.

Origin commit: `aeca1ced4b22e90d6a2ef76b46f165370ceffed4`.
Reconciliation SHA-256:
`12669b531c95f99e0c7508aa3b97a3a6d8680818146c7fd48495ae07d38c4e2a`.
Correction SHA-256:
`365c36caba73e03c8996a6fdee4c907aa520edf071036a6d1c508f90aeeaccdd`.
Canonical replay exits0: all51 lanes/469 lane items plus66 supplemental items,
535 total, with504 FIXED,28 FIXED_NOT_LIVE,3 REFUTED and0 OWNER_ACTION.
The wrapper proves immutable captures, unchanged worktree inventory and
unchanged current porcelain status. No permanent checkout or receipt mutation
was left behind. This is historical proof, not current-tree roll-forward.

Two existing control-plane tests also pass: historical-only replay preserves
the origin and rejects receipt mutation, and the uniform origin anomaly needs
its explicit correction. Exact commands, exit codes and raw output are retained
in `/tmp/brightpath-r124-pending-proof.MeXvL0/r122-historical-replay-validation.log`,
SHA-256 `e5f0ad678e58b282b4d4d25640a655c11b54adf260159734c429cf6010513b33`.
Wrapper SHA-256:
`67b58303290a838254ce795eadfec8d6f28fb5158e0c3ff39080c72664b09594`.

R122 need not be re-imported or reduced from scratch. Remaining work is the
supported contiguous current-tree transition with exact candidate/path/mutation
provenance and fresh central verification, plus Blueprint approval/review and
anchor/repeats. Historical owner-gated items remain visible and non-deployed;
no production action, R122 current repair verdict, anchor or zero credit is
claimed by this replay. Product context still requires the requested user input.

#### R124 INV-VERIFY-057 — exact Edge proof runner prerequisite

Current transition-input inspection found an actual stale verification recipe:
the source-only bundle at external adjudication/fail-closed-reseal-20260904T040307Z
still constructs Deno proof argv with --no-lock/--allow-all in
reseal_builder.py:_canonical_test_argv and documents the same in README.md.
It also expects a direct Deno runner in version/loader attestation. This
violates INV-VERIFY-057; the external bundle has NOT been repaired or admitted.
Do not execute that recipe or reuse old proof/manifest outputs for qualification.

Implemented the necessary canonical-runner interface first:
scripts/test-edge-functions.sh now accepts only the fixed
--junit-exact literal-name single-file mode. It escapes regex metacharacters
and delimiter into an anchored selector, rejects empty/multiline/overlong names,
extra flags/arguments and directory targets, and retains exact Deno version,
frozen lock, empty application environment and restricted read/write/env rights.
Quiet JUnit mode suppresses dependency download chatter, not assertion status.
INV-VERIFY-057 and the verification battery describe this constrained interface;
existing gate coverage is retained, with no new gate or weakened control.

All6 wrapper tests pass, Bash syntax passes, a real exact Deno invocation runs
one selected constant-time test with4 skipped siblings and clean XML, and the
normal invocation still runs all5 tests successfully. The name-anchor mutation
fails the selected wrapper test with an assertion, then exact runner bytes are
restored and tests pass. Initial implementation exposed a Bash nounset/empty-
array regression in normal mode; that was corrected without changing its test.
Prettier could not run because prettier-plugin-tailwindcss was unavailable;
no dependency was installed and no formatter pass is claimed.

Commands, mutation failure, correction notes and final output:
`/tmp/brightpath-r124-pending-proof.MeXvL0/edge-exact-proof-runner-validation.log`,
SHA-256 `2013da5b266926040b5e4f6ebd957ca4746d3b5f72f9390c1b980b344485961f`.
Runner SHA-256:
`c74738a2fae19b5c5fc83fb735d7d576c392592157054c26078f52052dbea7bb`;
wrapper-tests SHA-256:
`80b2ef8f61d614deeaf668227d595f13d7d33776edf85c4e54c9cbd9d39cbaf4`.
Still open: migrate the transition bundle to this interface, bind Bash plus
the wrapper/Deno/lock/config and loader-visible dependencies to reviewed
attestation, and independently prove RED/GREEN parsing and stale-recipe rejection.
Do not certify the workflow from this runner-only increment. No full Edge/B3/CI,
current R122 roll-forward, independent bundle review, anchor or zero is claimed.

## 2026-09-05 — Edge transition source adoption; qualification remains OPEN

This is author-run source validation, not an independent gatekeeper review.
The preceding runner-only increment is now superseded by a source change to
the external fail-closed-reseal-20260904T040307Z bundle: canonical Deno proof
argv invokes the executable repository wrapper, and its attestation binds the
wrapper, Bash interpreter, Deno runtime, version/lock and present root configs,
resolved shell helpers and script interpreters. Ambient Deno caches are no
longer claimed as inputs. Runtime version evidence probes actual Deno and
checks its exact version token while retaining the full build/target output.
The existing finite OS/runtime loader trust boundary is unchanged.

Real execution identified defects missed by synthetic reports: a copied macOS
platform Bash process exited -9; the scratch fixture needed root package.json
to reproduce frozen-lock workspace identity; Deno emits a failure-summary line
on stderr even with quiet JUnit; and its version line includes build/target
metadata. The wrapper now executes through the existing retained-script path
and fixes NO_COLOR=1. INV-VERIFY-057 explicitly permits only the exact retained
`error: Test failed` plus newline for exit 1 AFTER the complete JUnit report
independently proves the reviewed assertion RED. Extra output, GREEN stderr,
wrong line, malformed/empty XML and wrong exit are rejected; no bytes are stripped.

Fresh disposable real-Deno experiment passes runtime-version capture and
GREEN / assertion RED / restored GREEN through the actual execution helper and
strict parser. Three in-memory source mutations independently cause assertion
failures (missing version-file binding, ignored version mismatch, extra stderr
accepted); restored production source passes all three focused tests. Root
wrapper suite passes all six tests, including direct executable invocation,
NO_COLOR, closed environment and permission restrictions. Bash syntax and
focused tracked diff whitespace checks pass.

Raw runtime and mutation output:
`/tmp/brightpath-r124-pending-proof.MeXvL0/edge-transition-adoption-validation.log`,
SHA-256 `019a594e0ce9ee592e384f1b7c899918aa571b149f5795f9868a0d2bcc865cd1`.
Wrapper SHA-256 `c847bedd955de5de909e977a5d64459e23c029651eded94d4421257bdf2deacd`;
wrapper-tests SHA-256 `8f9defb2a89404dab6ab1f4e320d3b7a2e3b5749dcf3aed015fdd0ad481fcdc8`.
External builder SHA-256 `fc9df02123a4ecc0e423c598a9fc786ef86a482bc5a7094c6711773a09110c98`;
external tests SHA-256 `5c315e8a7301f039859eb452a3610e7a79472f2c14b907b46a7d5dfdb0a0fb8d`.
The full 135-test bundle suite is running separately; the earlier pre-final
run was interrupted with exit 130 and is not passing evidence. No manifest,
review approval, current transition, full Edge/B3/CI, anchor or repeat is claimed.
Independent protocol review and final source-bound central verification remain
required; this finding is not CLOSED.

## 2026-09-05 — Full Edge behavior PASS; protocol fixture repair under verification

Author-run canonical S7: `bash scripts/test-edge-functions.sh supabase/functions/`
exited 0 with `ok | 1860 passed | 0 failed (55s)`, satisfying the current
`.deno-test-baseline` of 1860 with no ignored tests. The first terminal run's
tool output was truncated, so a second fresh run retained complete output with
`set -o pipefail` and `tee`; that run also exited 0 with the same counts.
Raw 2783-line retained output:
`/tmp/brightpath-r124-pending-proof.MeXvL0/edge-full-s7-20260905.log`, SHA-256
`f13d7a81966912e364de28566265259a08fad91dc7d7519e19f0b671f43bb336`.
Wrapper SHA remains `c847bedd955de5de909e977a5d64459e23c029651eded94d4421257bdf2deacd`;
lock SHA `a285debb2f00bdc2db5e054789f0608eab17f9e385341777c040e06c55cab9e8`;
version-pin SHA `8113ce620372292c25fda221ad5e8adf77dbe71c92c2042f8ca1ec3dfe9c50a1`.

The full external protocol suite remains live and has a verified failure in
`test_decision_map_rejects_source_fingerprint_tamper_even_when_rehashed`.
Independent focused reproduction showed the fixture omitted `protocol_bundle`,
so the schema guard rejected it before the intended fingerprint guard. The
verifier did not admit the tampered map. The test now copies the complete
canonical fixture map, asserts its positive admission, changes only its source
fingerprint, and retains the original specific rejection assertion. Focused
replay passes (one test, 23.018s); no verifier or rejection assertion weakened.
Before/after output:
`/tmp/brightpath-r124-pending-proof.MeXvL0/protocol-fingerprint-fixture-validation.log`,
SHA-256 `27a7d4c630dd5a188456b46b35311de7240175c8508acef306cd4f9d5826be37`.
External test-file SHA is now
`4e40796a566ccc673fe9fc800bd5dd8c84301f6efa5629bb03cc9fb7d3201825`.
The running full suite loaded the pre-correction test; retain its eventual
failure and all remaining results, not a manufactured aggregate PASS. Final
source-bound protocol verification and independent review remain required.
No B3/full CI, current roll-forward, anchor, repeat or release claim is made.

## 2026-09-05 — Protocol suite terminal FAIL; focused fixture corrections retained

Author-run external source-only bundle validation completed:
`PYTHONDONTWRITEBYTECODE=1 python3 -B -m unittest -v test_reseal_builder.py`
ran 135 tests in 2792.743 seconds and exited 1 with 12 failures and 4 errors.
The complete collected output is retained at
`/tmp/brightpath-r124-pending-proof.MeXvL0/protocol-full-suite-20260905-failed.log`,
SHA-256 `755431af4b2438a9e61ef1195a0f0d3ced2398167a1f5e8bd989d1d61052ea16`.
The process loaded test definitions before the focused corrections below;
Python traceback excerpts may reflect later on-disk edits rather than loaded
line numbers. This failed diagnostic run is not final-source verification.

Five affected test methods have focused passing evidence, without changing
production verifier code or requalifying historical evidence:

- Fingerprint test: starts with an admissible canonical map and proves its
  positive admission before mutating only the fingerprint (recorded above).
- Dangling wrapper test: expects the exact shared-validator refusal already
  handled by the CLI; additionally proves no child process starts and retains
  both symlink identity and absent attacker-target assertions. Before/after:
  `protocol-symlink-fixture-validation.log`, SHA-256
  `19073ddadc2a4d8dffb44bf9259858388e09e436e6345a8a4a982c1eceb150a1`.
- Historical proof-corpus test: preserves ledger cardinality, declaration
  order, path domains and uniqueness; independently hashes each current file
  and checks every reported digest/status rather than inheriting a historical
  MATCH count. Stale evidence remains stale. Status swaps preserving totals
  and forged hashes fail mutation checks. Output:
  `protocol-legacy-corpus-validation.log`, SHA-256
  `32c2dcecb1510fb8ad7ab8d03d00fc6a2a654fd0e8984042bd14bf1b1777d57c`.
- Public-entry alias test: runs a fixture dispatcher to obtain matching
  result/attempt receipts for its positive control, preserves caller-owned
  empty resumable directories on rejection, and places malicious aliases
  outside unrelated proof inputs so the intended API is reached. Final focused
  replay passes one test in 102.635s.
- Receipt-resume test: expects the actual reviewed-plan mismatch for a forged
  runtime version and asserts stale receipts publish no new proof. This passes
  in the focused two-test run whose alias case was subsequently corrected.

Last two methods' before/intermediate/final output:
`/tmp/brightpath-r124-pending-proof.MeXvL0/protocol-resume-alias-validation.log`,
SHA-256 `f3a2cb72b81d98b871db3f9ad71227cdb1e04230e156f9b02f9e7c37c8086a1c`.
Other filenames above are under the same external scratch directory.
Current external test-file SHA-256:
`3c4387a0b45db49040d46c6008b4942af1300118b17ae2a3a890f8d43c1a5d8c`.

Eight affected methods remain to diagnose/correct: UTF-8 prompt metadata,
separate declaration review, aliased-map terminal slicing, leaf-alias trust
pins, roll-forward input pinning (three subcases), stale index input binding,
snapshot bootstrap, and terminal-ledger result entries. Do not change expected
messages or fixtures until the actual failed boundary is understood. Batch
these corrections before another full source-bound run. No suite process is
still live; the failed run must not be polled or described as running.

Full Edge S7 remains independently passing at 1860/0 with its retained log;
these external test edits do not require repeating it. Current transition,
final B3/full CI, independent review, approved profile, anchor and repeats are
still unproven. No finding is CLOSED and no release/deployment claim is made.

## 2026-09-05 — Remaining eight protocol fixtures pass as one focused batch

Author-run correction of the eight remaining failed methods is complete.
The focused command used `PYTHONDONTWRITEBYTECODE=1 python3 -B -m unittest -v`
with those eight explicit `test_reseal_builder.ResealContractTests` methods
and `test_cli_bundle_bootstrap_precedes_parser_helper_and_audit_inputs`.
It exited 0: **9 tests in 295.802s, no failures/errors/skips**. Full raw output:
`/tmp/brightpath-r124-pending-proof.MeXvL0/protocol-eight-fixture-batch-20260905.log`,
SHA-256 `a27355f961412d62c450d7520127f6aa5b1bfe9f31d725b91367ab5b03214b95`.

Only the external test source changed in this batch. The source-exact,
independent-evidence requirements remain unchanged; no production verifier
guard, clause, threshold, historical evidence or disposition was weakened.

- Prompt metadata now has the required protocol-bundle fixture field before
  testing the distinct character/UTF-8 byte counts and exact prompt digest.
- Separate declaration review now supplies authored role intent only; runner,
  environment, toolchain and mutation-target digests remain independently
  derived. Author/reviewer independence, exact grouping, sealing, output
  collisions and downstream proof-plan assertions all pass.
- The aliased-map test keeps its malicious input outside the unrelated
  caller-pinned proof corpus, reaching each intended API admission boundary.
- Leaf-alias trust tests first admit a complete valid fixture authority, then
  separately alias inventory and legacy-builder inputs. Target bytes and
  symlinks remain intact; the import-side-effect rejection is preserved.
- Roll-forward alias tests now derive a valid final-ledger and roll-forward
  lineage before aliasing each of the four inputs. The old mock returned a
  different ledger document from the captured bytes and never reached three
  intended checks. All four alias cases reject without publication.
- Stale-map and result-set alias checks expect the precise current guards;
  input mutations and target-preservation assertions remain intact.
- Snapshot publication is tested through `_run_cli_command` after its mocked
  admission boundary, explicitly not as a successful unlaunched CLI. The test
  is now named
  `test_snapshot_command_creates_absent_run_parent_but_rejects_an_alias_parent`.
  New-parent publication passes; aliased/file parents refuse. The separate
  real CLI-bootstrap rejection test still passes without parser/helper access.

Two additional in-memory source mutations conflate UTF-8 byte/character counts
and resolve the snapshot output before literal admission. Each causes the
corrected test to fail an assertion; both original-source checks pass. No
bundle source was mutated on disk. Raw output:
`/tmp/brightpath-r124-pending-proof.MeXvL0/protocol-eight-fixture-mutations-20260905.log`,
SHA-256 `a7e5584a55a56723198bc0c787827eb9fcb321c30728d7f87fc7378a107b1f8a`.

External test-file SHA-256 is now
`1d34834bcebd3dd4fee22f6d042d79407e8616f6ce71f2070fb2e48da6fff062`;
builder remains
`fc9df02123a4ecc0e423c598a9fc786ef86a482bc5a7094c6711773a09110c98`.
The previously failed full 135-test run remains failed historical diagnostic
evidence. A new unchanged-bundle full run is required next; this focused batch
is neither a full-suite PASS nor independent review. No current roll-forward,
central final-tree verification, clean anchor, repeat, deployment or CLOSED
claim is made. Edge S7 need not be rerun for these external fixture edits.

## 2026-09-05 — Complete unchanged-bundle protocol suite PASS

The new author-run full suite completed without restarting or modifying any
of its four bundle members:
`PYTHONDONTWRITEBYTECODE=1 python3 -B -m unittest -v test_reseal_builder.py`
from the external `fail-closed-reseal-20260904T040307Z` source-only bundle.
With `set -o pipefail` and complete raw output retained through `tee`, the
process exited 0: **135 tests in 2929.782s, OK; no failures/errors/skips**.
All thirteen previously affected methods are included in this aggregate run,
including the accurately renamed snapshot-command test. Expected negative
fixture diagnostics such as `STRICT_VALIDATION_FAILURE` and `TIMEOUT` are
followed by passing unittest results; they are not omitted or filtered.

Complete raw log:
`/tmp/brightpath-r124-pending-proof.MeXvL0/protocol-full-suite-final-batch-20260905.log`,
SHA-256 `7b7c31ed8d1d8f3ca3b4fee9b98b193ccc2a77ea46d7fa429dab28aba23069e3`.
The exact bundle hashes were checked before, during and after execution and
remain:

| Member | SHA-256 |
| --- | --- |
| `README.md` | `e137ac39fd745c0a1b001819a19345ffeee76c9271931296039958a613176e7d` |
| `dispatch_reinspection.py` | `13c89e3a3c21f620775775e22c85aef677db27ba545f1793ec543b5b3d6ac606` |
| `reseal_builder.py` | `fc9df02123a4ecc0e423c598a9fc786ef86a482bc5a7094c6711773a09110c98` |
| `test_reseal_builder.py` | `1d34834bcebd3dd4fee22f6d042d79407e8616f6ce71f2070fb2e48da6fff062` |

This is complete author-run protocol regression evidence, not independent
review, a reviewed manifest, a qualifying retained-launch receipt, actual
R122 roll-forward, central final-tree verification, or a clean sweep. The
previous full diagnostic run remains failed historical evidence. There is no
reason to repeat this suite without a relevant source/environment change.

Admission remains unproven: the repository is dirty, the inspected R124
evidence tree contains no matching protocol-bundle manifest or planned
superseding inventory, and the product specification still declares no approved
release profile. A manifest search is only a scoped observation, not proof
that no authority exists elsewhere. Independent review and material product
decisions cannot be invented by the test author. No finding is CLOSED, no
anchor or repeat is recorded, and no production-owner action was performed.

## 2026-09-05 — Authorized independent review; two bounded protocol repairs

The owner explicitly authorized independent review and full shipping across
all 54 African countries, named institution types and Blueprint workflows,
with engineering sequence delegated. Three fresh read-only reviewers completed
bounded inspections. `docs/product/SHIPPING_SCOPE_DECISION.md` records scope,
not runtime or production-activation approval. The product specification and
ADR-007 no longer require choosing a narrow pilot before engineering, and
separate technical trust implementation from actual production authorization.
Bounded independent rereview corrected a missing negation and a circular
activation-receipt prerequisite. The full specification/register is not thereby
semantically approved or verified.

`docs/audit/R124_INDEPENDENT_REVIEW_20260905.md` records seven harness findings,
their baseline hashes and evidence limits. Five remain unrepaired. Two are
corrected with bounded independent source rereview:

- REVIEW-0905-01 / INV-VERIFY-048,049: resumed results and both result-manifest
  passes now consume captured published bytes and compare them with the exact
  permitted digest-only transformation/serialization of retained raw output.
  Original code accepted schema-valid substituted rationale/digest/publication
  bindings while retaining the original raw output and event stream, in both
  discovery and terminal modes. Corrected code rejects these substitutions.
- REVIEW-0905-03 / INV-VERIFY-046,015: shared report entry and both receipt
  admission layers require integer exit 0 for GREEN and 1 for assertion RED;
  canonical Jest argv forces `--testFailureExitCode=1`. The invariant states
  this explicit process contract. Signals, shell signal encodings and invalid
  types cannot substitute for assertion evidence. Other assertion identity,
  class, interruption and reporter-shape findings remain open.

Author-run verification, external source-only bundle:

| Check | Result |
| --- | --- |
| New lineage regression on original source | Both modes failed expected rejection because substitution was accepted; retained log shows two `DispatchFailure not raised` failures. Its diagnostic tee pipeline returned 0 without pipefail; this is explicitly failing evidence, not PASS |
| Corrected lineage regression | 1 method / both modes, 82.515s, exit 0 |
| Related structured-report fixtures/framework-command and dispatcher captured-input/replacement regressions | 4 methods, 156.665s, exit 0 |
| Final RED/GREEN typing and Jest flag omission/change checks | 2 methods, 0.003s, exit 0 |
| In-memory removal of exact-transform guard, shared exit guard, forced Jest flag | Caught respectively by 4, 38 and 1 assertion failures; no fixture errors |
| Restored original functions after those mutations | All 3 focused methods PASS, 81.660s; overall mutation script exit 0; on-disk bundle unchanged |

An initial lineage fixture run failed before its positive baseline because its
temporary root retained macOS's `/var` alias; the fixture was corrected to use
the real root. The first implementation run exposed a missed final-rederivation
caller of the changed function signature; that call now passes its retained
bytes and hashes them, not a later path read. Neither failed setup/run is
counted as conformance proof.

Framework reports/commands in these protocol unit fixtures are synthetic; this
batch does not establish native reporter output or real application behavior.

Logs below are under `/tmp/brightpath-r124-pending-proof.MeXvL0/`:

| Log | SHA-256 |
| --- | --- |
| independent-lineage-before-fix-20260905.log | 712f4ca7d78c7a48f36ae0437cef161e58bf4ef16ed08f93ca64b4333cf4d24c |
| independent-lineage-after-fix-v2-20260905.log | eb861db841c4ee6bbea2ed4b2c2f51c06d7eb26307868a853e22f80c2aa5625d |
| independent-parser-before-fix-20260905.log | b2187cdfeafc5b1c331760588be80d76f139de8f9661d043d5d3bea5200c4623 |
| independent-lineage-exit-related-regressions-20260905.log | af02fb948a9f07c9880d341db54ce1b572e3f462f53332eca7f872c0102a144f |
| independent-exit-final-tests-20260905.log | 0b583cddfa1d5569514de4e591b419d77a7924c343007b7c9d29afa1dd8006eb |
| independent-fix-mutations-20260905.log | 8a3bfd44f3a6b52c90ad027fad8cdeea594316e6f45df81c5b8393060228d3b5 |

Current member hashes (not an approved bundle manifest):

| Member | SHA-256 |
| --- | --- |
| README.md | 897de08b5d16e58fa42209e500479800ff6a4ade1bbea25ea8d1903d681dfd39 |
| reseal_builder.py | f9dc1813255e7f1d09dd6471831333e09a0c83e84a542b03e9f3310ec1181e26 |
| dispatch_reinspection.py | 24d9d0e5cd24293b28e17dca02e271a08826d0c94b92de159a5245fb30131571 |
| test_reseal_builder.py | e36602252ae8b67dde7575f010e6fd00cb7df7b3223374b7896dea301d119756 |

Admission/source reviewers inspected the corrected builder/dispatcher hashes;
the proof reviewer also rereviewed the final test hash above. This is bounded
source review plus author-run regression/mutation evidence, not independent
execution or whole-bundle approval. README now admits the required launcher is
only proposed in the dirty tree, absent from the inspected committed HEAD.
The old 135-test PASS is historical after these member changes. Do not rerun
the full expensive battery until the remaining five actual-source findings
settle. No finding is CLOSED; no current R122 roll-forward, central final-tree
verification, zero anchor, repeat or shipping-readiness claim is made. No
commit, push, deployment or production-owner action occurred in this batch.

## 2026-09-05 — Complete attempts preflight and native reporter diagnosis

Previous goal turn classification: progress (scope corrections, independent
reviews, two source repairs and mutation evidence). This turn extends
INV-VERIFY-043 before its implementation: the entire caller-pinned resumable
namespace must be admitted before a version probe or paid fan-out, including
empty results, with failed/interrupted residue preserved as non-success.

REVIEW-0905-02 is corrected in the external source-only protocol bundle:
shared closed receipt-header validation; complete attempt identity/leaf checks;
producer-compatible failure prompt/stream/accounting/normalization validation;
successful-result presence followed by the existing exact lineage validator;
caller content-tree rechecks plus retained descendant metadata before and after
the version probe. No retained residue is deleted by the implementation.

Independent read-only review caught a missing `re` import and a same-byte
replacement gap in the first draft. The initial two-method run failed with two
NameErrors and is not proof. The import was fixed and descendant identities
are retained through the probe boundary. Expanded regressions exercise the
actual dispatch admission path, same-byte replacement after local preflight,
new admission of that valid replacement, malformed published JSON, valid
receipt-less buffers, all four failed producer statuses, parseable and
non-JSON/empty failed output, truncated events and partial delivery. Bounded
independent rereview found no additional issue in the correction.

Author-run results:

| Check | Result |
| --- | --- |
| Two focused preflight/failure methods after corrections | PASS, 73.541s, exit 0 |
| Expanded preflight/failure tests + captured-input dispatch + process-group timeout + raw→published lineage | 5 methods PASS, 215.862s, exit 0 |
| Deliberately omit full preflight, descendant identity checks, failed-payload validation in memory | Caught by 1, 1 and 6 explicit assertion failures respectively; no fixture errors |
| Restore all original functions and rerun both focused methods | PASS, 73.710s, mutation script exit 0; on-disk source unchanged |

Logs under `/tmp/brightpath-r124-pending-proof.MeXvL0/`:

| Log | SHA-256 |
| --- | --- |
| attempts-preflight-focused-20260905.log (failed draft) | 4621efcf0649b6dc79468b601a973283c500bd025e2cbf64a48fed7519435b3f |
| attempts-preflight-focused-v2-20260905.log | eb6c20f433522abe2726ecba69a0a044670a38dc221f943ddcfa7bbc0b316452 |
| attempts-preflight-regressions-v3-20260905.log | 9ae28f54d028d944a5c955d3e05158b300f9094b4ff31fcfe4b38c6073c91036 |
| attempts-preflight-mutations-20260905.log | da60e5a2934f142fa23939a2a99431f9db34a7ddcdded3c6ce954df872e55830 |

Current member hashes, not an approved bundle manifest:

| Member | SHA-256 |
| --- | --- |
| README.md | ed25841039189672d154f8763659c77d9401467577930db2ab421be836625793 |
| reseal_builder.py | c6a877b6a7e1c172ce505d6747e0d9c6d2027f37dc61ab22f492a4d20cb29032 |
| dispatch_reinspection.py | 8d598fdd01e86419d3abfcd9b1f887901dd5bae7eeb080a74dcaff3df3f44c2e |
| test_reseal_builder.py | c84c3bcf59bd41de7d023034aa9f3283508e557a2d44723e209b0cd65a113a84 |

The reviewer inspected the final builder/dispatcher and final test hashes;
execution/mutation evidence is author-run, not independently executed. The
remaining actual-source batch still precedes full aggregate verification and
qualifying bundle/launcher admission. Nothing is CLOSED or counted as a zero.

In parallel, real installed Vitest 4.1.10 was exercised in isolated temporary
Node fixtures with an empty application environment. Native JSON reports prove
the nested-suite mismatch and omit an actual unhandled rejection accompanying
an assertion failure. The current real parser accepted the unedited latter
report as RED; a native lifecycle callback independently exposes the omitted
Error. This is new REVIEW-0905-08 under INV-VERIFY-046, not a false green to
ignore. A second observer confirmed native structured assertion names/frames,
full ` > ` identity, declaration location, complete suite states and retry
diagnostics. Exact fixtures, output hashes and limits are recorded in
`docs/audit/R124_NATIVE_VITEST_REPORTER_20260905.md`.

The next coherent repair is a versioned canonical lifecycle reporter plus
reviewed full identity and strict consumer, addressing -04/-05/-07/-08; the
role-aware loader-closure graph (-06) remains required. Native diagnostics do
not implement that reporter or prove application behavior. Full 54-country,
institution/workflow scope remains unchanged. No production-owner action,
commit, push, deployment, R122 current roll-forward, central final verification,
zero anchor or clean repeat was claimed or performed here.

## 2026-09-05 — canonical Vitest reporter focused implementation

INV-VERIFY-046 now references the closed adapter contract in
`docs/architecture/specs/VITEST_PROOF_REPORT_SPEC.md`. The new repository-owned
reporter preserves public native lifecycle, suite/test graph, structured errors,
options and diagnostics. Independent read-only review found and then rereviewed
corrections for lossy nonfinite serialization, missing enclosing-module order,
omitted auxiliary late callbacks and late-console cap ordering. Native tests
also disproved the draft diagnostics-only dynamic-skip assumption; the spec now
requires retained unstarted mode as well as absent diagnostics.

Command: `node --test scripts/masterpiece/vitest-proof-reporter.test.mjs scripts/masterpiece/vitest-proof-reporter.mutation.test.mjs`.
Session 73018 TERMINAL exit 0: 54 PASS, 0 failed/skipped/cancelled,
3375.196ms. Five guard-removal tests pass original → catch mutant with explicit
assertion failure → pass unchanged original. The native cases use real installed
Vitest 4.1.10, isolated config and an empty application environment. Interruption
and late events currently have synthetic callback evidence only.

Raw log `/tmp/brightpath-r124-pending-proof.MeXvL0/vitest-proof-reporter-final-20260905.log`
SHA-256 `a7eaf7c4fcb79bad542dbbfe45f19b412f0b4821b21afaa9cba19ae634021ce9`.
Reporter SHA `04a85cba64df1e5ba3f8a05ff650e5bc86e0a98947a8638d30b987ec90e5b662`;
regression SHA `9929e9a5893dfb35e8d239dd0daa05edd0a0a11a4f2f0b4efef9b64f83e917d4`;
mutation SHA `acc6b084875d948664ae1176a526ca28b599e2acb7a5f221bb8c184019f6cd7b`.
Full fixture bindings, corrections and limits are in
`docs/audit/R124_NATIVE_VITEST_REPORTER_20260905.md`.

The four external bundle members are unchanged by this increment. Their old
Vitest parser/argv still require replacement plus independently reviewed exact
identity and reporter closure binding. -04/-05/-07/-08 remain OPEN; -06 closure
graph is also still open. No full-battery rerun was spent on this reporter-only
increment. No commits, pushes, deployments, production actions, zero anchor or
clean repeat. This is progress on the proof boundary, not application coverage
or shipping readiness.

## 2026-09-05 — Vitest consumer/identity/receipt/final-decision integration

The external builder now consumes the canonical report, requires reviewed
`vitest_identity`, fixes complete-name/location/project argv and file-binds the
reporter. Strict validation covers the full suite/test graph, exact root/file/
declaration, native options/diagnostics, single execution, unrelated errors and
first parsed assertion-origin frame. The specification and bundle README were
updated before qualification; no old bundle manifest is reused.

Independent bounded source review caught and rereviewed any-caller-frame RED
matching, unchecked skipped retry objects and lost execution-root context at
catalog final-decision replay. A real failing `FIXED_AT_HEAD` baseline proved
the latter after receipt/proof-set checks alone had passed. Explicit trusted
root context now survives all three log admission paths. Artifact/report cwd
is never its authority. The final test-only rereview confirmed native one-fact
controls are non-vacuous.

Command and exact member hashes are retained in
`docs/audit/R124_NATIVE_VITEST_REPORTER_20260905.md` (strict consumer section).
Final session 96008 TERMINAL exit 0, **7 methods PASS in 30.587s**. Includes 12
real installed Vitest scenarios, five in-memory consumer guard-removal mutants,
hostile exact-identity/schema checks, four executed synthetic-framework roles,
proof-set and final-decision acceptance, reporter-byte substitution rejection
and catalog foreign-checkout rejection for all roles. The native cases and
synthetic full-receipt fixture are distinct evidence scopes, not one claimed
native four-role proof execution.

Logs under `/tmp/brightpath-r124-pending-proof.MeXvL0/`:

| Log | SHA-256 |
| --- | --- |
| vitest-integration-final-v2-20260905.log | 92af0bab4ab74ab03b7d43e1ee278e68792384c5e9a259c2385d3dde04c5712b |
| vitest-final-decision-baseline-20260905.log (expected failing draft) | 6e8f86e4f26b0c4b9b9f5f1dadb12e6a507394af89f1c8b95999a9339ac34de9 |
| vitest-final-decision-corrected-20260905.log | 73191f546cdff36713b5b7dfae103462ec9b8a232d541f6b2b79fdbca87659a0 |

Next: role-aware reachable symlink closure (-06), clause-wide assertion-class
sweep (-05), remaining native interruption/late-process checks, then the full
settled-bundle battery and independent source/bundle admission. The closure
review identified the existing capture and four-role executor integration
points; no additional harness is needed. No full B3/CI/S7 rerun for this
increment, no CLOSED/zero/clean-repeat claim, no commit/push/deploy/owner action.

## 2026-09-05 — Reachable loader graph and plan-wide role closure

REVIEW-0905-06 is implemented in the existing external builder under amended
INV-VERIFY-046: explicit reachable alias/target graphs, optional absence/parent
identity, and a finite catalogue derived from all validated plan mechanisms.
Every source byte remains bound; only the active RED mechanism may carry its
reviewed unique mutation. Pre-child and post-child checks run inside the
mutation window before retained-inode restoration can conceal a substitution.

Independent read-only review caught and corrected group-local timestamp
handling that would falsely invalidate later groups, and Darwin fixed aliases
using relative targets. A separately reviewed delta binds the absent optional
root's parent. No further concrete defect was found within those bounded
reviews; this is not exhaustive bundle approval.

Exact source hashes, method names, incremental results, attack-fixture failure
and correction, final focused-batch result, and evidence limits are recorded in
`docs/audit/R124_LOADER_CLOSURE_20260905.md`. The final focused batch completed:
session 7859 TERMINAL exit 0, **12 tests PASS in 199.291s**, no errors or skips.
All four external member hashes remain unchanged from launch.
The two-group fixture executes eight synthetic-framework child roles;
it is protocol integration evidence, not native application test coverage.

The clause-wide other-framework assertion-class sweep and native interruption/
late-process coverage still precede full settled-bundle verification. Current
application coverage, complete Blueprint/register/applicability reconciliation,
central exact-tree verification, qualifying committed-launcher admission,
R122 roll-forward, zero anchor and two unchanged repeats remain required.
No full B3/CI/S7 rerun, commit, push, deployment, production-owner action or
shipping-readiness claim occurred in this increment.

## 2026-09-05 — Custom origin binding and native assertion investigations

The custom report's test file and RED origin now bind to the independently
admitted repository root; suffix-only foreign checkout matches refuse. The
root helper is shared with existing Vitest validation, and trusted root context
reaches final catalogue replay. INV-VERIFY-046 and the external README explicitly
state the relative-path base and prohibit report-supplied authority.

Session 3834 TERMINAL exit 0: **4 methods PASS in 55.584s**, covering exact/foreign
paths, restored-old-matcher mutation sensitivity, custom receipt replay and
Vitest four-role/final-decision integration. Bounded independent source rereview
found no defect. Raw log SHA is
`c92ae38de655135ea6176b74e998f22619ce37ab2431aafe2978f41115ed49da`.
Exact methods, source hashes and commands are in
`docs/audit/R124_ASSERTION_ORIGIN_20260905.md`.

The clause-wide independent review identified remaining Jest, Playwright, Deno
and Flutter class/origin issues. Native Jest diagnostics distinguish actual
matcherResult metadata from ordinary errors containing assertion words.
Independent native Dart/Flutter diagnostics establish isFailure and real
friendly stack shapes; their retained tool-output reconstructions do not
attest separate/empty stderr. Ordinary native Flutter runtime errors already
produce result=error and are rejected; the remaining gap is wrong assertion
origin and inconsistent class metadata, plus false rejection of direct fail().

New REVIEW-0905-09: actual repository-root Flutter invocation exits 1 before
tests because its pubspec is under apps/flutter. Native loading-test hidden
metadata is on testDone, whereas the parser and synthetic fixtures assume it
on testStart. Both must be repaired alongside package cwd/loader inputs and
native class/origin parsing before Flutter proof recipes can qualify.

This is progress, not closure of the overall class-wide finding or product
verification. No full expensive bundle/B3/CI/S7 rerun, commit, push, deployment,
owner action, zero anchor or clean repeat. Full shipping scope remains intact.

## 2026-09-05 — Flutter package invocation and native parser component

INV-VERIFY-046 now states the separate repository/process cwd and full native
identity contract. External code derives the package from the reviewed test's
real pubspec, uses package-relative canonical argv and separately attested
process_cwd, and reads native paired loading visibility and isFailure metadata.
Assertion origin comes from the immediate native friendly frame after supported
framework prefixes, never marker words or later caller frames.

Session 4498 TERMINAL0: **6 methods PASS143.490s**. That test snapshot preceded
the reviewer's negative-control refinement. Corrected native/control methods
were then run separately: session 29801 TERMINAL0, **2 methods PASS31.871s**.
Seven actual restricted-environment Flutter cases cover GREEN, direct/async RED,
helper and runtime negatives, direct fail(), and nested regex-literal identity.
Both deliberately disabled class/origin guards are detected. The corrected
helper control changes only reviewed assertion line6→2 and admits unchanged
native output, proving the original rejection's intended cause. Independent
bounded code and test-delta rereviews found no additional concrete issue.

Exact commands, method names, source/log hashes, snapshot distinctions and
limits: `docs/audit/R124_FLUTTER_PROOF_CONTEXT_20260905.md`.

REVIEW-0905-09 remains OPEN for complete native loader qualification. Installed
source review found ancestor package configuration and YAML includes, unexpected
no-HOME config paths, executable build/hooks caches, generated plugin inputs and
SDK stamp replacement during ordinary runs. Do not label all caches outputs or
claim complete native receipt qualification from these component tests. A
bounded independent design comparison is requested for fresh owned state versus
controlled cache transitions; it is engineering work, not an authority blocker.
No full expensive bundle/B3/CI/S7 rerun, commit, push, deployment, production-owner
action, zero or clean-repeat claim occurred. All product scope remains required.

## 2026-09-05 — Flutter configuration selection and private projection component

Under INV-VERIFY-046, toolchain attestations now select/bind the real ancestor
package config plus sibling graph and lower absences. New separate projection
and validation helpers resolve and relocate exact directory URIs using trusted
workspace/SDK/pub-cache namespaces. The executor does not yet consume that
projection: fresh workspace and SDK staging remain OPEN.

Session 97195 TERMINAL0: **9 methods PASS99.830s**, no skips/errors. Includes
selection insertion at four capture points, exact JSON transformation and
revalidation, identity/absence substitution, hostile URI controls, two guard
mutants, actual installed 214-package configuration and existing attestation/
four-role integration regressions. Independent bounded source rereview found
no new concrete defect after correcting encoded-control and late-insertion
issues. The installed asset-only packages corrected the draft spec's unjustified
requirement that every packageUri lib/ directory exist.

Evidence, source/log hashes and limits:
`docs/audit/R124_FLUTTER_CONFIG_PROJECTION_20260905.md`.
REVIEW-0905-09 is not CLOSED; native private four-role execution, source-to-report
mapping, extra config closure, SDK/cache state and final replay still need work.
No full expensive verification, commit, push, deployment, zero or repeat claim.

## 2026-09-05 — Flutter fresh catalogued-input copying component

INV-VERIFY-046 private input copying now allocates fresh owner-private roots,
streams pinned files into independent inodes with exact mode/mtime, bounds
growth before excess writes, applies only derived config projections, and
retains source/file/directory identities through final verification. Failure
keeps unsealed residue; a subsequent call cannot resume that tree.

Final focused batch: **15 methods PASS0.745s**, terminal exit 0, no skips/errors.
Includes fresh trees for four roles, real SDK/generated-source copies, original
input preservation, interruption, source/output/directory substitutions, late
projection and file-rehash injections, bounded growth, three staging guard
mutants and prior configuration regressions. Independent source review caught
and rereviewed directory-mode/identity, growth and late-output corrections.

Exact methods, evidence/source hashes and scope distinctions:
`docs/audit/R124_FLUTTER_INPUT_STAGING_20260905.md`.
This copies a supplied internal catalogue; it does not prove that catalogue's
completeness or execute a private native proof. Full inventory, SDK aliases,
startup writes, per-role mutation/report mapping and final replay remain OPEN.
No CLOSED finding, full expensive verification, commit, push, deployment, zero
or repeat claim. Full shipping scope and the active goal are unchanged.

## 2026-09-05 — Flutter SDK alias capture and private staging

INV-VERIFY-046 now has an explicit staging-only alias contract. The source graph
exports bound rows on opt-in without changing default semantics. Discovered
intermediate aliases are seeded until their complete target subtrees are
captured; copying requires all target members. Private links have derived
relative targets and separately retained identities. Source/private links and
exact entry sets are revalidated; publication trees still refuse symlinks.

Session75032 TERMINAL0: **25 methods PASS1.761s**, no skips/errors. Includes all
17 installed SDK aliases, copying/resolving five links in a complete 92 MB
Darwin framework subtree, incomplete-target/foreign/loop/identity negatives,
finite directory cycles, target-coverage guard mutation, and prior configuration,
copying and closure regressions. Original selected source graph remains unchanged.
Independent bounded source review found no additional concrete code defect;
tests were author-run, not independent runtime qualification.

Evidence, exact commands/methods, source/log hashes and limits:
`docs/audit/R124_FLUTTER_SDK_ALIASES_20260905.md`.
Complete trusted inventory, Flutter-loader compatibility, startup write boundary,
private per-role mutations/report mapping and final native receipts remain OPEN.
No CLOSED finding, full expensive verification, commit, push, deploy, zero or
repeat. The full shipping scope and active goal remain unchanged.

## 2026-11-09 — INV-CONC-005 portal source floor contracted by reviewed deletions

The full `ci-local-gates.sh` run on dev 8f7024edd, and again on a2ba60af3, failed gate [45a]. The portal had 2881 production sources against a floor of 2901, and 82 relevant calls against 86. Both floors were set at fa097efd1 (2026-09-21). The required PR checks do not run this gate, so the shrink went unseen when it landed.

`node scripts/check-browser-supabase-resolved-errors.mjs --update --reviewed-deletions fa097efd1` lists 42 portal production sources that fa097efd1 holds and HEAD does not (marketing: 0). They are the deliberately removed:
- generic offline mutation queue, replay and service worker (36b8838f3, LB-18, 2026-11-07, CLAUDE.md rule 6: never queue arbitrary HTTP mutations);
- client telemetry and monitoring providers;
- dead analytics and PWA components.

The 4 calls that left are offline-preload `getUser`, offline-replay `getSession` and two offline-replay `refreshSession`. All were inside the removed replay queue. The same scan holds 0 unchecked sites, 0 added sites, 0 unknown spellings and the exact inventory digest.

The new floors are portal 2881 files and 82 calls. Marketing rises from 22 to 24 files. A shrinking inventory does not certify replacement product behaviour or browser-session conformance.

## 2026-11-27 — INV-CONC-005 portal call floor recorded at zero, with an independent witness

Gate [45a] failed on bd519a79f (dev tip): `portal relevant call corpus shrank: 0 < 82 sites`. ADR-005 moved Portal sign-in, refresh, recovery, MFA and logout behind the NestJS BFF. Re-running the detector on the archived trees of 9068095e21^ and 9068095e21 counts 1 and 0 relevant portal calls; the last one was `auth.getUser` in `apps/portal/src/lib/bff/web-session/principal-identity.ts`, removed by 9068095e21 (feat(portal): run the portal on the ADR-005 BFF cookie session).

An independent plain-text search over portal and marketing production sources (no detector code) finds no `.auth.`/`.functions.` member call, no namespace alias and no import of a Supabase client module. What remains is type-only: `@supabase/supabase-js` `User`/`Session`/`SupabaseClient` types, `@/integrations/supabase/types` `Database` types, and `apps/portal/src/lib/auth/supabase-client.ts`, which constructs no client (a stand-in that throws on any member, `provider-sdk-disabled.ts`) and has no production importer. The remaining `supabase.auth.*` spellings are in comments.

`node scripts/check-browser-supabase-resolved-errors.mjs --update --note TEXT` recorded portal 0 calls (from 82) and raised the source floors to portal 4714 and marketing 26 files, with 0 unchecked, 0 added and 0 unknown sites and the exact inventory digest. Marketing stays at 0 calls. So that the zero is proven rather than assumed, the detector now also fails when a surface's relevant calls grow past the floor, and `scripts/check-browser-supabase-zero-witness.mjs` runs in gate [45a]: it fails when the detector reports zero while its own search finds an Auth or Functions call, alias or client import.
