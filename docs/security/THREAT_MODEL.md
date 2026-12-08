# Threat model

Status: DRAFT for the owner's review and signature. Refreshed 2026-12-08 against the repository
at the head of `dev` (`36043c8b9b`). Production concern #40. It replaces the June 2026 version.

This document is written to be accurate, not reassuring. Where nothing proves a control it says
so. Where an attack found a hole it names the finding. It does not claim any surface is secure.

## 0. How to read it

Evidence kinds, used in every threat row:

- **T** a test or gate in this repository, named by path. It proves the behaviour the test asserts
  and nothing wider. I did not run any of them for this refresh.
- **L** an attack run by the security lab against local staging B (a self-hosted stack built from
  `36043c8b9b`), recorded in files OUTSIDE this repository
  (`security-lab/evidence/20261208/round1` and `round1b`, and `security-lab/findings/FINDINGS-LEDGER.md`).
  Not reproducible from the repository alone. Those runs did not cover the hosted topology
  (Vercel plus a hosted Supabase project): its response headers, its sign-in service settings and
  its network edge were not attacked.
- **O** an open finding. Ids are the lab ledger's (`SEC-nnn`), recorded as of the ledger snapshot
  at `36043c8b9b`. Fix jobs were launched on 2026-12-08; re-read the ledger before relying on a
  status.
- **U** unverified: the control exists in code but no test or run I found proves it.

The FBI advisory on autonomous penetration-testing frameworks (FLASH-20261113-001, held outside the
repository under `security-lab/evidence/20261207/`) was read as data. No mapping of it exists under
`docs/evidence`; the mapping in section 7 is mine, taken from the lab's completeness review
(`security-lab/evidence/20261208/attack-surface-completeness-20261208.md`, external), and it
paraphrases the advisory.

What the first release exposes is narrower than the code base. The first profile is the web portal
for one school, staff only, manual settlement, no uploads, no messaging, no payment provider and no
guardian access (`docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1.md`, list C). The code for
the disabled operations still ships and is still reachable by anyone who can bypass the release
guard, so threats on those operations are listed with that note.

What the old model got wrong, so nobody relies on it:

- It credited row-level security for IDOR and cross-tenant protection. The backend connects as
  `service_role`, which bypasses row-level security, so only the predicate in the backend query
  isolates tenants and schools (CLAUDE.md rule 8). Row-level security protects only roles that do
  not bypass it.
- It listed "Implemented" for MFA, rate limiting and audit logging with no proof. Each is now a row
  below with its proof or its open finding.
- It listed breach detection and credential-stuffing monitoring. No alert reaches a person today
  (`docs/ops/RUNBOOKS/SECURITY_INCIDENT_RESPONSE.md` section 1).

## 1. Assets

| Asset | Sensitivity | Where it lives | Note |
|---|---|---|---|
| Learner records (names, ids, academic and attendance records) | High; children's data | One Postgres database, tenant and school scoped | Disabled operations aside, staff read and write it in the first profile |
| Staff and guardian identities, contact data | High | Provider auth schema plus application tables | Account takeover reaches everything below |
| Sessions: portal handle and cookie | Critical | Server-side session store, key set `BFF_*` | `backend/src/auth/bff-http-policy.helper.ts:6,192` |
| Provider JWT material and the service-role key | Critical | Host secret store | The service-role key bypasses row-level security |
| `ENCRYPTION_KEY` and the digest purpose keys | Critical | Host secret store | No rotation tool: `docs/ops/RUNBOOKS/KEY_ROTATION.md` |
| Financial records (invoices, manual settlements, ledger) | High | Database | No payment provider enabled in v1 |
| Audit trail and its chain | High | `audit_logs` and checkpoints | Tamper evidence depends on a scheduled job that may not run |
| Release authority state and signing keys | Critical | `release_control_state`; keys not yet created | `SPOF-07` |
| Backups and their keys | Critical | GitHub artifacts or offsite buckets | `SPOF-08` |
| Source code, CI and the owner's development machine | High | GitHub, the owner's Mac | Includes tracked agent configuration (`SEC-016`) |
| Availability of the school's service | High | One host, one database | `docs/ops/SPOF_REGISTER.md` |

