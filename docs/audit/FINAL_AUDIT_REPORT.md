# BrightPath — Final Pre-Launch Audit Report

Engagement: "Final Pre-Launch Audit & Hardening" (corrected master prompt, executed 2026-06-10)
Branch: `audit/fable5-final` (19 commits off `main` @ `eaecbb35`, which itself merged the native-readiness PR #158 with all 20 CI checks green)
Verification authority: `docs/audit/VERIFICATION.md` (the canonical re-runnable battery) + the independent gatekeeper walk in `docs/audit/findings/verification-log.md`.

---

## 1. Executive verdict

**BrightPath is launch-ready on the code side — every finding from all seven audit streams is fixed-and-verified or registered with an explicit trigger — but full launch sign-off is blocked by three OWNER actions** (§7): the GitHub Actions secrets (until `DATABASE_URL` lands, the platform has **no database backups**), the two guarded-zone migration approvals, and the on-device items in `docs/NATIVE_LAUNCH_PENDING.md`. None of the blockers is code.

## 2. Measured scorecard vs prior claims

| Dimension | Prior claim | Measured (2026-06-10) | Evidence |
|---|---|---|---|
| Backend tests/coverage | "9.5+/10" (unverified) | **10,531 tests / 505 suites; 99.5+/81+/99.5+/99.6+ vs enforced 99/99/99/80 gate** | gatekeeper B3/B4 |
| Portal | thresholds 90/80 "configured" | **59.86/46.15/54.14/62.24 measured; gate was DEAD-LETTER → reset to ratchet floors + weekly CI job** | GROUND_TRUTH §5, commit c439cfe2 |
| Flutter | — | **1,873+ tests; 94.22% testable-code coverage vs the 90% CI floor** | F2/F5 |
| Routes | "~56 portal routes" | **370 crawl-inventoried; 360-route live crawl: 0 crash/404/JS/click-crash** (5 expected school-admin 403s) | crawl 2026-06-10, L2 |
| Dependencies | "path-to-regexp CVE is the only residual" | claim **refuted then cleared**: it was already fixed (8.4.2), and the real 18 moderate CVEs (workspace 6 + backend 12) are now **0/0** | CQ-1/2, commit 0c69d469 |
| Secrets | "purge held" (unverified) | working tree **clean** (placeholders/fixtures only; real envs untracked); 186 history findings = rotated residue → SG-28 | pentest.md step 2 |
| Accessibility | — | axe **0 critical / 0 serious** on probed routes after fixes | FE-7, commit 386397de |
| API surface | "900+ endpoints" | **898 OpenAPI paths / 1,134 operations vs 1,155 decorators** (gap = 3 deliberate @ApiExclude cron routes) + CI freshness gate | BDB-10, commit 6dd1069d |
| Health scores table (TECH_DEBT) | 9.5 overall | **FROZEN, not re-scored** — no measured scoring basis; re-derive post-launch from this report's evidence | docs-reconciliation.md |

## 3. Findings ledger (38 findings, 7 streams — every one dispositioned)

**CRITICAL (1):** SG-4 — every daily DB backup since creation was a ~20-byte empty gzip (`DATABASE_URL` secret never configured; no pipefail; the size check passed on a gzip header). Workflow now fails loudly + verifies integrity (gunzip -t, 100KB floor, pg_dump header, ≥100 CREATE TABLE). **Restores become possible only after the owner adds the secret.** `6189ba5b`

**HIGH (7, all CLOSED):**
- SEC-1 messages IDOR (any tenant member could read others' private messages by UUID) → participation-scoped, 404-no-oracle, regression-tested. `972339ac`
- BDB-1 negative payment amounts created `completed` payments that *decremented* invoice ledgers → all financial DTO amounts bounded + validation tests. `1537c7c7`
- FLT-1 sync ops stuck in `syncing` after an app kill were orphaned forever (silent offline data loss) → init() recovery, idempotent replay. `0cff53d3`
- FLT-3 sync counters were a login-time snapshot → ChangeNotifier + live provider. `0cff53d3`
- FE-1 `/students` always rendered empty (envelope mismatch) + the root cause: the list DTO rejected the filters the controller reads (silent 400s for every filtered caller) → both sides fixed, live-verified 18 rows. `386397de`, `35404b52`
- FE-2 logout kept the React Query cache → cross-account tenant-data bleed on a shared tab (runtime-proven) → clear() + IDB flush + sessionStorage sweep + regression test. `386397de`
- Release-workflow silent failure: a missing secret became an empty dart-define → a signed, fully non-functional APK → preflight gate. `6189ba5b`

**MEDIUM (10, all CLOSED):** SEC-2 filter-injection primitive hardened; SEC-3 prod CORS localhost gate; BDB-2 six more money DTOs bounded; BDB-3/4 grades+enrollments soft-delete **with the full 94-read-site sweep + tombstone-restore** (naive flip would have resurfaced deleted rows — 0/86 reads filtered before); BDB-6/7 the two dashboard N+1s; FLT-2 corrupt-queue startup crash-loop guard; CQ-1/2 the 18 CVEs; CQ-4 dead-letter portal gate; M6/SG-29 envelope sweep (8 error sites → proper exceptions incl. the PWA-sync bug where failed pushes were marked synced; 21 legitimate negative-outcomes annotated; 11 query-POSTs → 200). `d2389292`

**LOW (12, all CLOSED):** SEC-4 tracked dev env untracked; SEC-5/6 noted (auth-zone observation; 3-of-392 `Record` bodies validated downstream); FLT-6/7/8/9 (back-stack, queue-full UX, message-image optimization + a mid-build setState hazard, Sentry roles) `4d771b74`; exports throttle tier `72c6215e`; FE-5/6/7 (storage survivors, axe serious ×2 rules); reports/ gitignore; FLT-5 minSdk comment drift, BDB-15 duplicate global interceptor, BDB-16 dead unscoped query, BDB-18 payment-vs-deleted-invoice guard (post-gatekeeper batch); SEC-6 verified CLOSED-as-designed (the it.each(ALLOWED_SYNC_TABLES) whitelist tests + exact-list assertion make the delegated validation regression-proof).

**OPEN — register entries with explicit triggers (no silent deferrals, 8):** SG-26 l10n adoption is zero in screens (7 translated locales exist + RTL works — post-launch i18n sprint) · SG-27 payment-journey E2E (HIGH register priority; **before M-Pesa Go-Live**) · SG-28 history secret purge (owner decision — destructive filter-repo; keys rotated, tree clean) · SG-29 residual auth-zone envelope sites (10, guarded) · 3 composite-index migrations (guarded) · grades `createMany` tombstone-slot P2002 (GRADES-P2002) · BDB-5 clinic_visits soft-delete column (guarded migration) · BDB-8 seeding createMany · BDB-9 Decimal-ledger hygiene · BDB-17 allowlist aggregations · FE-8 stat-card zeros (cosmetic) · GRD-1 guard post-format blind spot (CI gate is the backstop). All carry TECH_DEBT entries + triggers ("Audit residuals" table, 2026-06-10).

## 4. Pentest summary (rules of engagement honored — no production scanning)

Executed: SAST (semgrep invariants + gitleaks tree/history), dependency audit (0 CVEs), authN/Z probes (401/403 fail-closed; role matrix partially via the crawl), token security (alg:none / tampered-sig / garbage all rejected; HS256, 1h TTL, correct aud). **No exploitable finding in any executed step.** Staging-gated (one owner approval away): two-tenant IDOR probes, ZAP active, sqlmap (negative pre-result: zero raw/unsafe SQL — all tagged templates), k6 load, outage sims. Full detail: `findings/pentest.md`.

## 5. Regression guards now standing (the issue-classes cannot silently return)

1. **PreToolUse hooks** (live in `.claude/settings.json`, self-tested deny/allow): god-files; invariants (secrets, `supabase.from(` in clients, `Navigator.push`, Float-money, console.log, unjustified `as any`); dangerous-bash (rm -rf, force-push main, destructive SQL at non-local, `--no-verify`) — with prose-stripping so commit messages can't false-positive (learned live).
2. **CI gates:** god-files (4 steps) · unbounded-queries · **OpenAPI freshness** (controller/DTO change ⇒ spec change) · **Flutter 90% testable-coverage floor** · portal coverage ratchet (weekly full instrumented run) · backend coverage 99/99/99/80 · backup-integrity verification · release-secret preflight.
3. **semgrep invariants** (`.claude/semgrep/`) validated, CI-able.
4. **The battery itself**: `docs/audit/VERIFICATION.md` — every claim's exact re-run command, calibrated (incl. the L2 crawl expectation and the F5 floor calc whose absence let a regression reach CI once).

## 6. Verification & Definition of Done

The independent gatekeeper's full walk (fresh re-runs of every gate incl. the complete backend and Flutter suites) is recorded in `docs/audit/findings/verification-log.md`. Summary: see that log's final verdict table — the engagement closes as **DONE-pending-owner-items** only if every code-side line is PASS there; any FAIL reopens the relevant finding.

## 7. Owner action items

> **UPDATE 2026-06-10 (owner-action session): items 1, 2, and the SEC-5/SG-28
> decisions below are now DONE — executed with full owner authorization.**
> Completed: all 5 Actions secrets set + stale RENDER hook deleted; the FIRST
> REAL BACKUP verified (4.4 MB / 450 tables, integrity checks pass — SG-4
> CLOSED); the migration column-rename applied; the 3 composite indexes + the
> clinic_visits `deleted_at` column applied to prod and code-swept (BDB-5/11
> CLOSED); SEC-5 issuer fail-fast shipped + live-verified (wrong-issuer → 401);
> SG-28 RISK-ACCEPTED (rotated secrets, no history rewrite); cross-tenant IDOR
> probed live (PASS). Still genuinely owner/hardware-gated: native on-device
> E2E + low-end/3G load + store submission (need your device + Apple/Play
> accounts + the release keystore), and the local-stack-dependent ZAP/k6 (need
> SG-30 migration reconciliation). Original list retained below for the record.

### Original list (for the record)

1. **GitHub Actions secrets** (Settings → Secrets → Actions): `DATABASE_URL` (**backups are impossible until this lands** — then run the Database Backup workflow once and confirm the integrity step passes), `API_BASE_URL`, `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SENTRY_DSN` (else release APKs ship without crash reporting — SG-5).
2. **Guarded-zone approvals:** (0) SEC-5 — decide whether SUPABASE_URL becomes a fail-fast boot requirement so JWT issuer validation is always enforced (auth zone, observation-only finding); (a) the 2-column rename in `supabase/migrations/20260207000003_assign_role_to_test_user.sql` (`app_metadata`→`raw_app_meta_data`, `user_metadata`→`raw_user_meta_data`) — unblocks the local staging stack and with it the gated pentest steps; (b) the 3 composite-index migrations (BDB-11) and the clinic_visits deleted_at column (BDB-5).
3. **Rotate** the local Redis/Meilisearch dev keys if `backend/.env.development` was ever shared (it was tracked until `972339ac`).
4. **Decide SG-28**: git-history purge (filter-repo) of the rotated-secret residue — destructive rewrite, your call.
5. The standing native-launch items: on-device E2E + low-end/3G pass + store submission (`docs/NATIVE_LAUNCH_PENDING.md`).
6. External-service keys when ready: UptimeRobot (SG-9), Resend/SPF/DKIM (SG-1), support widget (SG-7), PostHog prod key (SG-8).

---
*Produced by the audit engagement of 2026-06-10. Every claim above links to a command + raw output in `docs/audit/` — if you find one that doesn't, that's a defect: file it.*
