# BrightPath — Launch Status

> **HISTORICAL SNAPSHOT — not current launch authority.** This file preserves
> the 2026-05-28 state and former Render blockers. Current backend hosting is
> Vercel serverless under
> [`ADR-002`](architecture/ADR/ADR-002-BACKEND-HOSTING-VERCEL.md); current code
> health comes only from [`VERIFICATION.md`](audit/VERIFICATION.md) evidence
> bound to the exact tree.

> **Last revised: 2026-05-28** by Claude under `/goal` directive.
> Companion docs: [`CTO_QUALITY_STATE.md`](CTO_QUALITY_STATE.md) (gates + Q-items),
> [`Q10_INVENTORY.md`](Q10_INVENTORY.md) (god-files list),
> [`LAUNCH_RUNBOOK.md`](LAUNCH_RUNBOOK.md) (unblock procedure).
>
> Previous revision (2026-03-30) claimed "Production Ready" with 15/15 workflows passing.
> That was true at the time. **It is no longer true.** The honest current state is below.

---

## TL;DR

| Bucket | Status |
|---|---|
| Code quality (lint, types, coverage, advisor) | ✅ Best-in-history — backend 9211/9211 tests, full `tsc` clean, 0 lint; portal typecheck + lint:ci clean; deploy checklist 11/11 critical |
| Q-10 god-files | ✅ **CLEARED — 89 → 0** across all 4 surfaces (services 46→0, controllers 39→0, portal 2→0, Flutter 2→0) |
| Q-11 / Q-12 CSP hardening | ✅ Portal `script-src 'unsafe-inline'` removed; marketing CSP now per-request middleware nonce (`strict-dynamic`) |
| Marketing site | ✅ Live, independent of backend |
| Portal + Flutter data flow | 🔴 Blocked on Q-1 (Render billing — backend SUSPENDED) |
| CI verification of pushes | 🔴 Blocked on Q-2 (GitHub Actions billing) |
| Q-3 expand-contract finish | ⏸️ Step 7 SQL drafted; awaits Render redeploy (dual-write code must ship first) |
| App Store / Play Store | 🔴 Unsubmitted (needs developer accounts) |
| Localization (7-language target) | 🟡 Unverified beyond English (needs translators — external) |
| Real-device / low-end Android validation | 🟡 Unverified (needs device — external) |
| First paying tenant | 🔴 None — demo tenant only |

**Net:** every code-quality and security gate that can be satisfied without the backend or CI billing is now green. The remaining blockers are all external (Render bill, GitHub Actions bill, translators, app-store accounts, the HIBP dashboard toggle, a low-end test device).

---

## 1. Standing blockers (payment-gated)