## 2. Attacker classes

From the three attack plans (`security-lab/evidence/20261208/round1/plans`, external) and the
advisory. Ids are used in the threat table.

| Id | Class | Starting position |
|---|---|---|
| AC-1 | Anonymous internet user | No session. Any public route, the sign-in page, the provider's direct endpoints |
| AC-2 | Account attacker | Knows or guesses an address; may own a mailbox that matches an invitation or a look-alike |
| AC-3 | Low-privilege insider in the same school | A teacher, learner or guardian trying to read or change what the role forbids |
| AC-4 | Staff of a sibling school in the same tenant | A scoped administrator or teacher at another school |
| AC-5 | Administrator or user of another tenant | A valid session in a different tenant |
| AC-6 | Finance insider | A preparer or approver abusing the money flow, alone or with one colleague |
| AC-7 | Tenant administrator turned attacker | Controls tenant-configurable outbound calls, imports, webhooks |
| AC-8 | Machine credential holder | Holds a leaked cron secret, service-role key or hook secret |
| AC-9 | Platform operator without a live grant, or a stolen operator session | Reaches the platform surface |
| AC-10 | Supply-chain or development-tooling attacker | Dependency, CI, agent configuration, a leaked secret in history |
| AC-11 | Automated, LLM-driven attacker (advisory class) | Machine-speed enumeration across every public and peripheral surface, chaining small flaws |
| AC-12 | The sole operator (error or loss) | Not malicious; a single point of failure (`SPOF-03`) |

## 3. Surfaces, entry points and trust boundaries

Browser, native app and provider callbacks are untrusted. The backend is the one business
boundary. The database trusts the backend completely (it is `service_role`).

| Surface | Entry points | Boundary and what guards it |
|---|---|---|
| Portal through the web-session BFF | Same-origin `/api/v1/*` with an opaque `__Host-bp_session` cookie and a CSRF header; ceremony routes for sign-in, recovery, MFA, logout (`backend/src/auth/bff-web-session.controller.ts`) | Cookie flags, CSRF token, session store, authorization guards, release admission, throttles |
| Direct provider endpoints | `/auth/v1/*` and `/storage/v1/*` on the public origin through the gateway. Present on self-host (`deploy/selfhost/Caddyfile`); on the hosted path they are the provider's public API | The provider's own limits and row-level security. The BFF budgets, CSRF and step-up are NOT in front of them |
| Native apps (Flutter) | `auth/native/session/*`, passkeys, sync and offline routes | Native session custody. Proposed, not accepted: `docs/security/threat-models/TM-NATIVE-SESSION-CUSTODY.md`; the native release profile is disabled |
| Provider webhooks and callbacks | Payment, communication, video, attendance and integration callbacks (`internal/*`, `finance-collection/provider`, `integrations/*`) | Per-provider signature check, no session |
| Machine routes | `internal/cron/*`, `internal/jobs/*` (cron secret), `internal/files/:id/scan-result` (service-role bearer), `internal/auth-hooks/login-attempt` (hook secret) | One shared secret per class (`backend/src/common/guards/cron-secret.guard.ts`, `service-role-bearer.guard.ts`, `backend/src/auth/auth-hook-secret.guard.ts`) |
| Admin and platform | `/platform/*`, `/release-control/*`, `/security/keys/*`, role and capability grants | Role plus capability plus step-up; `PLATFORM_ADMIN` |
| Public and pre-sign-in routes | Login, recovery, invitation preview, public leads, certificate verification, `logs/errors`, `app/version-check`, health, Swagger | Throttles and per-route review. `backend/src/auth/public-surface-enumeration.json`: 43 operations, 39 with a boundary proof, 4 with no effect by construction (CTO review 2026-12-01, "no release approval is implied") |
| Marketing site | Static and server-rendered pages; contact form posts to `/api/v1/contact`, which answers 503 on staging | Not in the staging stack; not attacked |
| Scheduled jobs | Ten cron routes (`backend/vercel.json:11-52`) | Cron secret plus release admission; `docs/ops/RUNBOOKS/CRON_FAILURE.md` |
| Build and release chain | GitHub workflows, the owner's self-hosted runner, deployment | GitHub account security, branch protection, gitleaks, local gates |

