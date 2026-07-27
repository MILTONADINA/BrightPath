# BrightPath Technical Debt Register

Generated: 2026-03-29
Last updated: 2026-06-10 (pre-launch audit reconciliation — drifted counts re-measured; evidence
in `docs/audit/GROUND_TRUTH.md` §4 and `docs/audit/findings/` per item)
Next review: Before 10th school onboards
Reviewer: Milton (CTO)

## Related Documents
- [docs/STACK_GAPS.md](STACK_GAPS.md) — Infrastructure and tooling gaps register
- [docs/CTO_AUDIT.md](CTO_AUDIT.md) — Code quality audit findings
- [docs/LAUNCH_STATUS.md](LAUNCH_STATUS.md) — Launch readiness checklist

---

## CRITICAL (Blocks Launch)

None. All critical items resolved.

## HIGH — CLOSED

| # | Item | Status | Date | Notes |
|---|------|--------|------|-------|
| H1 | npm vulnerabilities | CLOSED | 2026-06-10 | path-to-regexp RESOLVED — resolves to 8.4.2 (patched line; `npm ls path-to-regexp`). Workspace + backend audits now report **0 vulnerabilities** after the override refresh. MEASURED 2026-06-10, evidence: docs/audit/GROUND_TRUTH.md §1 + docs/audit/findings/code-quality.md CQ-1/CQ-2 (commit 0c69d469) |
| H2 | 52 models missing tenant_id | CLOSED | 2026-03-29 | 19 added, 16 platform-level (correct), 8 parent-protected (correct), 7 rejected (CTO approved), 2 skipped (ephemeral) |
| H3 | 48 Swagger decorators missing | CLOSED | 2026-03-29 | 894/894 (100%). All 79 undecorated endpoints fixed via scripts/add-swagger.cjs |
| H4 | 38 POST/PATCH endpoints missing DTOs | CLOSED | 2026-03-29 | Audit error: actual count was 1/323 (99.7%). The 1 remaining uses Partial<DTO> which inherits validation. |
| H5 | Flutter master channel | CLOSED | 2026-03-29 | Documented with tracking comments. Trigger: Flutter stable ships Dart 3.11 |

## HIGH — OPEN

| # | Item | Location | Effort | Trigger |
|---|------|----------|--------|---------|
| ~~H3~~ | ~~48 Swagger decorators missing~~ | ~~CLOSED~~ | ~~0h~~ | ~~Fixed: 894/894 endpoints documented~~ |
| ~~H4~~ | ~~38 mutation endpoints without DTOs~~ | ~~CLOSED~~ | ~~0h~~ | ~~Audit error corrected: 322/323 validated (99.7%)~~ |

## ARCHITECTURE — CLOSED

| # | Item | Status | Date | Notes |
|---|------|--------|------|-------|
| ARCH-2 | Financial soft delete | CLOSED | 2026-03-29 | Added deleted_at to payments, invoices, credit_notes, fee_structures, student_enrollments, grades |
| ARCH-3 | 9 raw Error throws | CLOSED | 2026-03-29 | All replaced with NestJS exceptions (UnauthorizedException, InternalServerErrorException) |
| ARCH-4 | Critical module tests | CLOSED | 2026-03-29 | 4 new suites: security, gdpr, platform, admin. 334→358 tests. |

## ARCHITECTURE — OPEN