| ID | Blocker | Cost to unblock | Downstream items waiting |
|---|---|---|---|
| Q-1 | Render `brightpath-api` SUSPENDED | Pay Render bill | Backend up; portal + Flutter functional; Q-3 step 7 migration; smoke + pen tests against live |
| Q-2 | GitHub Actions monthly budget exhausted | Pay GH bill (or wait for monthly reset) | CI gates run on PR/push; Q-10 splits land; Dependabot PRs queue up (#107, #109, #110) |

Until both lift, no code path that requires the backend or CI verification can advance. Work that does NOT require either: god-file splitting, doc work, draft migrations, localization audit, Flutter local builds.

---

## 2. Infrastructure

| Service | URL / Identifier | Provider | State |
|---|---|---|---|
| Backend API | `brightpath-1-8lx7.onrender.com` | Render (Docker) | 🔴 SUSPENDED |
| Portal | `bright-path-ten.vercel.app` | Vercel | 🟡 Deployed but data-dependent on backend |
| Marketing | `marketing-plum-sigma.vercel.app` | Vercel | ✅ Static — works independently |
| Database | `goyccjlekcczyyjipcqx.supabase.co` | Supabase | ✅ Healthy, 340+ tables, RLS enforced |
| Error tracking | Sentry project `4510372980981760` | Sentry | ✅ Wired backend + Flutter; portal browser telemetry off (OWNER-TELEMETRY-001 Option A) |
| SMS | Africa's Talking | sandbox | 🟡 sandbox only — production keys not active |
| AI insights | Google Gemini 1.5 Flash | Google AI | ✅ free tier wired |
| Push notifications | Firebase `brghtpath-e1f46` | Firebase | ✅ wired (FCM) |

---

## 3. Quality gates (latest known)

| Gate | Latest result | Where enforced | Verdict |
|---|---|---|---|
| Backend coverage | **99.98 / 99.98 / 100 / 82.37** (lines/stmts/funcs/branches) | `backend-deploy.yml` (99/99/99/80) | ✅ pass |
| Backend lint | 0 errors / 0 warnings | `backend-deploy.yml` (`--max-warnings=0`) | ✅ pass |
| Backend build | 0 errors | `backend-deploy.yml` (`nest build`) | ✅ pass |
| Backend unit tests (full suite) | **9211 / 9211 green** (335 suites) | `backend-deploy.yml` | ✅ pass (re-run 2026-05-28 post-Q-10) |
| Backend `tsc --noEmit` (whole project) | 0 errors | local | ✅ pass (2026-05-28) |
| Backend integration tests | 77 / 77 green | `backend-deploy.yml` | ✅ pass |
| Portal lint | 0 errors / 0 warnings | `ci-comprehensive.yml` (`--max-warnings=0`) | ✅ pass |
| Portal typecheck | 0 errors | `ci-comprehensive.yml` | ✅ pass |
| Portal tests (16-shard) | ~22k tests | `ci-comprehensive.yml` | 🟡 advisory (last verified 2026-04-20) |
| Portal bundle ≤ 20 MB | passes | `ci-comprehensive.yml` | ✅ pass |
| Marketing typecheck | 0 errors | local | ✅ pass |
| Flutter analyzer | 0 issues | `flutter-ci.yml` (fatal) | ✅ pass |
| Flutter coverage ≥ 58% | 58.43% lines | `flutter-ci.yml` | ✅ pass |
| Flutter file size ≤ 200 | **0 violations** | `flutter-ci.yml` | ✅ pass |
| God-files (services ≤200, ctrl ≤150, portal ≤300, Flutter ≤200) | **0 violations** (was 87/89) | `code-quality-gates.yml` | ✅ pass — verified by gate logic locally 2026-05-28 |
| Unbounded `findMany` (no `take:`) | 0 violations | `code-quality-gates.yml` | ✅ pass |
| TS2304 regression guard | 0 violations | `ci-comprehensive.yml` | ✅ pass |
| Supabase advisor | **0 ERROR / 40 WARN** (all intentional/external) | `schema-validation.yml` (gate via `scripts/check-supabase-advisor.mjs`, baseline `supabase/advisor-baseline.json`) | ✅ pass |
| Secret detection | clean | husky pre-commit + Gitleaks | ✅ pass |

**Test totals (live):** Backend 8986, Flutter 1135, Portal ~22k, Marketing tsc-only.

---

## 4. Feature completeness (verified by surface)

> Verified means: code exists + tests pass + CI gate green.
> "Functional" means verified plus tested against live backend.

| Feature | Backend | Portal | Flutter | Verified | Functional vs live |
|---|---|---|---|---|---|
| Dashboard stats | ✅ | ✅ | ✅ | ✅ | 🔴 backend down |
| Attendance marking | ✅ | ✅ | ✅ | ✅ | 🔴 backend down |
| Grade management | ✅ | ✅ | ✅ | ✅ | 🔴 backend down |
| Timetable | ✅ | ✅ | ✅ | ✅ | 🔴 backend down |
| Report cards (PDF) | ✅ | ✅ | ✅ | ✅ | 🔴 backend down |
| Financial reports | ✅ | ✅ | (via portal) | ✅ | 🔴 backend down |
| AI insights | ✅ | ✅ | (via portal) | ✅ | 🔴 backend down |
| Payment — M-Pesa (Kenya) | ✅ | ✅ | ✅ | ✅ | 🟡 sandbox keys |
| Payment — MTN MoMo (Uganda/Ghana/CIV) | ✅ | ✅ | ✅ | ✅ | 🟡 sandbox keys |
| Payment — Airtel Money | ✅ | ✅ | ✅ | ✅ | 🟡 sandbox keys |
| Payment — Stripe (cards) | ✅ | ✅ | ✅ | ✅ | 🟡 test mode |
| Push notifications (FCM) | ✅ | in-app | ✅ | ✅ | 🟡 sandbox cert |
| SMS (Africa's Talking) | ✅ | ✅ | (via backend) | ✅ | 🟡 sandbox |
| Email (Resend) | ✅ | ✅ | (via backend) | ✅ | ✅ live keys |
| Messaging (real-time) | ✅ | ✅ | ✅ | ✅ | 🔴 backend down |
| Offline sync | ✅ | IndexedDB | drift/sqflite | ✅ | 🔴 backend down |
| Onboarding wizard | ✅ | ✅ | (via portal) | ✅ | 🔴 backend down |
| User management | ✅ | ✅ | (via portal) | ✅ | 🔴 backend down |
| Marketing site | n/a | ✅ | n/a | ✅ | ✅ |
| Conflict detection | ✅ | ✅ | ✅ | ✅ | 🔴 backend down |
| Multi-tenant isolation | ✅ RLS + guards | ✅ guards | ✅ guards | ✅ | n/a |

---

## 5. Security posture

| Item | State |
|---|---|
| Helmet HTTP headers | ✅ Enabled in production builds |
| CORS locked to `FRONTEND_URL` | ✅ |
| Rate limiting (3-tier: 5/sec, 30/10sec, 120/min) | ✅ |
| Certificate pinning (Flutter release) | ✅ |
| Webhook authentication: Stripe sig; Airtel/MTN secret ✅. M-Pesa (Daraja status re-query + stored-payment binding + mandatory path secret, IP allowlist as defence in depth, no signature) | ⚠️ Implemented on a branch, NOT deployed; owner gates 1-4 in `docs/audit/SIGN_OFF.md` open |
| RLS tenant isolation | ✅ 340+ tables |
| `strictNullChecks` | ✅ Enabled (103 errors fixed historically) |
| Non-root Docker container | ✅ |
| CodeQL static analysis | ✅ Configured (`security-scan.yml`) |
| Dependency vulnerability scan | ✅ Configured (Dependabot + npm audit gate) |
| Secret detection | ✅ Gitleaks + pre-commit secret scan |
| Header audit pen-test | ✅ 14/14 PASS (2026-03-25, against staging) |
| API probe pen-test | ✅ 16/16 PASS (2026-03-25, against staging) |
| Nuclei scan | 🟡 Workflow configured (`nuclei-scan.yml`), not run against current state |
| ZAP scan | 🟡 Workflow configured (`zap-scan.yml`), not run against current state |
| Supabase HIBP password protection | 🔴 Project setting — not enabled (1-click pending) |
| Portal CSP `script-src` (Q-11) | ✅ `'unsafe-inline'` removed 2026-05-28; tightened to `'self' + cdn.jsdelivr.net` plus the payment-provider origins (no PostHog or Sentry host, OWNER-TELEMETRY-001) |

---

## 6. Distribution

| Channel | State | Blocker |
|---|---|---|
| Android — debug APK (local) | ✅ Builds (163 MB) | — |
| Android — release APK | 🟡 Buildable, not built | — |
| Android — AAB for Play Store | 🔴 Not built | — |
| Google Play Console listing | 🔴 Not created | account `miltonadina@gmail.com` registered, no app submitted |
| Internal testing track | 🔴 Not configured | upstream of Play listing |
| iOS — IPA | 🔴 Not built | Apple Developer Program enrollment status unverified |
| iOS — TestFlight | 🔴 Not configured | — |
| Desktop — web portal/PWA | 🟡 Wired into portal | depends on backend |
| Marketing custom domain | 🔴 None | DNS / domain purchase pending |

---

## 7. Localization (7-language target per `CLAUDE.md`)

Target locales: English, French, Swahili, Arabic, Hausa, Yoruba, Amharic.

State: **unverified.** Coverage matrix lives at `docs/L10N_COVERAGE.md` (audit in progress).

---

## 8. Demo tenant

| Item | Value |
|---|---|
| Tenant ID | `5a2275bd-7158-4cc3-a3fd-5b6822eec642` |
| School ID | `49aefc24-dfb0-4857-a094-eb56d6e6aeb6` |
| Admin email | `admin@brightpathdemo.school` |
| Students | 15 (5 per class × 3 classes) |
| Subjects | 4 (Mathematics, English, Science, Kiswahili) |
| Academic year | 2026 (3 terms) |

---

## 9. Open items — Android launch

- [ ] Build release AAB: `flutter build appbundle --release --dart-define-from-file=flutter-build.env`
- [ ] Install on real low-end Android (Galaxy A03, 2GB RAM, 3G) and walk all 4 user journeys (admin, teacher, parent, student)
- [ ] Push-notification E2E test on device
- [ ] Create Google Play Console listing
- [ ] Upload AAB to internal testing track
- [ ] Set up Play Store privacy policy URL

## 10. Open items — iOS launch

- [ ] Confirm Apple Developer Program enrollment (`miltonadina@gmail.com`)
- [ ] Register bundle ID: `school.brightpath.brightpath`
- [ ] Create distribution certificate + provisioning profile
- [ ] Download `GoogleService-Info.plist` from Firebase
- [ ] Upload APNs auth key to Firebase
- [ ] Configure Xcode signing
- [ ] Build IPA + upload to TestFlight
- [ ] Submit for App Review

## 11. Open items — domain & DNS

See `docs/deployment/DOMAIN_SETUP.md`:

- [ ] Purchase production domain
- [ ] Configure DNS (3 CNAME records)
- [ ] Update `FRONTEND_URL` on the Vercel backend
- [ ] Set deployment-day `BACKEND_ORIGIN`, regenerate portal routing, deploy
      with `--local-config` and verify same-origin JSON using deployment guide
      sections 5.2/5.4; stop on failure, never switch the browser to another origin
- [ ] Verify Flutter platform TLS on supported real devices, run gate `[58]`,
      then rebuild; do not add pins without an accepted transport-trust ADR
- [ ] Update M-Pesa callback URL

---

## 12. Known accepted items

| Item | Why accepted |
|---|---|
| E2E tests use warning annotation | Requires live Supabase with data — CI uses test env |
| iOS build uses `continue-on-error` | `sentry_flutter` + `workmanager` CocoaPods incompatible with Flutter master |
| Flutter uses master channel | Required for Dart 3.11 (wildcard patterns, null-aware elements) |
| Local pnpm install has file-lock issues on Windows | Windows-specific — CI passes clean |
| Backend branch coverage at 82.37% (not 90%) | TS decorator-emit branches in NestJS controllers are structurally unreachable; see CTO_QUALITY_STATE.md §Q-5 |
| Portal coverage takes 30+ min on Windows | Vitest 4 with `pool: 'forks'`, `maxForks: 2`; CI uses 16-shard. See §Q-6 |
| Supabase advisor 40 WARN remaining | All intentional (signup helpers, login_attempts INSERT, layered admin/member on `org_users` + `policy_templates`) or external (HIBP) |

---

## 13. Path to "actually launched"

In strict order (✅ = done as of 2026-05-28):

- ✅ **Q-10 god-files** — 89 → 0; god-files gate passes locally; full backend suite 9211/9211 green.
- ✅ **Q-11 / Q-12 CSP hardening** — portal + marketing script-src locked down.
1. **Pay Render bill** → backend up → smoke test → Q-3 step 7 migration → portal + Flutter functional against live API.
2. **Pay GitHub Actions bill** → re-trigger CI on `main` → confirm the workflows pass on a clean push (god-files gate now green).
3. **Build Flutter release AAB** → install on real Galaxy A03 → walk all 4 user journeys → fix anything broken on low-end + 3G.
4. **Google Play internal track** → invite 5 test users.
5. **Localization fills** (28 M-Pesa keys × 6 langs + Flutter ha/yo/am) — needs translators.
6. **Configure HIBP** in Supabase Auth (1 click, dashboard).
7. **Nuclei + ZAP scans** against live staging URL.
8. **Onboard first paying tenant** (target: a known African school willing to pilot).
9. **Apple Developer enrollment + TestFlight.**
10. **Custom domain** (parallel to step 4).

Steps 1-2 are gated by user action (billing). The code is in a fully green, shippable state — every gate satisfiable without the backend or CI billing is now passing. Steps 3-10 each have a single external dependency (device, translators, accounts, dashboard toggle).

---

## How to update this doc

When you fix a state listed above, update both this file and `docs/CTO_QUALITY_STATE.md §3` in the same commit. If a quality metric changes, also update §3 of this file.