## 4. Threat register

Status words: HELD means the lab attack was refused on staging B (L); TESTED means a repository
test asserts the control (T); OPEN means a finding is open (O); UNVERIFIED means neither.
"No proof found" means I searched and found no test or run.

### 4.1 Portal BFF

| Id | Threat | Attacker | Control | Proof or finding | Status |
|---|---|---|---|---|---|
| TH-01 | Cross-site request forgery on state-changing calls | AC-1, AC-2 | CSRF token bound to the session handle, header `x-bp-csrf` (`backend/src/auth/bff-http-policy.helper.ts:49,149-152`); `SameSite=Lax` cookie | T `backend/src/auth/bff-http-policy.helper.spec.ts`, `bff-request-intake.http.spec.ts`; L round 1 held | TESTED, HELD |
| TH-02 | Session theft by script (cross-site scripting) | AC-1, AC-2 | `HttpOnly`, `Secure`, `__Host-` cookie (`bff-http-policy.helper.ts:6,192`); CSP on the self-host proxy (`deploy/selfhost/Caddyfile:49`); the root `vercel.json:59` carries a CSP and a report-only one (`:63`); the portal project has no CSP in `apps/portal/vercel.json` | L: cookie flags held. No operator ran the portal in a browser, so stored markup returned raw by the API (`FI-05`) is UNCONFIRMED in rendering | UNVERIFIED for the hosted CSP and for rendering |
| TH-03 | Support-elevation (impersonation) token readable by script | AC-1 (via XSS), AC-9 | ADR-005 forbids provider tokens in browser storage | SEC-039: the elevation token is written to browser storage (`apps/portal/src/components/platform/SupportElevationBanner.helpers.ts`, `apps/portal/src/lib/auth/impersonation.ts`). The route is disabled on staging (`AUTHN-05`) | OPEN |
| TH-04 | Session handle not rotated when assurance rises | AC-2 | None | SEC-048 (`AUTHN-02`) | OPEN |
| TH-05 | Password guessing and credential stuffing | AC-2, AC-11 | Sign-in budget keyed on the identifier and the source (`backend/src/common/session-custody/login-budget.guard.ts:62-96`); lockout counter (`backend/src/security/security-lockout.service.ts:130`); MFA for administrators (`backend/src/auth/mfa-required-principal.helper.ts`) | T `backend/src/common/session-custody/login-budget.guard.spec.ts`, `login-budget-recovery.guard.spec.ts`; the same budget is the attack tool for the next row | TESTED |
| TH-06 | Lock any known account out of sign-in (denial of service) | AC-1, AC-11 | None: the budget is keyed on the submitted identifier alone | SEC-047 (`AUTHN-01`, `AS-01`): about five requests lock an account for 900 s, successful sign-ins consume the same budget | OPEN |
| TH-07 | Account enumeration on sign-in, recovery, invitation | AC-1, AC-2 | Uniform responses on the BFF | L round 1: held on the BFF. SEC-053 and SEC-032: a sibling-school object answers 403 where an absent one answers 404 | HELD (BFF), OPEN (oracle) |
| TH-08 | MFA bypass: weak backup codes, second factor not required, TOTP replay | AC-2 | 80-bit backup codes with a keyed digest; an enrolled factor is required; TOTP attempt budget | T `backend/src/security/mfa-backup-code-hardening.spec.ts`, `backend/src/auth/sec-f5-enrolled-factor-mfa.spec.ts`, `backend/src/security/sec-018-totp-attempt-budget.spec.ts`; SEC-041: a legacy backup code can be consumed twice by concurrent attempts | TESTED; OPEN (SEC-041) |
| TH-09 | Forged or legacy tokens accepted (HS256 fallback) | AC-1 | Provider key validation enforced by default; a restricted runtime refuses `dual` mode (`backend/src/auth/jwks-validation-flag.helper.ts:29-61`) | T `backend/src/auth/jwks-enforce-default.f4.spec.ts`; L: forged tokens refused in round 1, but staging B itself runs `dual` | TESTED; staging not representative |
| TH-10 | Invitation and recovery abuse (wildcard lookup, unconfirmed address, raw link markup, replay before authority) | AC-2 | Exact identifier match | T `backend/src/common/exact-identifier.attack.spec.ts` (SEC-002 fixed). OPEN: SEC-003 (token email claim trusted), SEC-035 (reissue replays before authority), SEC-036 (resume link raw in HTML), SEC-022 (revoke has no role ceiling, partial) | TESTED; OPEN |