| # | Item | Location | Effort | Trigger |
|---|------|----------|--------|---------|
| ARCH-1 | 45 direct fetch/axios in Portal (was "36"/"32" — converged on the Z8 command) | apps/portal/src/ | 4h | MEASURED 2026-06-11 (`audit/launch-final` @ c0de1682) with the **VERIFICATION.md Z8 command verbatim**: `grep -rEn '\bfetch\(\|axios\.' apps/portal/src --include='*.ts' --include='*.tsx' \| grep -vE 'tests/\|\.test\.\|apiFetch\|createFetch' \| wc -l` → **45** (the prior "36 across 19 files" used an unrecorded calibrated grep — now superseded). Hits are mostly LEGITIMATE-BY-CATEGORY (service-worker fetch, Supabase auth/OTP, third-party integrations, web-vitals beacons, the API client itself, health probes). NOTE: VERIFICATION.md Z8 baseline is also updated to 45. Remaining: per-line `// justified:` annotations + ESLint guard for new code. |
| AUD-1 | 82 `as any` casts | CLOSED | 2026-03-29 | 78 replaced with Prisma types, 4 documented (backup restore). 0 undocumented remaining. |
| AUD-2 | 12 god components (>500 lines) | CLOSED | 2026-06-10 | **0 portal files >500 lines.** MEASURED 2026-06-10, evidence: docs/audit/GROUND_TRUTH.md §4 + docs/audit/findings/observability-gaps.md §SG-16 (every formerly-listed 800-900-line file now measures 79-279 lines). |
| AUD-3 | 11 inline styles (style={{}}) — was 101 | apps/portal/src/ | 1h | MEASURED 2026-06-11 (`audit/launch-final` @ c0de1682) via `grep -rn 'style={{' apps/portal/src --include='*.tsx' \| grep -vE '\.test\.\|tests/\|__tests__' \| wc -l` → **11 across 8 files** (was reported 9/6-files; 0f5b3297 added RecipientsTab + BackupRestoreConsole). Triage the 11 per the sx-support rule — see STACK_GAPS §SG-17 for the file list. |
| AUD-4 | DOM accesses (pattern-dependent — see command) — was 221 | apps/portal/src/ | 2h | MEASURED 2026-06-11 (`audit/launch-final` @ c0de1682) — the prior "75" was unreproducible (no command was recorded). Pinning the producing command: `grep -rEn 'querySelector' apps/portal/src --include='*.ts' --include='*.tsx' \| grep -vE 'tests/\|\.test\.' \| wc -l` → **30** (querySelector/querySelectorAll sites, the actual replaceable surface); the broader `grep -rEn 'document\.' …` → 178 (includes legitimate document.title/addEventListener/createElement). The replaceable target is the **30** querySelector sites; remaining ones live in lib utilities (legitimate-exception category per observability-gaps.md §SG-21). Re-triage the 30. |
| AUD-5 | 3 Navigator.push in Flutter | CLOSED | 2026-03-29 | Replaced with go_router context.push(). Route /attendance/mark added. Re-verified 2026-06-10: grep → **0** (docs/audit/GROUND_TRUTH.md §3). |

## MEDIUM (Fix within 90 days)

| # | Item | Location | Effort | Notes |
|---|------|----------|--------|-------|
| M1 | Prisma 6.9 → 7.x upgrade | CLOSED | 0h | Upgraded with @prisma/adapter-pg; prisma.config.ts created. Now at **7.8.0** (MEASURED 2026-06-10, evidence: docs/audit/GROUND_TRUTH.md §1 — `backend/package.json`). |
| M2 | Remaining soft delete gaps | CLOSED | 0h | 6 new deleted_at columns: payments, invoices, credit_notes, fee_structures, student_enrollments, grades |
| M3 | E2E test workaround | .github/workflows/ | 2h | Blocked: needs dedicated test Supabase project |
| M4 | iOS build continues-on-error | `.github/workflows/ios-build.yml` | 2h | Blocked: sentry_flutter + workmanager CocoaPods compat |
| M5 | Lighthouse performance budget | Portal CI | 2h | Add .lighthouserc.json |
| M6 | Response shape inconsistency | backend services | 4h | STILL OPEN — MEASURED 2026-06-10, evidence: docs/audit/findings/backend-db.md BDB-12/BDB-13: **63** `{success:false}`-with-HTTP-200 sites + **16** query-POST endpoints returning 201. Now tracked as **STACK_GAPS SG-29** (envelope sweep). |
| M7 | Rate limiting on messaging | CLOSED | 2026-03-29 | @Throttle: 100 msg/day POST, 500 reads/hr GET. Extended 2026-06-10: heavy `/export/*` family now has its own tight throttle tier (was riding the global 120/min) — evidence: docs/audit/findings/backend-db.md BDB-14, fixed in commit 72c6215e (export suite 82 pass per code-quality.md closure log). |
| AUD-6 | Tier 1 module tests | CLOSED | 0h | 5 modules tested: owner (6), institution/PrePrimary (10), assessments (14), ai (13), payments (13). 334→413 tests. |
| AUD-6-REM | Institution sub-services | backend/src/institution/services/ | 6h | 3 untested: primary, jss, secondary. Pattern identical to PrePrimaryService. Add tests when feature work touches each. |

## LOW (Scheduled)