### 4.2 Direct provider endpoints

| Id | Threat | Attacker | Control | Proof or finding | Status |
|---|---|---|---|---|---|
| TH-11 | Password guessing straight at the provider, bypassing every BFF budget | AC-1, AC-2, AC-11 | The provider's own limits only | SEC-058: 30 wrong passwords unthrottled; a provider token was accepted on `/api` | OPEN |
| TH-12 | Provider logout and refresh do not end API access | AC-2 | Liveness check exists but is off by default | SEC-059 (tokens work up to an hour after logout), SEC-061 (rotated-out refresh token mints sessions) | OPEN |
| TH-13 | Account enumeration and mail abuse through provider recover, OTP, magic link | AC-1, AC-11 | None | SEC-060 | OPEN |
| TH-14 | Proxy matcher bypass (upper-case prefixes), any-origin cross-origin access, provider TOTP reuse, minimum password length 6 | AC-1 | None | SEC-062, SEC-063, SEC-064, SEC-065 | OPEN |
| TH-15 | Storage differential and path tricks on the public object route | AC-1 | Release profile disables uploads and file reads (`BP-FILE-*` disabled) | FI-03: the `file-promoted` bucket answers differently; byte exposure UNCONFIRMED. SEC-014: school and encoded-path defences missing, storage change reverted from batch 61 | OPEN |

The hosted topology exposes the provider's public API directly. None of the TH-11 to TH-15 results
were measured against a hosted project, only against the self-host stack.

### 4.3 Authorization and tenancy (all surfaces)

| Id | Threat | Attacker | Control | Proof or finding | Status |
|---|---|---|---|---|---|
| TH-16 | Cross-tenant read or write | AC-5 | An explicit tenant predicate in every backend query; a gate fails a tenant-scoped call with no tenant evidence (`scripts/ci-local-gates.sh` gate `[91]`, `scripts/check-tenancy-invariants.mjs`); reviewed debt of 207 identities that may only shrink (`scripts/tenancy-invariants-baseline.json`) | T the gate itself. L round 1: 1,065 client-supplied scope requests refused or ignored, but ONLY one way: staging had no principal in a second tenant | UNVERIFIED two-way; 207 reviewed debt entries |
| TH-17 | Cross-school read or write inside one tenant | AC-4 | School-scope predicates; capability guards | T `backend/src/exams/exams-controller-cross-school.spec.ts`, `backend/src/misc/misc-staff-import-cross-school.spec.ts`, `backend/src/search/search-school-scope.INV-AUTHZ-054.spec.ts`, `backend/src/misc/misc-batch-operations.school-scope.INV-AUTHZ-054.spec.ts` (SEC-009 to SEC-012 fixed). OPEN: SEC-025 (partial), SEC-031, SEC-033, SEC-052 (a school administrator reads the whole tenant audit log), SEC-043 (four authorization paths conflate records by name) | TESTED; OPEN |
| TH-18 | Mass assignment of tenant, school, role or status fields | AC-3, AC-4 | Global validation pipe with whitelist and `forbidNonWhitelisted` (`backend/src/app-setup.ts:152-153`) | L round 1: 14 attempts refused. No repository test named here | HELD |
| TH-19 | Privilege escalation through role grants and invitations | AC-3, AC-4 | Grant ceilings; re-authentication on grant routes (`backend/src/auth/role-grants/role-grants.controller.ts:91`) | L round 1: 20 ceiling cases held. OPEN: SEC-020 (invite re-parents an identity from another tenant, severity "Critical (guess)", NOT-ON-DEV), SEC-021 | OPEN |
| TH-20 | Authorization decided after validation; erasure and export opened without step-up | AC-3 | Guards run, but DTO validation runs first on some routes | SEC-054 (`AZ-R1-03`, `AZ-R1-04`) | OPEN |
| TH-21 | Revocation does not reach an effect already authorized (time of check to time of effect) | AC-3, AC-6 | Authority generations bumped in the revoking transaction, decreases refused by a trigger (`backend/src/tenancy-lifecycle/authority-generation.helper.ts:1-10`) | T `backend/src/tenancy-lifecycle/authority-generation.FR-003.spec.ts`. SEC-038: a settlement commits after a restriction or revocation (no effect-time fence in finance settlements); SEC-044: a stored idempotent replay survives loss of the grant | TESTED; OPEN |
| TH-22 | Platform surface reached without a live grant | AC-9 | `PLATFORM_ADMIN` role plus capability plus step-up (`backend/src/tenancy-lifecycle/tenant-restriction.controller.ts:48,75`) | L round 1: `/platform/*` as a school administrator refused. Tenant lifecycle claim routes were never attacked | HELD (partial) |

### 4.4 Money

| Id | Threat | Attacker | Control | Proof or finding | Status |
|---|---|---|---|---|---|
| TH-23 | Cancel or void an invoice whose obligation is already settled in the ledger | AC-6 | The guard reads a legacy column the ledger never updates | SEC-045 (`MON-01`) | OPEN |
| TH-24 | One person creates, issues, settles and allocates | AC-6 | Approver required for corrections and reversals only | `MON-03`: policy question, UNCONFIRMED as a defect; the school's own policy decides (LB-07) | UNVERIFIED |
| TH-25 | Generic invoice write sets `amount_paid` directly; aid over-credit; legacy STK alias; payroll bank-file injection | AC-6 | None found | SEC-023, SEC-026, SEC-027, SEC-013 (all NOT-ON-DEV). These operations are disabled in the first profile | OPEN |
| TH-26 | Receipt forged through provider-capture overrides | AC-6 | Payment provenance guard | T `backend/src/finance/receipt-completion.attack.W2-07a.spec.ts` (SEC-024 fixed) | TESTED |

### 4.5 Webhooks, machine routes, jobs

| Id | Threat | Attacker | Control | Proof or finding | Status |
|---|---|---|---|---|---|
| TH-27 | Forged or replayed provider callback | AC-1 | Per-provider signature and account checks; one event stored once | L round 1: unsigned and bogus-signature requests refused, but the state behind the 200 acknowledgement was not observed and valid-signature cases were NOT RUN. No payment provider is enabled in v1 | UNVERIFIED |
| TH-28 | Machine routes: guessed or leaked shared secret; duplicate headers; refusal text names the secret type | AC-8, AC-1 | Constant-time compare against one secret (`cron-secret.guard.ts:35-55`) | T `backend/src/common/guards/cron-secret.guard.spec.ts`, `service-role-bearer.guard.spec.ts`. SEC-056, SEC-057 (open); one shared credential for a class is itself a finding in the lab's list (F-G25-2) | TESTED; OPEN |
| TH-29 | Scheduled jobs never run, including tamper detection | AC-10, AC-12 | None that proves it | SEC-055 (candidate: cron routes refuse the real secret). Admission of `audit-integrity` in a restricted runtime is unverified (`docs/ops/RUNBOOKS/CRON_FAILURE.md`) | UNVERIFIED |
| TH-30 | Outbound request forgery by a tenant administrator (imports, webhook delivery, gateway status) | AC-7 | Egress guard blocks non-public ranges (`backend/src/common/ssrf-guard.ts:24-127`) | T `backend/src/common/ssrf-guard.spec.ts`, `ssrf-guard.non-public-ranges.spec.ts`, `backend/src/queues/processors/import.processor.egress.spec.ts` (SEC-015 fixed). OPEN: SEC-034, SEC-040, SEC-042 (deadline and DNS fallback gaps). Administrator-only steps never ran in round 1 | TESTED; OPEN |

### 4.6 Input, files, output