| # | Item | Location | Effort | Notes |
|---|------|----------|--------|-------|
| L1 | @types/node 22→25 | backend/package.json | 1h | Dev dependency only |
| L2 | Duplicate ErrorBoundary | CLOSED | 2026-03-29 | Deleted unused root ErrorBoundary.tsx (80 lines). Kept shared/ErrorBoundary.tsx (171 lines, used in App.tsx). |
| L3 | WhatsApp stub | supabase/functions/ | 0.5h | Document activation checklist |
| L4 | Console.log instances | CLOSED | 2026-03-29 | Already resolved — production-logger.ts exists, console.log is guarded by isDev. |
| L5 | Portal Realtime messaging | **OPEN** | re-opened 2026-06-11 | **Cross-register contradiction resolved in favor of measurement** (this row previously said CLOSED but STACK_GAPS §SG-18 says STILL-OPEN). MEASURED 2026-06-11 (`audit/launch-final` @ c0de1682): `grep -rn 'useRealtimeMessages' apps/portal/src --include='*.ts' --include='*.tsx' \| grep -vE '\.test\.\|tests/'` → the ONLY non-test reference is the hook's own definition (`hooks/useRealtimeMessages.ts:23`); no messaging page imports it. The hook is scaffolded but wired into nothing. Single status owner = **SG-18**. Closing criterion: a messaging page imports the hook after the RLS precondition on `conversation_messages`. |

## DEFERRED (Intentional — with trigger conditions)

| # | Item | Trigger | Documented |
|---|------|---------|-----------|
| D1 | iOS app signing | Apple Developer enrollment ($99) | docs/LAUNCH_STATUS.md |
| D2 | Custom domains | Domain purchase day | docs/deployment/DOMAIN_SETUP.md |
| D3 | Serverless cache at scale (was "Redis on Render" — OBSOLETE: `render.yaml` deleted in the Render→Vercel migration; no redis dep exists) | >50 concurrent users (consider Upstash via Vercel Marketplace) | backend/src/cache/cache.service.ts — MEASURED 2026-06-10, evidence: docs/audit/findings/observability-gaps.md §SD-3 |
| D4 | Africa's Talking live | Confirm non-sandbox + live test SMS (credentials now set in Vercel prod — observability-gaps.md §SD-4) | backend/.env |
| D5 | M-Pesa live | Safaricom Go Live approval | supabase/functions/ |
| D6 | Prisma v7 upgrade | CLOSED | At **7.8.0** (MEASURED 2026-06-10, evidence: docs/audit/GROUND_TRUTH.md §1) |

---

## Summary

| Severity | Open | Closed | Deferred | Total |
|----------|------|--------|----------|-------|
| Critical | 0 | 0 | 0 | 0 |
| High | 0 | 5 | 0 | 5 |
| Architecture | 3 | 6 | 0 | 9 |
| Medium | 5 | 4 | 0 | 9 |
| Low | 3 | 2 | 0 | 5 |
| Deferred | 0 | 0 | 5 | 5 |
| **Total** | **11** | **17** | **5** | **33** |

(Counts re-derived **2026-06-11** mechanically from the section tables above, on `audit/launch-final` @ c0de1682.
Medium = M3/M4/M5/M6/AUD-6-REM open, M1/M2/M7/AUD-6 closed (5/4/9). Low = L1/L3/L5 open, L2/L4 closed
(3/2/5) — L5 re-opened this pass to resolve the SG-18 cross-register contradiction. The DEFERRED count
is D1–D5; D6 is a CLOSED duplicate of the Prisma-7 closure and is NOT counted in the Deferred total.
The 7 "Audit residuals" rows (BDB-5/8/9/17, FE-8, GRD-1, GRADES-P2002) are tracked separately below and
are NOT folded into these severity totals. Infrastructure/ops gaps live in STACK_GAPS.md.)

## Architecture Health Scores (scores frozen at Post-Remediation 2026-03-30; Notes re-measured 2026-06-10 where the audit produced evidence)

Numeric scores are NOT re-derived — the 2026-06-10 audit measured facts, not scores, and the
no-score-inflation rule forbids changing a score without a measured basis. Where a row's Notes
carry "MEASURED 2026-06-10", the claim was re-verified against `docs/audit/` evidence.