| Id | Threat | Attacker | Control | Proof or finding | Status |
|---|---|---|---|---|---|
| TH-31 | Injection (SQL, header, template, XML) | AC-1 to AC-7 | Prisma parameter binding; 27 raw-SQL sites listed by the lab; Semgrep invariants ratchet (`.claude/semgrep/brightpath-invariants.yml`) | L round 1: 600 invalid-body writes, no 5xx on writes. Not tested: XML parsing, handlebars and PDF generation, spreadsheet import (all behind disabled or administrator-only operations) | UNVERIFIED |
| TH-32 | Unhandled input causes a 500 (negative paging values, NUL byte in a path id, array query values) | AC-1, AC-11 | Validation pipe | SEC-049, SEC-050 (`FI-01`, `FI-02`, `FI-04`, `AS-05`) | OPEN |
| TH-33 | Information disclosure: Swagger and the full contract served unauthenticated; `/health/detailed`; unregistered error keys; framework class name in 429 | AC-1, AC-11 | Error envelope; redaction | SEC-051 (`AS-06`, `AS-07`), SEC-028, SEC-029, SEC-030 open. T `backend/src/common/FR-008.log-redaction-canary.spec.ts` for logs | OPEN |
| TH-34 | Spreadsheet formula injection in exports | AC-6 | Apostrophe prefix on one export (observed) | L: the finance xlsx export escaped; payroll and other exports NOT RUN; SEC-013 | UNVERIFIED |
| TH-35 | Public routes with no boundary proof or with unexpected effects | AC-1, AC-11 | Closed enumeration and per-operation boundary specs | T `backend/src/auth/public-surface-allowlist.G25.spec.ts` and siblings; 39 of 43 operations have a boundary proof, 4 are recorded as no-effect by construction. Public lead capture, certificate verification, `logs/errors` ingest and OAuth routes were not attacked | TESTED (partial) |

### 4.7 Audit, detection, availability

| Id | Threat | Attacker | Control | Proof or finding | Status |
|---|---|---|---|---|---|
| TH-36 | Audit trail altered or deleted | AC-5 to AC-9 | Hash-chained audit with checkpoints and a scheduled verifier that logs `alert: PAGE` on a break (`backend/src/audit/audit-integrity-alert.service.ts:38-40`) | T `backend/src/audit/audit-integrity-pass.helper.cov.spec.ts` (a coverage spec). Whether the job runs in production: UNVERIFIED. No delivery of the page | UNVERIFIED |
| TH-37 | An attack leaves no trace a person sees | AC-11 | Authorization denials and release denials are logged without identifiers | `authz_denied` (`backend/src/auth/authz-denial-log.helper.ts:40`). No alert delivery; no tripwire code on this branch. The lab did not check that its own attacks left traces (item N17) | OPEN (gap) |
| TH-38 | Machine-speed multi-target enumeration | AC-11 | Release pre-gate throttler (`backend/src/app.module.ts:420-421`, `backend/src/common/guards/release-pregate-throttler.guard.ts`) | L: one burst of 30 requests only. Expensive-query, export-size, lockout-abuse and AI-cost abuse not tested | UNVERIFIED |
| TH-39 | Loss of the single database, host, operator or key | AC-12 | See the register | `docs/ops/SPOF_REGISTER.md` | OPEN (decisions pending) |

### 4.8 Native apps, release, supply chain

| Id | Threat | Attacker | Control | Proof or finding | Status |
|---|---|---|---|---|---|
| TH-40 | Provider session stolen from a phone | AC-2 | Proposed custody design, ADR-012; native release profile disabled (`apps/flutter/lib/core/auth/native_custody_activation.dart:28`: `approvedNativeCustodyProfiles` is the empty set) | `docs/security/threat-models/TM-NATIVE-SESSION-CUSTODY.md` (Proposed, awaiting acceptance); the apps themselves and offline data stores were not attacked | UNVERIFIED |
| TH-41 | Release authority forged or manifest compromised | AC-10 | Admission fails closed; emergency disable exists but has no tooled way back (`backend/src/release-control/release-control.service.ts:127-150`) | `docs/incident-response.md` section 8.1 table. Signing keys do not exist (`OWNER-RELEASE-001`) | OPEN |
| TH-42 | Secret in source, history or agent configuration | AC-10 | Secret scanning (`.github/workflows/gitleaks.yml`, `scripts/precommit-secret-scan.test.mjs`); history purge procedure (`docs/security/SECRET_HISTORY_PURGE.md`) | A database connection string was committed in 2026-06 history (INV-SEC-086); launch-day rotation is an owner action (`docs/ops/LAUNCH_PACKET.md` row 36). SEC-016: tracked `.mcp.json` points at a hosted database service and fetches one tool unpinned | OPEN |
| TH-43 | Vulnerable dependency or build step | AC-10 | Dependency audits and local gates | `docs/evidence/deps-audit-high-20261201.md`, `docs/evidence/batch62-dependencies-r2-20261206.md` (point-in-time) | UNVERIFIED (current) |
| TH-44 | Stored backup stolen | AC-10 | AES-256 with an HMAC on self-host archives (`deploy/selfhost/backup/pg-dump-hourly.sh:2-3`); age public-key encryption on the hosted artifact (`.github/workflows/backup-database.yml:92-110`) | No decryption test with a wrong key was found. Key custody: `SPOF-08` | UNVERIFIED |

## 5. Trust boundaries that have no control today

1. The provider's direct endpoints are the weakest boundary the lab tested (TH-11 to TH-15).
2. Detection: no alert reaches a person (TH-37, SPOF-11).
3. Two-way tenant isolation has not been run against a second tenant (TH-16).
4. Scheduled jobs, including the tamper check, may not run (TH-29).
5. The hosted topology has not been attacked at all.

## 6. What was not examined

The marketing site; the native apps and their offline stores; the browser behaviour of the portal
and any service worker; server-rendered documents and spreadsheet import; the AI module
(`backend/src/ai`); tenant lifecycle claim routes; privacy-rights routes; legacy hosting
configuration files; the owner's workstation and the monitoring stack. Source: the lab's list of
uncovered surfaces (external).

## 7. FBI advisory: initial-access techniques against this system

Paraphrased from the lab's mapping; the advisory text is not copied.

| Technique class | Where it could apply here | Status |
|---|---|---|
| Unsigned or forged federated sign-in (SAML) | The provider's SSO routes on `/auth/v1` | Not tested; sign-up is disabled on staging; the provider's SSO routes were not probed |
| XML external entities | Spreadsheet and document import | Not tested |
| Anonymous file upload | Upload routes | Disabled in the first profile; not attacked |
| Server-side request forgery | TH-30 | Tested in part; findings open |
| Secrets in front-end bundles | Built portal | The lab grepped the built bundle and found no key shapes, only placeholder text (external) |
| Missing authentication on an API route | TH-35 | 43-operation public enumeration with 39 proofs |
| Object-level access (IDOR) | TH-16, TH-17 | One-way only for tenants; open school-level findings |
| Server-side template injection | Mail and document templates | Not tested |
| SQL injection | TH-31 | No finding in round 1; raw-SQL sites not individually attacked |
| Mass assignment | TH-18 | Held on staging |
| Forged tokens from unrotated keys | TH-09, `KEY_ROTATION.md` | `ENCRYPTION_KEY` cannot be rotated |
| Peripheral and legacy services | Legacy hosting configs, monitoring stack, agent tooling | Not examined (TH-42) |
| Machine-speed chaining | TH-37, TH-38 | No detection |

## 8. Residual risk the owner is asked to accept or reject

This document does not decide any of these. They are listed so the signature means something.

1. Launching with no alert delivery (SPOF-11) and a single operator (SPOF-03).
2. Launching with the open Medium findings of section 4 that touch the first profile: SEC-047
   (account lockout as a weapon), SEC-052 (audit log scope), SEC-045 (void after settlement),
   SEC-058 to SEC-061 (provider edge), SEC-041.
3. Launching before two-way tenant isolation has been tested.
4. Launching with scheduled jobs unproven on the real host.

## 9. Signature

This block is empty by design. A signature means the owner has read sections 4 to 8 and accepts
the residual risk named in section 8, or lists what must change first.

| Item | Value |
|---|---|
| Owner | |
| Date | |
| Accepted risks (by id) | |
| Risks refused, with the change required | |
| Counsel review (privacy and notification duties) | OWNER + COUNSEL |