| Area | Sprint 1 | Post-Fix | Delta | Notes |
|------|----------|----------|-------|-------|
| Backend architecture | 8.5 | 9.5 | +1.0 | MEASURED 2026-06-10: Prisma **7.8.0**; Phase-3 audit found 1 HIGH (negative payments) + 2 N+1 hot paths — all closed with tests (backend-db.md BDB-1/2/6/7; commits 1537c7c7, e8d9f411 per code-quality.md closure log) |
| Database design | 8.0 | 9.0 | +1.0 | MEASURED 2026-06-10: zero Float money columns; grades/enrollments hard-delete gaps found and closed (BDB-3/4, commit 266c2cd3, full 10,531-test suite pass); 3 composite indexes pending owner-approved migration (BDB-11) |
| API surface | 8.5 | 9.5 | +1.0 | MEASURED 2026-06-11 (`audit/launch-final` @ c0de1682, post-Waves-B/C/D + 0f5b3297): `backend/openapi.json` now has **1,364 operations / 1,081 paths** (python count of `paths` × http-method keys) — supersedes the pre-Wave "1,134 ops / 898 paths" snapshot. OpenAPI freshness CI gate added (BDB-10, commit 6dd1069d); envelope hygiene remainder tracked as SG-29 |
| Portal architecture | 7.0 | 8.5 | +1.5 | MEASURED 2026-06-11 (`audit/launch-final` @ c0de1682): **0 god-COMPONENTS >300 lines** (7 exempt generated/constant/role-map files remain >500 by design — see SG-16); inline styles 101→**11** (AUD-3); querySelector DOM accesses → **30** (AUD-4). CAUTION: Phase-4 found 2 HIGH (FE-1 /students renders empty against 18 returned records; FE-2 logout leaves React Query cache cross-account) — see findings/frontend.md; NOT yet verified closed |
| Flutter architecture | 9.0 | 9.5 | +0.5 | MEASURED 2026-06-10: 0 Navigator.push (GROUND_TRUTH §3); sync-queue crash-recovery + reactivity findings closed with 6 regression tests (flutter.md FLT-1/2/3, commit 0cff53d3, 1,873 pass); l10n adoption gap → SG-26 |
| Code consistency | 8.0 | 9.5 | +1.5 | 0 undocumented as-any, explicit Prisma types, error handling standardized (2026-03-30 basis; not re-scored) |
| Performance posture | 9.0 | 9.5 | +0.5 | MEASURED 2026-06-10: dashboard N+1s eliminated (e8d9f411); exports throttled (72c6215e); k6 suite exists but has never been run (SG-12) |
| Test coverage | 4.0 | 8.0 | +4.0 | MEASURED 2026-06-11 (`audit/launch-final` @ c0de1682): backend **660 suites / 11,595 tests** (`npx jest --silent` full run; supersedes the pre-Wave "10,515 tests" / "504 suites" snapshot), gate 99/99/99/80 ENFORCED; portal 59.86/46.15/54.14/62.24 with ratchet floors now real in CI (CQ-4, c439cfe2); Flutter 94.22% testable-code floor pass (CQ-5, 0e9279b9) |
| Security posture | 10.0 | 10.0 | 0 | MEASURED 2026-06-10: Phase-2 sweep (findings/security.md) found 1 HIGH IDOR (legacy messages cluster) + 5 MED/LOW — all closed with 502 passing tests (commit 972339ac); core authZ re-verified fail-closed (9 clean checks). History purge of rotated keys → SG-28 |
| **Overall** | **8.25** | **9.25** | **+1.0** | Scores frozen 2026-03-30. The 2026-06-10 audit found-and-closed the issues noted above; open remainder lives in STACK_GAPS.md (SG-4 CRITICAL backups + owner key-drops) |

## Audit residuals (added 2026-06-10, gatekeeper completeness pass — evidence: docs/audit/findings/)

| ID | Sev | Item | Trigger |
|---|---|---|---|
| BDB-5 | MED | clinic_visits hard delete; table lacks deleted_at (medical records). Needs a column MIGRATION (guarded zone) + read sweep, mirroring the grades pattern (266c2cd3) | owner migration approval batch |
| BDB-8 | LOW | per-item create loop in template seeding → createMany | next perf pass |
| BDB-9 | LOW | money arithmetic uses rounded JS floats (consistent, bounded) instead of Prisma.Decimal end-to-end | finance-ledger hygiene pass (with SD-5 M-Pesa Go-Live prep) |
| BDB-17 | LOW | unbounded-allowlist: 3 in-memory aggregations → DB groupBy; 2 platform-wide fetches with weak bounds | next perf pass |
| FE-8 | LOW | /students stat cards render "0" when the stats API fails (cosmetic; list itself shows the error state) | next portal UX pass |
| GRD-1 | LOW | hook blind spot: god-files-guard checks pre-format length; the PostToolUse formatter can push a file over the limit afterward (caught by the CI gate, as on 0cff53d3) | accept — CI gate is the backstop |
| GRADES-P2002 | LOW | grades-grading createMany into a tombstoned unique slot raises the same duplicate error a live duplicate raises today (single-create + upsert paths restore correctly) | next grades hygiene pass |
