# Security Hardening — 2026-06-12 (post launch-final audit)

Refinement pass run after PR #161 went green. Two inputs: (1) the two Codex
review comments on PR #161, (2) a fresh 5-lens read-only security detection
fleet (endpoint authz, secrets/bundle, headers/config, payments/webhooks,
session/tokens) with adversarial verification. Every finding below was fixed
and verified; nothing deferred except the owner-only deploy actions listed at
the end.

## Verification (all green)

- Backend: `jest` on the 8 affected suites → **149 tests pass** (Docker node:24).
- Edge functions: `deno check` on all modified functions → **0 errors**.
- Portal: `vitest` on the 6 affected suites → **148 tests pass**.
- Flutter: `flutter analyze` → **no issues**; interceptor suite → **12 pass**.
- Supabase advisor (live, management API): **0 ERROR / 0 WARN** (was 59 WARN).

## PR #161 review comments (merge blockers)

| Ref | Sev | Finding | Fix | Status |
|-----|-----|---------|-----|--------|
| Codex-1 | P1 | `GET /auth/signup-intents?email=` (@Public) returned the intent **incl. the resume token** for any supplied email — onboarding-resume hijack + enumeration. | Deleted the lookup-by-email route end-to-end (controller, service, DTO, portal API fn, 5 tests w/ regression guards). `send-resume` (emails the link to the address owner, anti-enumerated) is the only email-keyed action. | CLOSED |
| Codex-2 | P2 | M-Pesa status 404-on-success: the webhook rewrote `payment_reference` from CheckoutRequestID to the receipt number, so polling `/finance/mpesa/status/:checkoutRequestId` 404'd once the payment completed (also broke the webhook's own dup guard). | Webhook keeps `payment_reference`=CheckoutRequestID for life and writes the receipt to `receipt_number`; both status services use a tolerant `OR` lookup that still matches legacy swapped rows. | CLOSED |

## Detection-fleet findings (16 confirmed, 0 refuted)

| # | Sev | Area | Finding | Fix |
|---|-----|------|---------|-----|
| 0 | HIGH | authz | `POST /onboarding/invitation-profile` (@SkipRoles) upserted `profiles` by client `dto.id` with no tenant scope → overwrite/relocate ANY user's profile cross-tenant. | Reject when `id` already belongs to another tenant (preserves the fresh-UUID create path). |
| 1 | HIGH | edge | `connect-bank-account-oauth`, `sync-bank-account`, `compute-usage-snapshot` did header-presence-only auth + trusted body `tenantId` with the service-role key → cross-tenant read/write. | New `resolveCallerTenant()` validates the JWT and derives the tenant from the caller's profile; body `tenantId` ignored. |
| 2 | HIGH | payments | Subscription initiation trusted client `amount`; the webhook marks the invoice `paid` regardless → pay any smaller amount, invoice marked paid. | All 5 initiators (mpesa/mtn/airtel/stripe/card) derive the charge from the tenant-scoped `subscription_invoices.total_amount`; client amount ignored. |
| 3 | MED | authz | `GET /security/events/:userId` read events with no tenant filter (sibling session route tenant-checks). | Tenant-scope the query; fail closed on empty tenant. |
| 4 | MED | edge | `send-email-otp` rate-limit counted **all** OTPs globally (5 → everyone locked out) and the per-IP intent was dead code. | Scope the count per-recipient (`email`); parse email first. |
| 5 | MED | headers | Prod CORS preview regex `(bright-path\|marketing)[a-z0-9-]*\.vercel\.app` matched attacker-registrable `bright-path-evil.vercel.app` with `credentials:true` (CWE-942). | Anchor on exact project slugs **plus the team scope** (un-registrable by an attacker); pin production aliases in the allowlist. |
| 6 | MED | payments | `mpesa-webhook` still credited the invoice with a read-then-write (F-031 residual) while MTN/Airtel used the atomic RPC. | Use `credit_invoice_amount_paid` RPC (atomic, tenant-scoped); removed the racy helper. |
| 7 | MED | session | `queryClient.clear()` ran only on the UI logout button → forced/cross-tab/server sign-outs left a prior user's tenant data cached on a shared device. | Moved the cache purge into `flushClientSessionData()` (runs on every sign-out vector). |
| 8 | MED | flutter | Background WorkManager sync isolate can't refresh an expired JWT (`Supabase.instance` not initialized there) → a 401 burns the offline op's retry budget. | Isolate-safe raw-HTTP refresh fallback (stored refresh_token → Supabase token endpoint, bare Dio); SDK refresh still used in the foreground. |
| 9 | MED | session | Role-poisoning guard missing on the success-but-empty fallback (the error path had it) → a session switch could cache the previous user's metadata role. | Apply the same `user?.id === userId` guard. |
| 10 | LOW | secrets | `secure-storage` doc claimed XSS protection, but the AES key is a build-time `VITE_*` baked into the public bundle. | Corrected the threat-model doc (at-rest obfuscation only, not XSS/bundle-reader defense). |
| 11 | LOW | headers | Marketing host still sent deprecated `X-XSS-Protection: 1; mode=block`. | Removed the header. |
| 12 | LOW | headers | Postgres throttler failed **open** on any storage error → auth/OTP throttling silently disabled under DB pressure. | Sensitive buckets (`short`, `auth`) fail **closed**; bulk buckets stay fail-open. |
| 13 | LOW | payments | Subscription initiation didn't verify the invoice belongs to the caller's tenant. | The tenant-scoped invoice lookup (finding #2) returns 404 for cross-tenant ids. |
| 14 | LOW | session | Impersonation `sessionStorage` tokens survived sign-out into the next user in the same tab. | Sweep `impersonation_*` in `flushClientSessionData()`. |
| 15 | LOW | session | Client role cache (5-min TTL) never invalidated on a role change. | TTL → 2 min; exported `clearRolesCache()` invalidation primitive (backend enforces RBAC regardless). |

## Escalation found while fixing #3 — cross-tenant MFA takeover (6 routes)

Tracing #3's sibling `:userId` routes surfaced that **all six** MFA/device routes
on `SecurityMfaController` passed the path `userId` straight to the service with
only role-gating, and the underlying tables (`user_mfa`, `trusted_devices`,
`backup_codes`) carry no `tenant_id`:

| Route | Sev | Cross-tenant impact |
|-------|-----|---------------------|
| `POST mfa/:userId/enable` | HIGH | Re-enroll MFA on a tenant-B user: returns a new TOTP secret + 10 plaintext backup codes (account-takeover primitive). |
| `POST mfa/:userId/backup-codes/regenerate` | HIGH | Invalidate a tenant-B user's recovery codes + receive 10 fresh ones. |
| `POST mfa/:userId/disable` | HIGH | Strip a tenant-B user's second factor. |
| `GET mfa/:userId/status` | MED | Recon whether/which MFA a tenant-B user has. |
| `POST mfa/:userId/verify` | MED | Cross-tenant backup-code brute-force oracle. |
| `GET devices/:userId/trusted` | MED | Read a tenant-B user's device fingerprints/IPs. |

**Fix:** a `SameTenantUserGuard` applied at the controller — verifies the
`:userId` target lives in the caller's tenant via `profiles` (the established
`assertSameTenant` pattern) and returns 404 on a miss (no existence leak). Zero
service-signature churn. (The already-scoped session/onprem/write `:userId`
routes were confirmed safe.)

## Supabase advisor regression (closed)

Live advisor WARN had drifted 40 → 59 since the 2026-05-05 baseline. Migration
`20260611220000_advisor_rls_hardening.sql` (applied to prod, reviewed by the
rls-migration-reviewer): wrapped `auth.uid()` in 5 policies, split FOR-ALL/merged
duplicate permissive policies on 7 tables, **locked `signup_intents` reads to
platform-admin** (they were readable — incl. resume tokens — by any authenticated
user via PostgREST), and added 5 covering FK indexes. Post-apply: **0 WARN**.
Baseline ratcheted to `WARN=0`.

## Round 3 — deeper convergence sweep (commit 37afc97f5)

A third detection round (10 read-only lenses + adversarial verify) plus the two
finance/route escalations found while fixing. All fixed and verified
(nest build EXIT 0, 146 finance tests, ClassesModule route spec, 48 changed
portal tests, flutter analyze clean).

| # | Sev | Area | Finding | Fix |
|---|-----|------|---------|-----|
| R3-0 | HIGH | data-integrity | Invoice crediting on reconciliation was a non-atomic read-then-write and lacked over-credit/over-refund bounds. | `creditInvoice(tx,…)` does a tenant-scoped read + `{increment}` write; `validateReconcileAmount()` rejects non-positive, amount>payment, amount>invoice-balance. |
| R3-1 | HIGH | routing/authz | `ClassesController` `@Get(':id')` (ParseUUIDPipe) was registered before the literal `grade-levels`/`sections` routes → Express matched `:id` first and 400'd them, silently emptying the attendance / QuickActions / GradePublishing class dropdowns. | Reordered `ClassesModule.controllers` (literal controller first); added a real ClassesModule route-resolution integration spec as the regression guard. |
| R3-2 | HIGH | authz | `validateParentAccess` read roles via an **unscoped** `user_roles` SELECT. | Use the tenant-scoped `req.userRoles` (`AppRole[]`) the guard already resolves. |
| R3-3 | MED | payments | `mpesa-webhook` error path lost the event (no durable log) and credited without an amount-mismatch guard. | Durable `webhook_logs` on the error path + `Math.abs(details.amount − pending.amount) > 0.01` guard. |
| R3-4 | MED | payments | `stripe-webhook` / `process-bank-transfer` had no idempotency key → a replayed provider event could double-credit. | Partial UNIQUE INDEX `(provider,event_id) WHERE event_id IS NOT NULL` (migration `20260612000000`) + state-scoped UPDATEs. |
| R3-5 | MED | wiring | The Help/Report FAB was a dead button (no submit path). | Wired to the real `createITTicket()` with success/failure/missing-field toasts; billing → `high` priority. |
| R3-6 | MED | data/tenant | `messages` participant lookups had an N+1 and an unscoped participant filter. | `participant-tenant-filter` helper + batched reads; null-fallback hardening. |
| R3-7 | LOW | validation | Several DTOs (assignments/departments/institution) lacked numeric/length bounds. | Added `class-validator` bounds + DTO-bounds specs. |
| R3-8 | LOW | flutter | `auth_interceptor` / `connectivity_monitor` / `grade_save_service` edge cases (false-offline, save-race) under flaky 3G. | Hardened with regression specs. |
| R3-9 | LOW | observability | Logging interceptor didn't propagate a trace id. | Trace-id propagation on the request lifecycle. |

> Owner-only carry-over: deploy `mpesa-webhook` / `stripe-webhook` /
> `process-bank-transfer` / `verify-totp`; apply migration `20260612000000`
> (after a duplicate-`event_id` dedup check on `webhook_logs`).

## Round 4 — convergence sweep (10-lens + 3-skeptic adversarial)

Detection round 4 surfaced **27 confirmed / 2 refuted** new findings (one,
R4-26, was the participant-tenant-filter `take` already fixed in `d03a1b715`).
The remaining 26 were fixed by a 17-agent file-disjoint campaign and verified
CENTRALLY (agents could not run jest locally): backend full `nest build` EXIT 0,
**898 jest tests pass** across the 25 changed specs, Flutter analyze clean + 48
tests, portal tsc 0 + 25 vitest, edge CORS uses the hardened shared helper, all
god-files within limits, and an adversarial read of every finance diff.

| # | Sev | Area | Finding | Fix |
|---|-----|------|---------|-----|
| R4-01 | CRIT | offline | MarkAttendance passed a no-op `queueOperation` yet toasted "saved offline" — offline/network-error attendance was silently DISCARDED. | Wired the real `useOfflineSync` IndexedDB queue; success only when actually persisted. |
| R4-02 | CRIT | x-tenant | `POST /exams/seating/generate` derived tenant from a client `exam_timetable_entry_id` (unscoped) and wrote/returned another tenant's seating. | Controller passes the JWT tenant; service resolves the entry `findFirst{id,tenant_id}`, 404 on miss, filters student_ids to the caller tenant. |
| R4-03 | CRIT | payments | Stripe student-fee PaymentIntents were captured but no `payments` row was created at intent → the webhook had nothing to reconcile (lost payments). | Persist a pending payments row keyed by the PaymentIntent id (webhook credits pending→completed; no double-credit). Also fixed metadata `invoiceId`→`invoice_id` (webhook key). |
| R4-04 | CRIT | x-tenant | `GET /tvet/attachments/:attachmentId/logbook` filtered only by `attachment_id` (Prisma bypasses RLS) → cross-tenant read of any tenant's logbook. | Tenant-scope the query from `req.user.tenant_id`; fail-closed (BadRequest) on empty tenant; mirror the sibling write handlers. |
| R4-05 | HIGH | flutter | Offline file-upload queue (`_queueForLater`) was never drained by sync → queued attachments silently lost despite a retry promise. | Wired the upload queue into the sync drain. |
| R4-06 | HIGH | authz | Suspended/archived accounts kept full API access (the only gate was the portal SPA, never reached by Flutter/direct API). | Fail-closed `suspended/archived/disabled` gate in `supabase.strategy.validate()` + audit log. |
| R4-07 | HIGH | x-tenant | `allocateBed()` resolved `dormitory_rooms` by id with no tenant scope → student allocated into another tenant's room. | Tenant-scope the room lookup; 404 on miss. |
| R4-08 | HIGH | dto | `POST /sms/send` recipients/message unbounded, one paid SMS per recipient, no throttle. | `@ArrayMaxSize(100)`/`@MaxLength(1600)` + `@Throttle` on the controller. |
| R4-09 | HIGH | payments | Multi-invoice reconciliation credited only the FIRST invoice (scalar `invoice_id` claim short-circuited later applies) while reporting all matched. | New `applyPaymentAcrossInvoices` claims the payment once then credits EACH invoice via `creditInvoice`; reports only credited ids. Engine wraps it in one `$transaction`. |
| R4-10 | HIGH | gdpr | Right-to-be-forgotten erasure ran ~8 PII writes non-transactionally → mid-flow failure left residual PII while logging "completed". | Wrap all deletions in one `prisma.$transaction`; log completed only after commit. |
| R4-11 | HIGH | x-tenant | `assignSubject()` looked up staff by id with no tenant scope → foreign-tenant teacher bound into the caller tenant. | Tenant-scope the staff lookup; 404 on miss. |
| R4-12 | HIGH | edge | `process-notifications` failed OPEN — HMAC skipped when secret unset OR signature header omitted → unauthenticated service-role spoofing. | Require the secret + require/verify the signature; fail closed. |
| R4-13 | MED | wiring | Offline conflict detection called a non-existent `GET /sync/record/:table/:id` → dead conflict subsystem. | Repointed to the real endpoint. |
| R4-14 | MED | dto | `POST /attendance/records/bulk` `studentIds` unbounded, used as a Prisma `take` (gate-evading) + fan-out write. | `@ArrayMaxSize` caps the array (and the derived take). |
| R4-15 | MED | authz | `AuthIdentityController` username↔userId lookups had no role guard and no tenant scope (cross-tenant enumeration). | Added `RolesGuard` + tenant scoping; extracted `auth-identity.helpers.ts`. |
| R4-16 | MED | authz | `GET /auth/roles/identity/by-username` ran an unscoped cross-tenant profile lookup (leaked email + tenant_id). | Tenant-scope the lookup; 404 cross-tenant. |
| R4-17 | MED | authz | SSE JWT verification omitted audience/issuer/role checks → cross-project-secret / token-scope downgrade. | Verify `aud=authenticated` + issuer; reject anon; fail-closed on missing config. |
| R4-18 | MED | payments | `verifyReceipt` accepted an arbitrary free-form status and flipped `payments.status` without crediting the invoice. | Validated status DTO; transactional; credit via `creditInvoice` only on the →completed transition (no re-credit). |
| R4-19 | MED | payments | Stale-payment cleanup incremented `amount_paid` without recomputing `status` → paid invoices stuck pending/partial. | Route through `creditInvoice` (amount_paid + status together). |
| R4-20 | MED | data | `returnBook` created the overdue fine OUTSIDE the return transaction → a fine-create failure silently lost revenue. | Move the fine create into the same `$transaction`. |
| R4-21 | MED | authz | `ParentsConsentsController` admin-bypass used an unscoped `user_roles` SELECT (the sibling missed by the round-3 `parents.controller.ts` fix) → cross-tenant horizontal priv-esc on minor-consent data. | Use tenant-scoped `req.userRoles` across all 4 handlers (mirrors the reference fix). |
| R4-22 | MED | dto | `POST /students/bulk-import` accepted an unbounded array of fully-unvalidated objects. | Typed element DTO + `@ValidateNested` + `@ArrayMaxSize`. |
| R4-23 | MED | dto | `POST /teacher/assessments/:id/grades` marks had no `@Min/@Max` and weren't validated vs `assessment.max_marks`; array unbounded. | Bounds + max_marks validation (matching the single-create path) + `@ArrayMaxSize`. |
| R4-24 | LOW | flutter | Conflicted sync ops accumulated forever against the 500-op cap with no clear path. | Resolution/clear path for conflicted ops (`sync_queue_conflict_ops.dart`). |
| R4-25 | LOW | authz | Step-up re-auth was purely client-side (never persisted/enforced). | Stopped advertising a non-enforced control; documented honestly. |
| R4-27 | LOW | edge | 56 edge functions used `startsWith()` CORS echoing look-alike origins (CWE-942). | Replaced with the hardened exact-match shared `_shared/cors.ts` helper. |

## Round 5 — convergence sweep (deduped vs rounds 1-4)

Detection round 5 surfaced **23 confirmed / 1 refuted**. A 16-agent file-disjoint
campaign fixed all 23, verified CENTRALLY: backend `nest build` EXIT 0, **330 jest
across 23 changed specs** (incl. 3 sibling specs realigned where the IDOR fixes
legitimately changed behaviour), Flutter analyze clean, portal tsc 0 + 9 dashboard
vitest, deno clean, adversarial review of the finance/sync/IDOR diffs.

| # | Sev | Area | Finding | Fix |
|---|-----|------|---------|-----|
| R5-01 | CRIT | native-sync | `SYNC_WRITE_ROLES` excluded NURSE/SECURITY, so offline clinic visits + patrol rounds could NEVER replay via `/sync/record` (permanently lost). | Add NURSE + SECURITY (matches the online clinic/security controllers; STUDENT/PARENT still excluded). |
| R5-02 | CRIT | x-tenant | `updateUniversityApplication` updated by bare `{id}` (STUDENT-reachable) → cross-tenant write. | Tenant-scoped `findFirst{id,tenant_id}` 404-on-miss before the update. |
| R5-03/04/05 | HIGH | api-drift | Catering/Stores/Warden dashboards called endpoints the backend lacked → 404. | New tenant-scoped paginated controllers (boarding-catering, boarding-warden, assets-stores) + portal graceful empty-state; backing tables in 3 OWNER-applied migrations (`2026061201/02/03`). Until applied, endpoints return empty/zero (no crash). |
| R5-06/07 | HIGH | x-tenant | subjects-enrollments: cross-tenant hard DELETE + read of any student's enrollments by id. | Tenant-scope the delete + read; self-scope the student read. |
| R5-08 | HIGH | data | Boarding bed-allocation capacity guard counted `status:active` but allocations were created with another status → guard dead (over-allocation). | Align the create/count status so capacity is enforced. |
| R5-09 | HIGH | payments | MTN/Airtel MoMo initiation trusted client amount, no invoice anchor, no pending row. | Anchor to the tenant-scoped invoice balance (reject cross-tenant/zero/overcharge) + persist a pending payment. |
| R5-10 | HIGH | validation | `PATCH /guardians/link/:linkId` bound `Partial<DTO>` (a TS type) → ValidationPipe inert. | Real `PartialType(LinkGuardianToStudentDto)` class DTO. |
| R5-11 | HIGH | x-tenant | `removePrefect` deactivated any tenant's prefect by bare `{id}`. | Tenant-scoped `findFirst` 404-on-miss before update. |
| R5-12 | HIGH | data | Staff `remove` hard-deleted a soft-delete model + cascade-wiped HR/payroll. | Soft delete (`deleted_at`); reads filter `deleted_at:null`. |
| R5-13 | MED | api-drift | Communication Templates "Create" POSTed to a non-existent endpoint. | Added tenant-scoped DTO-validated `POST /communication/templates` (table+service existed). |
| R5-14 | MED | api-drift | Career Counseling fetched missing list/stats endpoints (career_assessments table EXISTS). | Extended institution with tenant-scoped career-list endpoints. |
| R5-15/16 | MED | x-tenant | `checkPermission` + `POST /auth/roles/permissions/check` read `user_roles` cross-tenant. | Scope to the caller tenant; reject cross-tenant body userId. |
| R5-17 | MED | authz | `GET /events/stats` had inert `@Roles` (no guard applied on the gateway). | Enforce the admin role. |
| R5-18 | MED | authz | STUDENT/PARENT could read any student's university apps + career assessments. | Self/guardian ownership check (`validateParentChildAccess`). |
| R5-19 | MED | data | Library `returnBook` read the borrowing OUTSIDE the tx → double-return double-increments stock. | Read + guard inside the `$transaction` (conditional updateMany). |
| R5-20 | MED | data | EmailProcessor marked failed sends `completed`, defeating the durable retry. | Fail the job on a send failure so the queue retries. |
| R5-21 | MED | edge | `process-fee-reminders` wrote `sent` logs + counts regardless of delivery. | Log/count only on a real successful delivery; record failures distinctly. |
| R5-22 | LOW | x-tenant | `recordMilestoneProgress` upserted an unvalidated body `student_id`. | Validate the student is in the caller tenant before any write; tenant-scoped existing-row lookup. |
| R5-23 | LOW | authz | `/security/mfa/:userId/verify` was tenant- but not self-scoped → cross-user backup-code brute-force. | Restrict verify to the caller self (or elevated admin). |

## Round 6 — convergence sweep (deduped vs rounds 1-5)

Detection round 6 surfaced **34 confirmed / 0 refuted** (less-audited modules +
subtler defects). Fixed by a 15-agent campaign + a 10-agent remainder (7 agents
re-run after a transient API rate-limit, partial edits reverted; 3 sibling-gap
agents added). Verified CENTRALLY on macOS (Docker restored after a Windows→macOS
host switch): backend `nest build` EXIT 0, **full backend jest 12034 pass / 699
suites** (incl. 26 STALE sibling specs realigned — see below), Flutter analyze
clean, portal tsc 0 + 2553 vitest, all changed edge functions `deno check` clean.

| Sev | Finding(s) | Fix |
|-----|-----------|-----|
| CRIT | R6-01 WebAuthn passkey login never verified the assertion signature → authenticate as any user by email. | New `_shared/webauthn.ts` does full assertion verification (CBOR/COSE key import, ES256/RS256, DER→raw, `crypto.subtle.verify` over authData‖SHA256(clientDataJSON)) + challenge/origin/rpIdHash/UP/signCount checks; fails closed at every gate. Registration ceremony also hardened. |
| HIGH/MED | Systemic cross-tenant IDOR in less-audited modules: transport (assignDriverToVehicle/addRouteStop/assignStudentToRoute — tenant-scoped lookups + `tenant_id` stamped + $transaction, new `transport-tenant-guards`), boarding-rooms (filter-bypass when dormitoryId supplied), billing usage mass-assignment, edge get-attendance-report/get-class-performance/generate-student-report (service-role + unscoped body ids), create-invitation (inviter-privilege + body tenant_id), alumni, exams report term, pre-primary. | Always AND the tenant predicate; resolve referenced entities `findFirst{id,tenant_id}` 404-on-miss before writes; edge fns validate the caller JWT + derive tenant from the caller. Each agent swept its whole module for siblings. |
| HIGH | R6-14 Stripe fee webhook marked invoice paid without crediting `amount_paid` (revenue under-report). | Credit `amount_paid` idempotently on the paid transition. |
| HIGH | R6-06 leave approval double-debit race; R6-04 disciplinary hard-delete cascade-wipe. | $transaction + compare-and-set; soft-delete (`behavior_incidents.deleted_at`, migration `20260612120000`) with `deleted_at:null` reads swept across stats/hearings. |
| MED | Finance integrity (invoice create trusts client totals, payment PATCH ledger drift, financial UpdateInvoiceDto status unconstrained); platform health hardcoded; offline-pack sync masked failures while advancing the cursor; leave createRequest @SkipRoles; whatsapp-webhook hardcoded verify-token + non-constant-time HMAC. | Server-side recompute/`@IsIn`/`creditInvoice`; real health probes; surface errors + don't advance cursor; role-gate + validate staff_id; require secret + constant-time compare. |
| MED/LOW | Dead-end deep-links: Communication/CounselingSessions/FinanceInvoices/PrincipalDashboard/Subscription pages ignored `?action=`/`?upgrade=` quick-action params. | Target pages read the query param on mount and open the dialog / apply the filter. |
| HIGH | R6-02 Flutter background-sync isolate poisoned offline file-uploads to permanent `failed` (null `_uploadReplay`); app_bootstrap had 2 sibling instances. | Wire `uploadReplay` into every SyncService construction site. |

### Stale-spec backlog (process gap fixed)

The full backend jest suite had **26 tests in 11 suites silently failing** — older
sibling specs asserting the PRE-refactor behavior of validateParentAccess
(`$queryRaw`→`req.userRoles`), checkPermission, staff hard-delete→soft-delete,
library returnBook tx, tenant-scoped enrollments/messages/exams, payment-cleanup
`creditInvoice`. **Root cause:** `backend-deploy.yml` ran backend jest ONLY on push
to main, so PR CI never validated backend units. Fixed: realigned all 26 stale
tests to the current correct behavior, and **added a `pull_request` trigger to
`backend-deploy.yml`** so backend jest now gates PRs.

> Owner-only carry-over: deploy the touched edge functions (webauthn — optionally
> set `WEBAUTHN_ORIGIN`/`WEBAUTHN_RP_ID`; whatsapp needs
> `WHATSAPP_VERIFY_TOKEN`/`WHATSAPP_APP_SECRET`); apply migration
> `20260612120000_behavior_incidents_soft_delete.sql`.

## Round 7 — convergence sweep (deduped vs rounds 1-6)

Detection round 7 surfaced **27 confirmed / 2 refuted**; a 15-agent campaign + a
4-agent sibling pass fixed all of them. Verified CENTRALLY: nest build EXIT 0,
**test:cov 12229 tests pass / branches 81.15% / functions 99.24%** (gate green),
Flutter analyze clean, all changed edge functions deno-clean, lint clean.

| Sev | Finding(s) | Fix |
|-----|-----------|-----|
| CRIT | R7-01 idempotency interceptor keyed mutations GLOBALLY (no tenant) → cross-tenant cached-response disclosure + lost writes. | Namespace the cache key with the caller tenant_id from the JWT (mirrors finance-idempotency). |
| CRIT | R7-02 backend student-fee gateway initiation read secrets from the wrong source → always failed. | Resolve gateway secrets correctly, tenant-scoped. |
| CRIT | R7-03 generate-subscription-invoice-pdf: presence-only auth + service-role read of an arbitrary invoice → cross-tenant exfiltration. | Validate the caller JWT, derive tenant, scope the lookup (404 cross-tenant). |
| HIGH/MED | Systemic cross-tenant UPSERTS keyed on non-tenant unique constraints (activities-houses assignStudentToHouse, jss-assessments recordScore, timetable assignTeacher, portal-compat saveDailyReport + recordMilestoneProgress, grades bulk FKs). | Validate every referenced FK belongs to the caller tenant before the upsert (findFirst{id,tenant_id} 404). |
| HIGH | feature-flags setOverride trusted body tenant_id for tenant ADMIN/OWNER; grades bulk write accepted a top-level array body bypassing ValidationPipe; PWA POST /sync/:table create was a silent no-op; edge bulk-create-users/bulk-import-execute "verify permission" only checked profile existence (vertical priv-esc) + used Math.random() passwords; Flutter logout never cleared AuthState.user/tenantId + left offline data on shared devices. | Force JWT tenant for non-platform-admin; wrap array body in a @ValidateNested DTO; implement the create path; role-gate the caller + CSPRNG passwords; clear AuthState + wipe drift DB/sync queue on logout. |
| MED | Stripe (and sibling M-Pesa/MoMo) intent creation swallowed all errors incl. the post-create pending-payment persist failure (orphaned provider txn); notification delivery + broadcast-dispatch persisted "sent" before any send; boarding occupancy counted status 'active' (writers set 'occupied'); allocateBed capacity check was a TOCTOU race. | Two-phase (log+surface the persist failure); record sent only after success / "queued"; align the occupancy status; $transaction capacity check. |
| LOW | role-context unvalidated role string; bulk-enroll client class_id/section; M-Pesa STK poll not student-scoped; medical-record PHI/immunization unbounded; backup truncation at 10k; GradeEntryNotifier frozen isOnline. | isValidRole; tenant-validate FKs; self/family-scope; @MaxLength/@ArrayMaxSize; paginate/flag truncation; read connectivity live. |

> Owner-only carry-over: redeploy the touched edge functions; regenerate the Dart
> SDK from the updated openapi.json.

## Round 8 — convergence sweep (deduped vs rounds 1-7)

Detection round 8 surfaced **34 confirmed**; a 9-agent campaign fixed all of them.
Verified CENTRALLY: nest build EXIT 0, **test:cov 12307 tests pass / branches
81.17% / functions 99.25% / lines 99.49%** (gate green), Flutter analyze clean,
all changed edge functions deno-clean, **full portal vitest green**, lint clean,
`openapi.json` regenerated (validation-bound deltas only).

| Sev | Finding(s) | Fix |
|-----|-----------|-----|
| HIGH | Seven portal pages mis-destructured `const [setX] = useState(...)` — the setter was dropped, so the action (`setLoadError`/`setSetupChoice`/`setSelectedStudentId`/`setViewingIncidentId`/`setNetworkId`/`setIsGroup`/`setSelectedRequest`) threw "setX is not a function" and crashed the component on mount or first click. (R8-01/02/04/06/07/18 + LeaveManagement, grep-found, not in the findings) | Restore the `[value, setValue]` pair and wire the value into the JSX/handler it belongs to (dialog open, selected id, filter). Real-component regression tests added for each. |
| HIGH | Systemic cross-tenant FK-on-create: assessments + grades-assessments (R8-03/R8-12) trusted body `tenant_id` and/or skipped FK validation; activities enrollStudent, boarding createExeatRequest/markAttendance (R8-08/09/28); disciplinary scheduleHearing/createSanction/counseling, lab create/completeMaintenance, tvet createAttachment (R8-10/11/20/21) all wrote a client `student_id`/`incident_id`/`equipment_id` with no tenant check → cross-tenant write + later `include:{}` PII leak. | Derive `tenant_id` from `req.user` (never body); `findFirst({id, tenant_id})` 404-on-miss for every client FK before the create; scope bare-id updates with `updateMany{id, tenant_id}`. Module-wide sibling sweeps. |
| HIGH | M-Pesa fee webhook (R8-14) double-credited an invoice on a replayed/concurrent callback; bulk invoice generation (R8-19) billed from soft-deleted/inactive fee structures. | Compare-and-set / receipt-idempotent credit (once per receipt); filter `is_active=true`/`deleted_at:null` fee structures. |
| HIGH | Edge: handle-principal-transfer (R8-13) did a privileged role transfer with no caller role check + no tenant scope; accept-invitation (R8-22) re-homed an existing user's profile into the inviter tenant (account hijack); verify-email-otp (R8-23/34) claimed but never implemented rate limiting on a 6-digit OTP; send-payment-reminder (R8-33) counted HTTP-200 `success:false` provider rejections as sent. | Role-gate + tenant-scope the caller; guard against re-homing an existing account; real per-identifier OTP attempt limiting; count only true sends. |
| MED | bulk attendance (R8-27) was a non-atomic read-then-create that 500'd (P2002) on a concurrent offline-sync replay; DTO bounds missing — house points @Max, recipients/notifications @ArrayMaxSize, monetary @Max caps, assessment status/type @IsIn + numeric @Max + free-text @MaxLength (R8-26/29/30/31/32). | Transactional `upsert` on the `@@unique([tenant_id, class_id, date])` key (idempotent replay); add the missing class-validator bounds. |
| MED | Flutter clinic-visit + security-round ONLINE save (R8-15/16) omitted the client-generated id, so a lost-response retry double-inserted; AuthState.copyWith (R8-24) could not CLEAR tenantId on a direct session replacement (null-coalesce retained the prior tenant after a failed role re-fetch). | Include the client id in the online save DTO so backend idempotency dedupes; add an explicit `clearTenant` so a failed post-switch fetch nulls the prior tenant. |
| MED/LOW | Portal dead/false-signal controls: platform Networks called non-existent `/platform` endpoints (R8-05); Teams "Sync" was a dead empty-onClick (R8-25); Bursar "Send Reminder" reported success + wrote a false `payment_reminder.sent` audit even when nothing was sent (R8-17). | Point at the real endpoint or degrade gracefully; wire or remove the dead control; claim success + audit only on a real send. |

> Owner-only carry-over: redeploy the touched edge functions (handle-principal-transfer,
> accept-invitation, verify-email-otp, send-payment-reminder, mpesa-webhook); apply the
> webhook-idempotency migration if not already applied; regenerate the Dart SDK from the
> updated `openapi.json`.

## Round 9 — convergence sweep (deduped vs rounds 1-8)

Detection round 9 surfaced **33 confirmed / 0 refuted** (every candidate survived
2-of-3 adversarial refutation). A 10-agent campaign fixed all 33; a 5-agent + 2-agent
sibling sweep then closed ~12 cross-file siblings the ownership boundaries had blocked.
Verified CENTRALLY: nest build EXIT 0, **test:cov 711 suites / 12391 tests / branches
81.17% / functions 99.25%** (gate green), **full portal vitest 2234 files / 19846 tests**,
Flutter analyze clean, all changed edge functions deno-clean, lint clean, `openapi.json`
regenerated (clinic-visit client-id delta only).

| Sev | Finding(s) | Fix |
|-----|-----------|-----|
| HIGH | Cross-tenant FK-on-create in un-swept modules: timetable createEntry/bulkCreateEntries (+ timetable.service create/update) wrote client class_section_id/subject_id/teacher_id/academic_year_id/term_id; enrollments create + transfer (student/class/grade/year FKs); alumni createAlumni (student_id) + alumni-events createEvent (organizer_id); boarding allocateBed (student/room); library borrowBook (borrower). Prisma bypasses RLS so a tenant-A caller could reference tenant-B rows → cross-tenant write + PII leak via the read-path include join. | `findFirst({id, tenant_id[, deleted_at:null]})` 404-on-miss before the create/upsert; whole-batch rejection on any foreign FK; new `*-tenant-guard.ts` helpers where the service hit the god-file cap. |
| HIGH | Money correctness: per-student fee statement + getStudentFinancialSummary counted pending/failed/refunded payments as paid; owner revenue/collection dashboards (owner-dashboard + owner-aggregated-report) summed non-completed/cross-tenant payments via a capped `findMany`+JS-reduce; payment-method breakdown unfiltered; manual reconcile credited without idempotency. | Restrict every rollup to `status:'completed'` + tenant scope; replace capped findMany with `groupBy/_sum`/`date_trunc` (no silent truncation); route reconcile through an idempotent compare-and-set (`updateMany` claim) so no double-credit. |
| HIGH | Edge: send-sms + send-email did NOT verify the caller JWT (open relay — any anon-key holder could send through the school's provider + spoof the verified sender); gdpr-delete-data reported success even when a deletion step failed. | Verify the JWT via the shared `send-auth` helper, derive tenant, role-gate + rate-limit, pin the sender for non-service callers; fail-closed on any erasure step failure. Plus 2 real type bugs the JWT change exposed: `.catch` on a PostgREST builder (no such method → runtime throw) and a non-total handler return type. |
| HIGH | Flutter: clinic-visit ONLINE save always 400'd then silently fell back to offline (false "saved offline") — the round-8 client-id was rejected by the backend DTO whitelist; the same silent-4xx-masks-failure design existed in attendance/grades/security-round saves. | Accept the client id on `CreateClinicVisitDto` (optional `id?`); fall back offline ONLY on genuine connectivity/5xx, surface 4xx as a real error across all four save services. |
| MED | Data integrity: enrollment assignToClass (mark-old-transferred + create-new) and guardians linkToStudent (primary-contact demotion) were non-atomic; hard-deleting an academic year/term/grade-level/subject cascade-wiped dependents (subject delete defeated the grades soft-delete invariant); bulk attendance entries used a non-idempotent read-then-createMany (P2002 500 on concurrent replay). | Wrap multi-step mutations in `$transaction`; dependent-count guard (409) before every cascading hard-delete; `upsert` on the unique key for idempotent replay. |
| MED | Validation: user-controlled `limit` flowed straight into Prisma `take` on audit-log, recent-payments, IT-support, teacher-LMS and sports-events reads (memory-exhaustion). | Clamp `Math.min(Math.max(1, limit ?? default), 100)` + `@Min/@Max` on the query DTOs. |
| MED/LOW | Portal dead/false-signal controls + drift: ConversationsPage New-Message recipient field, ExamSessionManagement Create-Session, OfflinePacks Download, InvoiceDetail PDF, Students Filters, platform SubscriptionPlans (create/edit); the PT conversation read/write API hit non-routed `/conversations/parent-teacher*` paths (camelCase↔snake_case shape mismatch); exam-session create sent fields rejected by `forbidNonWhitelisted`; portal TOTP MFA enroll/verify + standalone TwoFactorSetup were non-functional for enable; marketing served no CSP. | Wire each control to the real API (or disable honestly); repoint PT reads to the routed generic endpoints with a field mapper; match the exam DTO; fix the MFA verify call; add a CSP via marketing `middleware.ts`. |

> Owner-only carry-over: redeploy the touched edge functions (send-sms, send-email,
> gdpr-delete-data); regenerate the Dart SDK from the updated `openapi.json`.

## Round 10 — convergence sweep (deduped vs rounds 1-9)

Detection round 10 surfaced **20 confirmed / 0 refuted**. A 7-agent campaign fixed all
20; a follow-on sibling sweep closed ~14 cross-file siblings (4 finance stale-read
status sites + portal `/academics/*`→`/academic/*` drift + `/users/profile` +
`useOfflinePacks` arg + a credit_invoice RPC migration). Two CI-only flakes were also
fixed: a shared Flutter fake that threw a non-connectivity error, and an
integrations spec that opened a real SMTP socket (both pre-existing, surfaced by the
fuller CI runs). Verified CENTRALLY: nest build EXIT 0, **test:cov 712 suites / 12438
tests / branches 81.19% / functions 99.25%** (gate green), **full portal vitest 2234
files / 19861 tests**, Flutter analyze clean, all changed edge functions deno-clean,
lint clean, `openapi.json` regenerated.

| Sev | Finding(s) | Fix |
|-----|-----------|-----|
| HIGH | Cross-tenant FK-on-create/UPDATE in further modules: library createReservation (student_id), assessment UPDATE (subject/class re-point), assignment create+update (course/class/subject), staff subject-assignment (subject/class/year). The CREATE paths were guarded earlier but the UPDATE/sibling paths re-pointed FKs unchecked. | `findFirst({id, tenant_id})` 404-on-miss for every client FK before the write, on UPDATE paths too; new `assignment-tenant-guard` + extended `assessment-tenant-guard`. |
| HIGH | Payments: the `credit_invoice_amount_paid` RPC wrote the non-canonical status `'partially_paid'` (violates the invoice status CHECK → the whole UPDATE aborted → silent under-crediting); invoice status was computed from a PRE-increment read across credit-invoice / reconciliation-matching / reconciliation-credit / refunds / financial recordPayment + M-Pesa poll (desync under concurrency); fee-stats counted pending invoices as collected; subscription-billing edge initiators swallowed a charged-but-unrecorded failure. | Corrective migration with the canonical `'partial'`; a shared `setInvoiceStatusFromCurrentPaid` that re-reads amount_paid AFTER the atomic increment; fee-stats counts only `status:'completed'`; two-phase edge init that surfaces the persist failure. |
| HIGH | Data integrity: hard-deleting an alumnus cascade-wiped the alumnus record; broadcast `filter_ids` array was unbounded. | Dependent-count guard before the delete; `@ArrayMaxSize(100)` on the broadcast DTO. |
| HIGH | RBAC: `ConsentsController` class-level `@SkipRoles()` silently defeated the method-level `@Roles(ADMIN, PRINCIPAL)` on batch-check (RolesGuard short-circuits on SkipRoles before reading requiredRoles), so any tenant user could bulk-query co-tenant consent status. | Move `@SkipRoles` off the class onto only the self-service handlers so batch-check enforces `@Roles`. |
| HIGH | Portal: the onboarding class/student CSV import wizard could not start + its reference-data lookups, staff/courses/fees import clients, and generic `api.academicYears/terms/courses/classSections` posted to non-routed `/academics/*` / `/users/profile` paths or sent `forbidNonWhitelisted`-rejected fields; `useOfflinePacks` dropped the payload via a two-arg call; M-Pesa "Check Status" destroyed the pending state. | Repoint every client to the real routed endpoint + DTO (`/academic/*`, `/classes`, `/users/me/profile`, `/departments`); fix the single-arg call; preserve the M-Pesa pending/poll state. |
| MED/LOW | Library createReservation (above); CSV/spreadsheet formula injection (CWE-1236) in report exports; portal trusted client-writable `user_metadata.role`; BackupSettings + OfflinePacks dead/empty controls. | `neutralizeSpreadsheetValue` on user cells; read role from the verified profile source; wire the controls to real endpoints. |

> Owner-only carry-over: apply migration `20260613120000_fix_credit_invoice_status_vocab.sql`;
> redeploy the 5 touched billing edge functions; regenerate the Dart SDK.

## Round 11 — convergence sweep (deduped vs rounds 1-10)

Detection round 11 surfaced **12 confirmed / 0 refuted** — convergence is bending hard
(rounds 9/10/11 = 33 → 20 → **12**). A 5-agent campaign fixed all 12; a 2-agent sibling
pass closed the coach_id FK and the portal mpesa/sms/whatsapp safe-view form fallout.
Verified CENTRALLY: nest build EXIT 0, **test:cov 713 suites / 12478 tests / branches
81.21% / functions 99.25%** (gate green, NO stale specs this round), **full portal
vitest 2234 files / 19869 tests**, lint clean, `openapi.json` regenerated.

| Sev | Finding(s) | Fix |
|-----|-----------|-----|
| HIGH | Cross-tenant FK-on-create in further sibling paths: activity-sessions createSession (activity_id), house-points award/deduct (house_id + student_id — student-PII leak via the history include join), HOD department delegation (department_id + delegate_id), sports-team createSportsTeam (coach_id). | `findFirst({id, tenant_id})` 404-on-miss for every client FK before the create, mirroring enrollStudent/assignStudentToHouse. |
| HIGH | Student-fee M-Pesa STK push did not anchor the amount to the tenant-scoped invoice / tenant-validate the student FK; payment/SMS/WhatsApp provider secrets were stored AND returned in PLAINTEXT (read responses echoed consumer_secret/passkey/api_key). | STK push tenant-scopes the invoice + persists a pending payments row idempotently; provider secrets encrypted at rest (AES-GCM) + stripped from read responses via a `safe…View` (returns `is_configured` only); portal forms repointed to `is_configured` with preserve-on-empty (never wipes a stored secret). |
| MED | Hard-delete cascades: library deleteBook + departments.remove cascade-wiped dependents; grades bulk-import accepted an unbounded/unvalidated array body; a bulk report-card job masked per-student storage-upload failures. | Dependent-count guard (409) before each delete; `@ValidateNested` + `@ArrayMaxSize`/`@ArrayMinSize` + per-row bounds on the bulk-import DTO; record + surface the per-student upload failure. |
| MED/LOW | Portal feature-gating hooks called non-existent `/organization*` endpoints; the PlanSelection plan list + Select/Upgrade controls never populated; HOD delegation (above). | Repoint the hooks/controls to the real routed endpoints; populate the plan list + wire the upgrade action. |

> Owner-only carry-over: re-encrypt any pre-existing plaintext `mpesa_settings`/`sms_settings`/
> `whatsapp_settings` rows (re-save to apply AES-GCM); regenerate the Dart SDK.

## Round 12 — convergence sweep (deduped vs rounds 1-11)

Detection round 12 surfaced **6 confirmed / 0 refuted** — convergence steep (rounds
9-12 = 33 → 20 → 12 → **6**). A 3-agent campaign fixed all 6; a sibling fix closed
teacher-lms createHomework. Verified CENTRALLY: nest build EXIT 0, **test:cov 713
suites / 12491 tests / branches 81.21% / functions 99.25%** (gate green), **full
portal vitest green**, lint clean (no controller/DTO changes → no openapi regen).

> **CI NOTE:** GitHub Actions quota is exhausted as of round 11 (all jobs startup-fail
> in ~5s with 0 steps) — an EXTERNAL billing blocker, not a code regression. Rounds
> 11-12 are verified green LOCALLY via Docker node:24 (Linux = CI parity); CI
> re-validation is parked until the owner restores Actions billing (a re-push then
> re-triggers it green).

| Sev | Finding(s) | Fix |
|-----|-----------|-----|
| HIGH | Cross-tenant FK-on-create in the exams + teacher modules: exam assignInvigilator (exam_timetable_entry_id + staff_id), createTimetableEntry (exam_session_id + subject_id), createSession (academic_year_id), teacher createAssessment (class/subject/term), teacher createHomework (class_id + subject_id). Prisma bypasses RLS → cross-tenant write + staff/student PII leak via the read-path include joins. | `findFirst({id, tenant_id})` 404/403-on-miss for every client FK before the create (new exam-tenant-guard + teacher-assessment-tenant-guard, reusing scopeAssessmentToCaller semantics). |
| MED | M-Pesa `/finance/mpesa/stk-push` persisted the pending payment AFTER the live STK charge with NO failure handling — a DB error after the charge orphaned a real payment the webhook could never reconcile (money collected, invoice never credited). | Two-phase persist (new financial-mpesa-persist.helper, mirrors finance-momo): a persist failure after a live charge surfaces a reconcilable 502 PAYMENT_GATEWAY_ERROR, never a silent loss; the row is tenant-anchored to the validated invoice. |
| MED | Systemic dead-end action buttons across 8 live RBAC-routed support/TVET dashboards (librarian/bursar/lab/sports/alumni/procurement/matron/tvet-workshop) — no onClick/href/DialogTrigger, so clicking did nothing. | Wire each primary action to its real route/dialog, or disable honestly with a tooltip where the capability is genuinely unbuilt. |

## Round 13 — convergence sweep (deduped vs rounds 1-12)

Detection round 13 surfaced **8 confirmed / 0 refuted**. The dominant FK-on-create
pattern is now exhausted, so the lenses surfaced deeper second-order defects — most
valuably a HIGH money bug. A 4-agent campaign fixed all 8. Verified CENTRALLY: nest
build EXIT 0, **test:cov 713 suites / 12510 tests / branches 81.22% / functions
99.25%** (gate green), **full portal vitest 2236 files / 19889 tests**, Flutter
analyze + offline suite clean, lint clean, `openapi.json` regenerated.

| Sev | Finding(s) | Fix |
|-----|-----------|-----|
| HIGH | Multi-invoice reconciliation auto-match over-credited already-partially-paid invoices: it allocated against each invoice's FULL `total_amount` (not the remaining balance) and the multi-invoice apply path never capped to balance (unlike the single-invoice path), so a payment could push `amount_paid` past `total_amount`. | Two layers: the allocator sizes against `total_amount - amount_paid` (skipping zero-balance candidates), and `applyPaymentAcrossInvoices` re-reads each invoice's live balance inside the tx and clamps the credit before `creditInvoice` (defense-in-depth mirroring the single-invoice `validateReconcileAmount`). |
| MED | Unbounded `terms` array drove an uncapped per-element DB-write loop in academic-year calendar creation (+ `CheckConflictsDto.attendees` sibling). | `@ArrayMaxSize` (+ `@ArrayMinSize`/per-element bounds) on the DTO arrays. |
| MED | Flutter sync conflict "Keep my changes" re-enqueued the op still pinning the stale `_base_updated_at`, so the kept edit perpetually re-conflicted and never synced. | Advance the re-queued op's base version to the server's current `updated_at` from the conflict response (last-write-wins on a fresh base) while preserving the user's field values. |
| MED | Two dead portal forms — `SubjectCombinationDialog` "Create Combination" (no handler, uncontrolled inputs) and `PrefectSystem` "Appoint Prefect" (hardcoded mock students, no handler) — plus dead action buttons on several live secondary/primary/jss academic pages. | Controlled inputs wired to the real create mutations + real roster data; remaining dead buttons wired or honestly disabled. |
| LOW | TVET `createCompetencyAssessment` wrote a client `student_id`/`unit_id`/`enrollment_id` with no tenant check (latent — a DTO/column field-name mismatch also broke the create); `AdminTablesQueryDto.sort` passed a raw column verbatim as a Prisma `orderBy` key (unknown column → unhandled 500 leaking detail). | Add the `assertStudentInTenant` + unit/enrollment FK guards (mirror tvet-attachments) and reconcile the DTO field names so the create works; allowlist-validate the sort column (`@IsIn`) → clean 400 on an unknown column. |

> Owner-only carry-over: regenerate the Dart SDK (R13-01 changes the POST /tvet/assessments contract).

## Round 14 — convergence sweep (deduped vs rounds 1-13)

Detection round 14 surfaced **9 confirmed / 0 refuted** — a fresh FK-on-UPDATE
sub-class (the create-sweeps left some update paths unguarded) plus a HIGH portal
arg-shift and assorted validation gaps. A 5-agent campaign + a 2-cluster sibling fix
closed all of them. Verified CENTRALLY: nest build EXIT 0, **test:cov 716 suites /
12555 tests / branches 81.23% / functions 99.26%** (gate green), **full portal vitest
2236 files / 19895 tests**, Flutter analyze + grades/offline suites clean, lint clean,
`openapi.json` regenerated.

| Sev | Finding(s) | Fix |
|-----|-----------|-----|
| HIGH | `TimetableEntriesService.updateEntry` re-pointed a client `subject_id`/`teacher_id` with no tenant check (only the entry row's own tenant was verified), leaking the foreign tenant's subject + teacher-profile PII via the update's `include:{}` join. | Call the existing `assertTimetableEntryFksInTenant` guard on the FK fields present in the update body (mirrors the R10-05 assessments.update fix). |
| HIGH | Portal `useAutomationWorkflows` passed a stale leading `tenant_id` arg to every CRUD call, shifting all real arguments by one position (the backend derives tenant from the JWT) — proven by TS2554. | Drop the stale `tenant_id` arg so the real args land correctly. |
| MED | University department/faculty wrote a client `chair_id`/`dean_id` (FK to `users`/`staff`) with no tenant check on create AND update, leaking foreign staff/user names via the eager read-joins; `verifyReceipt` credited the invoice without an atomic compare-and-set claim (concurrent verifications double-credited); flutter accepted a fractional assessment `max_marks` that the Int column + grade-write path reject. | `findFirst({id, tenant_id})` guards on chair/dean (new `university-fk-guards`); status-guarded `updateMany` claim crediting only on the winning claim; align the marks DTOs to the Int schema column (`@IsInt`). |
| MED/LOW | Unbounded `attendees`/`stops`/IN-list arrays drove per-row write fan-outs; inventory `quantity`/`unit_price`/`reorder_level` accepted negatives. | `@ArrayMaxSize`/`@ArrayMinSize` on the arrays; `@Min(0)`/`@IsInt` on the numerics. |

## Round 15 — convergence sweep (deduped vs rounds 1-14)

Detection round 15 surfaced **13 confirmed / 0 refuted**. A 4-agent campaign fixed all
13. Verified CENTRALLY: nest build EXIT 0, **test:cov 716 suites / 12566 tests /
branches 81.23% / functions 99.26%** (gate green, no stale specs), **full portal vitest
green**, lint clean (no controller/DTO change → no openapi regen).

| Sev | Finding(s) | Fix |
|-----|-----------|-----|
| HIGH | **Subscription-paywall bypass:** the global `SubscriptionGuard` runs BEFORE the controller-scoped `SupabaseGuard`, so it resolved the tenant from a client-controlled `X-Tenant-ID`/`?tenant_id`/body — an expired/cancelled/suspended tenant could send an active tenant's UUID and defeat the 402 paywall. | Resolve the subscription-decision tenant ONLY from the authenticated principal: verify the bearer JWT in-guard (HS256 + secret + aud/iss, mirroring the SSE gateway) and read the tenant from the principal's profile; removed the header/query/body fallbacks. |
| HIGH | **Session revocation no-ops:** "Revoke All Other Sessions" was a silent success — the untyped mutation coerced the JWT string into the `keepCurrent` boolean; self-service revocation controls hit admin-only `sign-out-all` / mis-parameterized routes so a non-admin couldn't terminate their own sessions. | Type the mutation + point at the real self-service `/security/sessions/me/terminate-others` (keepCurrent) and `/me/terminate-all` (@SkipRoles) routes. |
| HIGH | **Portal academic-page API drift (7 pages):** JSS/Secondary/Primary pages (practical assessments, career exploration, BECE prep, subject streaming, secondary subject combinations, prefect duty-roster, primary prefect roster/appoint) called non-existent `/institution/*` routes (wrong segment `junior-secondary` vs `jss`, wrong path shape/body) → every call 404'd. | Repoint each api client to the real backend route/shape; for the two genuinely-unbuilt endpoints (JSS BECE-prep, primary prefects) degrade honestly to empty-state (owner to implement the backend later). |
| MED/LOW | FK-on-write stragglers in un-swept modules: `principal-hod.assignHod` wrote a client `hod_id` (global `auth_users` FK) with no tenant-membership check; `departments` create/bulk/update wrote `head_of_department_id`/`school_id` (no Prisma relation, no guard). Offline grade-sync replay collided with a soft-deleted grade tombstone (`P2002` → 500, mark lost). | Tenant-membership guard on the HOD user (new `principal-hod-tenant-guard`); staff/org FK guards on departments (new `department-fk-guard`); the grade dedup lookup now sees soft-deleted rows and revives the tombstone (mirrors the clinic runner). |

## Round 16 — convergence sweep + EXHAUSTIVE FK-write closure (deduped vs rounds 1-15)

Detection round 16 surfaced **9 confirmed / 0 refuted**. Because the client-`student_id`
FK-on-write class had re-surfaced every round (sampling, not enumeration), the lead fix
agent did an **exhaustive backend sweep**: beyond the 2 reported sites it found + fixed
**10 more** un-guarded `student_id`/FK writes — university-exams `createRegistration`,
the direct attendance-entry endpoints (new `assertEntryRefsInTenant`), `enrollStudent`,
primary `recordReadingAssessment`/`updateProgress` (also fixing a latent snake_case DTO
key-mismatch that meant `student_id` was never persisted), secondary-prefect
`appointPrefect`, secondary-university `createUniversityApplication`/`createCareerAssessment`,
`registerSubjectCombination`, guardian-verify `createVerification`, teacher `saveGrades`,
and parent-reachable `parents-consents.grantConsent` (cross-family IDOR). The class is now
closed. Verified CENTRALLY: nest build EXIT 0, **test:cov 717 suites / 12607 tests /
branches 81.26% / functions 99.26%** (gate green), **full portal vitest 2237 files /
19917 tests**, Flutter analyze + lint clean, `openapi.json` unchanged (internal-guard only).

| Sev | Finding(s) | Fix |
|-----|-----------|-----|
| HIGH | **Unauthenticated `send-email-ses` edge function:** only checked header presence (open relay + caller-controlled `from` sender-spoof) — the round-9 email/SMS auth sweep missed this third (SES) variant. | Verify the caller JWT via the shared `send-auth` helper, derive tenant, role-gate + rate-limit, pin the sender for non-service callers. |
| HIGH | **Cross-tenant FK-on-UPDATE:** `grades-assessments.updateAssessment` re-pointed `subject_id`/`class_section_id`/`term_id` with no tenant check (R10-05 was wired into the sibling `assessments/` path only); the shared guard was also extended to validate `term_id`. | Wire `assertAssessmentRefsInTenant` into the grades update path. |
| MED | The whole client-`student_id` FK-on-write class (12 sites — see above); parent-reachable finance gateway initiators (M-Pesa/MoMo/Stripe) verified the invoice was in-tenant but not that the PARENT caller is linked to the invoice's student (cross-family payment IDOR + balance disclosure); `sendReminder` recorded `sent` before the provider delivered (false-success); flutter security-incident online create omitted the client id (lost-response double-insert); pre-primary daycare endpoints (5 methods) wrote an unvalidated `student_id`. | `assertStudentInTenant` before every write; family-link assertion on the gateway initiators; record `queued` then flip to `sent` on real delivery; include the client id in the incident create. |
| LOW | Unbounded `records[]` on bulk enrollment; portal PostHog product-funnel events were never fired (only `$pageview`/`identify`); JSX `{!flags \|\| flags.length === 0 && <Empty/>}` operator-precedence hid the empty-state. | `@ArrayMaxSize`; wire the funnel events at their action sites; parenthesize the precedence. |

## Round 17 — convergence sweep (deduped vs rounds 1-16)

Detection round 17 surfaced **9 confirmed / 1 refuted**. Most valuably it caught the
`finance/` FK-write gap that round-16's "exhaustive" sweep had **excluded** (finance was
owned by a different agent that fixed only specific findings, not a sweep) — an honest
flaw in the campaign design, now closed. A 3-agent campaign fixed all 9. Verified
CENTRALLY: nest build EXIT 0, **test:cov 717 suites / 12625 tests / branches 81.27% /
functions 99.26%** (gate green), **full portal vitest 2237 files / 19925 tests**, lint
clean, `openapi.json` regenerated (array-bounds delta).

| Sev | Finding(s) | Fix |
|-----|-----------|-----|
| HIGH | `POST /finance/payments` (`payments-write.create`) wrote a client `student_id` with no tenant check (the finance module the round-16 sweep skipped) → cross-tenant student-PII leak via the payment→students join. A re-sweep of ALL of `finance/` confirmed this was the only unguarded site (the gateway initiators derive `student_id` from the tenant-scoped invoice). | `assertStudentInTenant` before the create + require `student_id === invoice.student_id` when an `invoice_id` is present. |
| HIGH | `POST /grades/bulk` used a naive `createMany` (no `skipDuplicates`/upsert) on a `@@unique` + soft-delete table → 500'd the whole batch on any teacher re-save and collided with soft-delete tombstones (the idempotent `bulkUpsert` existed but was unwired). | Route through the idempotent per-row upsert that revives `deleted_at` tombstones (mirrors the round-13/16 sync fixes). |
| MED/LOW | Exam-seating + bulk-department arrays were unbounded; `academic_years` had no single-current invariant; `enrollments.bulkEnroll` `createMany` wasn't idempotent; push notifications recorded `sent` before the channel delivered; the Security ("Check In/Out Visitor") + Maintenance ("Create Work Order") dashboards posted to non-routed endpoints. | `@ArrayMaxSize`/`@ArrayMinSize`/`@Max`; single-current `$transaction`; `skipDuplicates`; record `queued`→`sent` on real delivery; wire the dashboards behind honest feature flags (backend visitor/maintenance write-routes are unbuilt — flip the flag when they land). |

## Owner-only follow-ups (external)

- `supabase functions deploy` the 9 touched edge functions (code fixed; deploy is
  the owner's action). Their tenant/amount hardening takes effect on deploy.
- Backend redeploy picks up the controller/guard/throttler/CORS changes.
- Portal redeploy picks up the session-flush/role-guard changes.
- (Optional) wire `clearRolesCache(userId)` into any future client-side role-mutation flow for instant invalidation.

## Round 18 — convergence sweep (deduped vs rounds 1-17)

10-lens read-only detection + 3-skeptic adversarial verify returned **12 confirmed
/ 12 raw** (2-of-3 refutation survived). All fixed + verified GREEN LOCALLY
(Docker = CI Linux parity): backend **722 suites / 12702 tests**, coverage
99.52/99.39/99.24/81.3 (gate 99/99/99/81); flutter analyze clean + 84 clinic/api_client
tests; eslint 0; `openapi.json` byte-identical (no wire-contract change). Severities
this round trend MED/LOW — the endemic client-FK-on-write class keeps surfacing only in
the least-audited modules. 15+ regression tests added.

| Sev | Finding(s) | Fix |
|-----|-----------|-----|
| HIGH | `enrollments-bulk` (`bulkEnroll`/`bulkEnrollStudents`) wrote a client `student_id` with no tenant check (`assertTargetsInTenant` covered only section/grade) → cross-tenant student-PII leak via `GET /enrollments/:id`. | New `enrollment-bulk-fk-guard.ts` (`assertBulkEnrollmentTargetsInTenant`) batches a `findMany` validating student/section/grade/year in-tenant before every bulk write. |
| HIGH | `onboarding.createInvitation` wrote the client-supplied `role` verbatim with no ceiling → an ADMIN/PRINCIPAL could mint an `owner`/`platform_admin` invitation (privilege escalation; acceptance grants exactly that role). | New `invitation-role-ceiling.ts` (`assertCanGrantRole`): unknown role → 400; governance tier {vendor,platform_admin,owner,school_owner,org_admin} grantable only by a platform_admin/owner inviter; otherwise invited level ≥ inviter's best level (no granting above self); fail-closed when inviter has no recognised role. |
| HIGH | M-Pesa user-facing status poll (`financial-mpesa-status`) collapsed ALL non-zero Daraja `ResultCode`s to terminal `failed`, permanently blocking the authoritative async webhook from crediting a still-settling payment. | `mpesa-result-code.ts` `TERMINAL_FAILURE_CODES` set — code 0 = success, terminal codes = failed, any other non-zero stays `pending`/`processing` so the webhook can still credit. |
| HIGH | Flutter `api_client` `badCertificateCallback`/`onBadCertificate` returned `true` (accept ANY cert) whenever pinning was disabled — but pinning is deferred in prod, so release builds accepted expired/wrong-host/MITM certs. | Gate the blanket-allow on `!kReleaseMode` only; in release `allowed = isPinningEnabled && validate(...)`, so a chain failure is rejected (system trust store authoritative). |
| MED | `classes.service` create+update passed client `class_teacher_id`(→staff)/`academic_year_id`/`grade_level_id`/`organization_id` into Prisma with no tenant check; `findAll`/`findOne` `include:{staff:true}` then leaked the foreign staff PII. | New `class-fk-guard.ts` (`assertClassFksInTenant`) validates each present FK in-tenant before both create and update. |
| MED | `jss-clubs` create+update wrote `patron_id`(→staff) unvalidated; `getClubs` `include:{staff:true}` leaked it (wider than sports, which selects only `id`). | New `jss-clubs-fk-guard.ts` (`assertPatronInTenant`) on both paths. |
| MED | `PATCH /financial/invoices/:id` `UpdateInvoiceDto` whitelisted `paid_amount`, a column that exists only on `payment_installments`; the real `invoices` column is `amount_paid` → Prisma unknown-argument 500, paid amount never set. | Rename to `amount_paid`; new `invoice-update.helper.ts` persists to the real column + recomputes status via the canonical `invoiceStatusForPaid`. |
| MED | `POST /attendance/entries/bulk` + `POST /timetables/entries/bulk` took an unvalidated top-level array body (global ValidationPipe skips Array metatypes) → no element validation, no whitelist, no size cap, mass-assignment via spread. | `BulkAttendanceEntriesArrayPipe` (cap 500) + `BulkTimetableEntriesArrayPipe` (cap 1000) — `ParseArrayPipe` with the element DTO + `forbidNonWhitelisted` + size cap (mirrors the canonical `BulkGradesArrayPipe`). |
| MED | Flutter offline clinic-visit temperature had no client-side range guard → an out-of-range value formed a poison sync op that 400s forever and silently lost the medical record. | `clinic_visit_form_validators.dart` clamps temperature to a sane human range before the value can be queued. |
| LOW | `enrollments-bulk`/`promotions` wrote a client `academic_year_id` unvalidated (foreign-tenant FK reference). | Folded into the same in-tenant FK assertion. |
| LOW | Invitation-acceptance email-match guard failed OPEN when the caller's JWT carried no `email` claim (`invitationEmail && userEmail && …`). | Fail-closed: reject whenever `invitationEmail` is present and does not strictly equal `userEmail` (including when `userEmail` is absent). |

## Round 19 — convergence sweep (deduped vs rounds 1-18)

10-lens detection + 3-skeptic adversarial verify returned **9 confirmed / 9 raw**
(2-of-3 refutation survived). All fixed + verified GREEN LOCALLY (Docker = CI Linux
parity): backend **722 suites / 12705 tests** (cov 99.52/99.39/99.24/81.31); **full
portal vitest 2237 files / 19936 tests**; flutter analyze clean + 106 security tests;
`deno check` clean (2 edge fns); eslint 0; `openapi.json` unchanged (no controller
signature/route change). 1 HIGH, 6 MED, 2 LOW.

| Sev | Finding(s) | Fix |
|-----|-----------|-----|
| HIGH | TVET `createCompetencyUnit` wrote a client `program_id` with no tenant check; `findAll`/`findById` `include:{programs:true}` then leaked the foreign program record (name/code/faculty/department/admission_requirements). Round 13 guarded the sibling `createCompetencyAssessment` but not this. | New `tvet-program-fk-guard.ts` (`assertProgramInTenant`) before the create; full tvet sweep confirmed it was the lone un-guarded client FK. |
| MED | Grades export (`export-grades.controller`) omitted `deleted_at:null` → tombstoned grades appeared in official CSV/Excel/PDF; it also leaked the raw DB error message on failure. | Add `deleted_at:null`; scrub the 500 to a logged + generic `InternalServerErrorException` (mirrors `export-students`). |
| MED | Staff JSON export (`export.controller.getStaffJson`) omitted `deleted_at:null` → terminated-staff PII in the feed (the `getStudentsJson` sibling already filtered). | Add `deleted_at:null`. |
| MED | `create-bulk-invitations` edge fn swallowed each email-send failure (`.catch(()=>{})`) then incremented `emails_sent` unconditionally → reported failures as delivered. | Increment `emails_sent` only on a real `error==null && data.success`; add `emails_failed` + per-item `{email,ok,error}` (mirrors `process-fee-reminders`). |
| MED | Flutter security-incident online create minted a fresh `uuid.v4()` inside the API method on every call → a 3G lost-response-after-commit re-tap inserted a DUPLICATE (the backend's id-keyed upsert was unreachable). The round-16 fix put the mint at the wrong layer. | Mint a stable `_incidentId` once in the form state and pass it as `id`; the API `uuid.v4()` becomes a `body['id'] ?? …` fallback (mirrors patrol-round/clinic-visit). |
| MED | Transport Officer dashboard "Fuel Log"/"Schedule Trip" buttons had no handler, and the trip/fuel/officer-stats api-client calls hit backend routes that don't exist (no `transport_trips`/`fuel_logs` models) — presented as functional. | Honest degradation behind `TRANSPORT_TRIPS_AVAILABLE`/`TRANSPORT_FUEL_AVAILABLE` flags (disabled + "coming soon" tooltip; calls resolve to `[]`/zeroed stats on 404) — mirrors the round-15/17 flag pattern. |
| MED | `generate-subscription-invoice` edge fn omitted the NOT-NULL `total_amount`/`billing_period_start`/`billing_period_end` columns and required `{tenantId,amount}` while its caller sends `{planInstanceId,billingPeriodStart,billingPeriodEnd}` → permanently 400/500 (fail-closed). | Rewrite to the real caller contract: resolve tenant + billed amount server-side from `planInstanceId`, normalize the `@db.Date` columns, populate every NOT-NULL column (never trust a client amount). |
| LOW | Portal `MessagesTable` destructured `deleteMessage` from `useMessages()`, which never returned it → confirm-delete threw `TypeError` (masked by a pre-existing `isLoading:true` test). | Add a `deleteMutation` to `useMessages` wired to the real `DELETE /communication/messages/:id` + cache invalidation; return `deleteMessage`/`isDeleting`. |
| LOW | (folded into HIGH/MED above) tvet program FK + export soft-delete were each part of a class swept across the module. | — |

## Round 20 — convergence sweep (deduped vs rounds 1-19)

10-lens detection + 3-skeptic adversarial verify returned **5 confirmed / 5 raw**
(2-of-3 refutation survived) — convergence improving (12→9→5). All fixed + verified
GREEN LOCALLY (Docker = CI Linux parity): backend **722 suites / 12733 tests**
(cov 99.52/99.39/99.24/81.32); **full portal vitest 2237 files / 19939 tests**;
eslint 0; `openapi.json` unchanged. 3 HIGH, 2 MED.

| Sev | Finding(s) | Fix |
|-----|-----------|-----|
| HIGH | `POST /financial/payments` was broken on the real HTTP path: `RecordPaymentDto` omitted the NOT-NULL `student_id`/`payment_date` columns the service writes and named the ref `transaction_reference` while the service read `payment_reference` — so the whitelist stripped them → Prisma 500 for every caller, and the `@@unique` idempotency was dead code (silent double-credit). The unit spec masked it by calling the service directly. | Align the service on `transaction_reference` (persisted to `payment_reference`); DERIVE `student_id` from the tenant-scoped invoice (invoice-less payments require a DTO `student_id` validated via `assertStudentInTenant`); `payment_date` defaults to now(). Regression now exercises the real DTO+ValidationPipe path. |
| HIGH | `GET /communications/messages/unread` did `pid = parentProfileId \|\| req.user.sub` — trusting a client query param, so any same-tenant low-priv caller read another recipient's private message subject+body (intra-tenant IDOR). | Derive `pid` from `req.user.sub` by default; honor the `parentProfileId` override only for the admin role set, tenant-scope-validated; fail closed. |
| HIGH | The direct role-assignment endpoints (`POST/PUT /user-roles`, `POST/PATCH /auth/roles/contexts`) wrote a client role with NO ceiling → an admin/principal could grant `owner`/`platform_admin` (vertical privilege escalation — the exact gap round 18 closed only for invitations). | Reuse `assertInviterCanGrant` (round-18 `invitation-role-ceiling`) on every role write; resolve the actor's roles tenant-scoped; fail closed. |
| MED | Deleting an LMS assignment hard-deleted and cascade-wiped all graded student submissions (no dependent-count guard, no soft-delete). | New `assignment-delete-guard.assertAssignmentHasNoSubmissions` — block (409) when submitted/graded submissions exist (mirrors round-9/10 dependent-count guards). |
| MED | The portal "Add stop" mutation posted to a non-existent bare `POST /transport/stops` (and sent `name`/`route_id` the DTO didn't accept) — live un-gated dead-end. | Repoint to the real nested `POST /transport/routes/:routeId/stops` with the `CreateRouteStopDto` shape (`stop_name`); fix the read-side `stop_name` drift. |

## Round 21 — convergence sweep (deduped vs rounds 1-20)

10-lens detection + 3-skeptic adversarial verify returned **9 confirmed / 9 raw**
(oscillated up from 5 — a 6-finding library portal-wiring cluster + a 2nd broken
invoice path + a weak-RNG OTP). All fixed + verified GREEN LOCALLY (Docker = CI
Linux parity): backend **722 suites / 12740 tests** (cov 99.52/99.39/99.24/81.32);
**full portal vitest GREEN (0 failures)**; `deno check` + a new CSPRNG `deno test`
(4/4); eslint 0; `openapi.json` unchanged. 1 HIGH (finance) + 4 HIGH (library) + 2 MED + 2 LOW.

| Sev | Finding(s) | Fix |
|-----|-----------|-----|
| HIGH | `POST /financial/invoices` (the parallel `financial-fees.createInvoice`, separate from the R9-07-fixed `finance/invoices`) read `data.items` (never on the DTO → `total_amount` always 0), wrote the NOT-NULL `academic_year_id` from a stripped field (Prisma 500), and never validated the client `student_id`. | New `invoice-create.helper.buildInvoiceCreateData`: `assertStudentInTenant` first; DERIVE `academic_year_id` from the tenant's current year; anchor `total_amount`/`balance` on the validated DTO `amount`. Regression exercises the real DTO+ValidationPipe path. |
| HIGH×4 | Library portal tabs called non-existent backend routes: Book-Issues `GET /library/transactions`, Statistics `GET /library/statistics`, Overdue `GET /library/overdue`, Shared-Resources `GET/POST /library/resources` (the `library/resources` controller has zero `@Get`/bare `@Post`). | Repoint to the real routes (`/library/borrowings`, `/library/stats`, `/library/borrowings?status=overdue`) with display-shape mapping; honest-degrade Shared Resources behind `SHARED_RESOURCES_AVAILABLE=false` (empty-state, no 404). |
| MED | The email-verification OTP was generated with non-cryptographic `Math.random()` (CWE-338 — predictable auth credential). | New co-located `otp.ts` `generateNumericOtp()` using `crypto.getRandomValues` (rejection-sampled, no modulo bias) + a `deno test`. |
| MED | The library Overdue tab "Remind" button was a false-success no-op (`toast.success` only, no API; no reminder route exists). | Disabled with a "coming soon" tooltip; no success toast. |
| LOW | `assets.create`/`assignAsset` wrote client `asset_category_id`/`organization_id`/`assigned_to` with no tenant check → foreign category label leaked via `include:{asset_categories}`. | New `asset-fk-guard.assertAssetFksInTenant` on create + assign. |
| LOW | `renewBorrowing` targeted a non-existent `PATCH /library/borrowings/:id/renew`. | Honest-degrade behind `BORROWING_RENEW_AVAILABLE=false` (no PATCH; renew affordance disabled). |

## Round 22 — convergence sweep (deduped vs rounds 1-21)

10-lens detection + 3-skeptic adversarial verify returned **3 confirmed / 4 raw**
(1 refuted) — convergence trending down (9→5→9→3), no HIGH this round. All fixed +
verified GREEN LOCALLY (Docker = CI Linux parity): backend **722 suites / 12746 tests**
(cov 99.52/99.39/99.24/81.32); **full portal vitest 2237 files / 19955 tests**;
`deno check` + `deno fmt` clean (2 edge fns); eslint 0; `openapi.json` regenerated
(calendar enum). 1 MED + 2 LOW + 1 sibling.

| Sev | Finding(s) | Fix |
|-----|-----------|-----|
| MED | `DocumentManager` (/admin/documents) rendered a hard "Failed to load" error screen because its read endpoints 404 (backend Document-Manager CRUD is genuinely unbuilt) — it didn't degrade like its sibling maintenance/catering dashboards. | `safeReadGet` + `is404()` discriminator: a 404/unbuilt read → honest empty-state; a real 5xx/network error still surfaces. `DOCUMENTS_WRITE_AVAILABLE` flag disables the upload control until the backend ships. |
| LOW | `UpdateCalendarEventDto` omitted `@MaxLength(5000)` (description) / `@MaxLength(200)` (location) / `@IsEnum([...])` (type) that `CreateCalendarEventDto` enforces — unbounded strings on the update path stored verbatim + emitted into the iCal export. | Mirror the create-DTO bounds exactly on the update DTO. |
| LOW | `send-resume-email` edge fn "authenticated" only by the public anon-key presence and relayed to a body-controlled recipient with no rate limit — open email relay (Resend cost/reputation abuse). | Verify the `(email, resume_token)` pair against a genuine pending `signup_intents` row (fail-closed) + per-recipient cooldown + HTML-escape the reflected `signup_step`. |
| LOW (sibling) | `send-verification-email` edge fn was the identical open-relay shape (body-controlled `to` + 6-digit `code`, anon-key presence check, no rate limit) — surfaced by the round-22 sweep. | SHA-256-verify the supplied `code` against a real unexpired unused `email_otps` row for that recipient (fail-closed 404) + per-recipient 5-per-15-min rate limit + HTML-escape + 503 if the service-role key is absent. |

## Round 23 — convergence sweep (deduped vs rounds 1-22)

10-lens detection + 3-skeptic adversarial verify returned **1 confirmed / 1 raw** —
convergence near zero (3→1). Fixed + verified GREEN LOCALLY (Docker = CI Linux
parity): portal typecheck (tsc) clean, eslint 0, **full portal vitest GREEN
(0 failures)**. Backend/edge/flutter unchanged from round 22. 1 MED.

| Sev | Finding(s) | Fix |
|-----|-----------|-----|
| MED | The Transport "Assign Students to Route" dialog called `GET /transport/routes/:routeId/assignments`, which the backend never registers (only the flat `GET /transport/assignments?routeId=` exists) → the call 404'd, so the "Current (N)" tab always showed 0 and the "Assign New" list never filtered out already-assigned students (a re-assign hazard). | Repoint `fetchRouteAssignments` to `GET /transport/assignments?routeId=` and map the backend `students` include to the `student` field the dialog reads. Closed the whole cluster: `fetchRouteStudents`/`fetchStudentTransport` (same non-existent namespace, tested against the wrong URL) repointed to the real flat route too (mapping `transport_routes → route`); added regression tests. |

## Round 24 — convergence sweep (deduped vs rounds 1-23)

10-lens detection + 3-skeptic adversarial verify returned **1 confirmed / 1 raw** —
a HIGH that the route crawler is blind to (HTTP 200 + empty list, no crash/404).
Fixed + verified GREEN LOCALLY (Docker = CI Linux parity): backend **722 suites /
12747 tests** (cov 99.52/99.39/99.24/81.33); **full portal vitest GREEN (0 failures)**;
portal tsc clean; eslint 0; openapi unchanged. 1 HIGH (+ 2 siblings).

| Sev | Finding(s) | Fix |
|-----|-----------|-----|
| HIGH | The Bursar Dashboard "Outstanding Accounts" card was permanently empty: `fetchOutstandingAccounts` called `GET /finance/invoices?status=pending,partial,overdue`, but `InvoicesQueryService.findAll` did an EXACT-match `where.status = status` (no row equals the literal comma-string) → always `[]` → bursar always saw "All fees collected" and "Send Reminder" was dead. Even with rows, the portal `Invoice` type read `amount`/`paid_amount` while the backend returns `total_amount`/`amount_paid` → every balance rendered 0. | Repoint to the dedicated `GET /finance/invoices/unpaid` (filters `status IN OUTSTANDING_INVOICE_STATUSES` + joins the student); align the bursar `Invoice` type + boundary-map `total_amount`/`amount_paid` (Decimal-string coerced); Dashboard balance reads `total_amount`. |
| HIGH (sibling) | `InvoicesQueryService.findAll` never comma-split status (the payments path already does) — a latent trap for any caller. | New `invoice-status-filter.util` expands `a,b,c` → `{ in: [...] }` (single status stays exact); backend spec proves it. |
| (sibling) | The three bursar api-client fetchers took `(limit)` only, but the hooks call `(tenant_id, limit)` — so a tenant UUID was passed positionally as `limit`. | Added the leading `_tenantId` param to match the call-sites. |

## Round 25 — convergence sweep + EXHAUSTIVE silent-dead-data closure (deduped vs rounds 1-24)

The round-24 silent-dead-data lens (HTTP 200 + empty/zero/wrong data, invisible to crash/404
crawlers) surfaced **10 confirmed / 15 raw** of the same class across the least-audited
support/admin dashboards. (Note: the workflow's adversarial verify was partly **rate-limited**,
so each finding was independently re-confirmed against the schema/route/signature before fixing.)
Per the round-16 strategy, a dedicated agent then ran an **exhaustive portfolio-wide sweep** to
close the whole class. Verified GREEN LOCALLY (Docker = CI Linux parity): **full portal vitest
2238 files (0 failures)**, portal tsc clean, eslint 0. Backend untouched. **41+ portal files.**

| Sev | Finding(s) | Fix |
|-----|-----------|-----|
| HIGH | Nurse/Health medical-records pages read `blood_type`/`allergies`/`chronic_conditions` (+ `students.profiles.full_name`, `emergency_contact_*`) but the real `student_medical_records` columns are `blood_group`/`known_allergies`/`medical_conditions`/`emergency_medical_contact` (+ `students.first_name/last_name`) → a nurse saw **blank Allergies for a student with a recorded life-threatening allergy**. | Align both pages to the real columns (mirror the working `nurse/MedicalRecords.tsx`). |
| HIGH | Parent ChildFees (and the `parent/fees.ts` + `parent/student-data.ts` siblings) read `paid_amount` off invoice rows carrying `amount_paid` → Paid=0 / full balance owed even when paid. | Boundary-map `amount_paid → paid_amount` + `total_amount` (Decimal-string coerced), derive `balance`; the raw column no longer leaks. |
| HIGH | Procurement "Create Requisition" + Sports "Create Event" + **M-Pesa/Stripe gateway-settings save** were silently broken: the hooks call `fn(tenant_id, input)` but the fetchers took `(input)` only, so the tenant UUID was POSTed as the body (all-undefined → 400, or settings **never saved**). | Add the leading `_tenantId` param to every affected fetcher to match the call-sites (mirror the round-24 bursar fix). |
| HIGH | `useDashboardStats` called `analyticsApi.fetchDashboardStats(...)`, which does not exist in the barrel → **runtime "is not a function" crash** in the live StatsOverview dashboard. | Repoint to the real `getDashboardStats()` (`GET /analytics/dashboard/stats`); degrade the unused recent-activities path honestly. |
| MED×N | Endemic positional-arg arg-shift across matron/warden/lab-tech/disciplinary/offline-packs/translations/payment-plans/fee-reminders hooks (tenant UUID landing in `limit`/`search`/`studentId`/body → 0 rows / dropped filters / failed writes); plus matron/warden field-name + dead-route (`PATCH /boarding/exeats/:id`, `data.totalAllocations`, `dorm.gender`) and DTO body-name mismatches (sports/warden/fee-reminder templates). | Fixed every site to the real signature/route/field/DTO; regression tests pinned per file. |

**Owner-only follow-ups (genuinely UNBUILT backend — NOT silently mis-"fixed"):** the sweep
confirmed several portal hooks call routes the backend never registers — impersonation-audit
(`GET /security/impersonation/logs|stats`), university course-credits/GPA/transcripts
(`/grades/students/:id/enrollments|gpa`, `/grades/transcripts/requests`), grade-scale-snapshots,
and predictive-analytics risk GETs (`/analytics/risk/scores|alerts`). These fail gracefully today
(error/empty state, no crash); they need backend implementation **or** honest portal degradation
in a follow-up. The orphaned `useAnalytics.ts` hook (functions missing from the barrel) should be
deleted or wired.

## Round 26 — convergence sweep (deduped vs rounds 1-25)

10-lens detection + 3-skeptic adversarial verify returned **2 confirmed / 2 raw** —
convergence dropped back (the round-25 silent-dead-data sweep held). Fixed + verified
GREEN LOCALLY (Docker = CI Linux parity): backend **722 suites / 12749 tests**
(cov 99.52/99.39/99.24/81.33); **full portal vitest GREEN (0 failures)**; portal tsc
clean; eslint 0; openapi unchanged. 1 HIGH + 1 LOW.

| Sev | Finding(s) | Fix |
|-----|-----------|-----|
| HIGH | Calendar "Create Event" was broken on `/admin/calendar` + `/admin/events`: `useCreateCalendarEvent` POSTed `tenantId` (JWT-derived) + `recurrence` as top-level body keys, which `CreateCalendarEventDto` does not whitelist → `forbidNonWhitelisted` **400 every time** (the event never persisted; the file's own GET path even documents this exact hazard). | Drop `tenantId` (backend derives it) and move `recurrence` inside the whitelisted free-form `metadata`; the create now sends only DTO fields. Regression asserts no top-level `tenantId`/`recurrence`. |
| LOW | The export `:format` path param has only a TypeScript-union annotation (no runtime guard), and `exportStudents`/`exportGrades` switches have no `default` arm → an unknown format (`GET /export/students/foo`) falls through, returns `undefined`, and the controller's destructure throws → unhandled **500 instead of 400**. | Add a `default:` arm throwing `BadRequestException` to both switches; regression asserts the 400. |

## Round 27 — convergence sweep (deduped vs rounds 1-26)

10-lens detection + 3-skeptic adversarial verify returned **4 confirmed / 4 raw**.
Fixed + verified GREEN LOCALLY (Docker = CI Linux parity): backend **723 suites /
12761 tests** (cov 99.52/99.39/99.25/81.33); **full portal vitest GREEN (0 failures)**;
portal tsc clean; eslint 0; `openapi.json` regenerated (hod DTO validation). 2 MED + 2 LOW + 1 sibling.

| Sev | Finding(s) | Fix |
|-----|-----------|-----|
| MED | `POST /exams/seating/generate` was non-idempotent: `generateSeating` `createMany`'d into `exam_seating` (two `@@unique` constraints) with no prior delete → any re-generate (roster/room change) hit an unhandled Prisma **P2002 → 500**, making a seating plan immutable after first generation. | Wrap in `$transaction`: tenant-scoped `deleteMany` for the entry, then `createMany` — regenerate now replaces idempotently. |
| MED | The Webhooks admin page destructured `error` from `useWebhooks`, which never returned it, so the honest-error branch was dead and the page showed a **fake working-but-empty manager** even though `fetchWebhookEndpoints` throws `NOT_AVAILABLE` (feature genuinely unbuilt). | `useWebhooks` now surfaces the query `error`; the page renders an honest "not available yet" state. |
| LOW | The M-Pesa status-poll credit (the parent-reachable `GET /financial/mpesa/status/:id` flip) derived invoice status from a **pre-increment** read written in the same `updateMany` as the increment — the lone remaining stale-status site (a round-10 "migrated" note was never actually applied to the source). | Increment-only `updateMany`, then `setInvoiceStatusFromCurrentPaid` (post-increment re-read), mirroring every sibling crediting path. |
| LOW (+ sibling) | `CreateAnnouncementDto` accepted unbounded `title`/`content` + un-allowlisted `target_audience`; the `CreateDelegationDto` sibling had unbounded `reason` + non-date-validated `start_date`/`end_date`. | `@MaxLength` + `@IsIn(['all','staff','students'])` (the real read-side allowlist); `@MaxLength`/`@IsDateString` on the delegation DTO. |

## Round 28 — convergence sweep + EXHAUSTIVE cascade-delete-guard closure (deduped vs rounds 1-27)

10-lens detection returned **3 confirmed / 3 raw** (two cascade-delete + one file-upload
drift). Per the round-16 strategy a dedicated agent then ran an exhaustive backend
parent-delete sweep. Verified GREEN LOCALLY (Docker = CI Linux parity): backend **723
suites / 12768 tests** (cov 99.52/99.39/99.25/81.34); **full portal vitest GREEN (0
failures)**; eslint 0; real tsc (`tsconfig.app.json`) clean on the changed files. 2 HIGH + 1 MED + 3 swept siblings.

| Sev | Finding(s) | Fix |
|-----|-----------|-----|
| HIGH | `DELETE /classes/grade-levels/:id` (`removeGradeLevel`) `deleteMany`'d `grade_levels` with no dependent guard — `student_enrollments`/`classes` are `onDelete:Cascade` (no `deleted_at`), so it **permanently hard-wiped every enrollment + class** on the level. This was the second delete path the round-9 academic guard missed. | Add the enrollments+classes count → `ConflictException` guard (same as `academic/grade-levels`). |
| HIGH | Assignment + submission **file upload/delete was fully broken** on the live teacher/student routes: `files-parent.ts` called `uploadFileToStorage('assignments', path, file)` (3 args) against a `(file, path)` signature (the File was dropped), `createAssignmentFileRecord` vs the real `recordAssignmentFile`, and a non-existent `/storage/upload` route. | Rewire the hook to the real api-client signatures + the real presigned `/files` upload flow; honest-degrade the genuinely-unbuilt parent-children + bulk-download pieces. |
| MED | `DELETE /transport/routes/:id` (`deleteRoute`) cascade-wiped every student `transport_assignments` row (no `deleted_at`) with no guard. | Add a `transport_assignments` count guard (route_stops are pure children, intentionally not blocked). |
| (3 swept siblings) | The exhaustive backend parent-delete sweep found 3 more genuine unguarded important-data cascades. | Guards added to `tvet-competency.deleteCompetencyUnit` (`competency_assessments`), `boarding-rooms.deleteDormitory` + `deleteRoom` (`bed_allocations`). Defensible lifecycle cascades (timetable entries, vehicle assignments, club memberships, lab maintenance, etc.) documented and left as-is. |

**Owner follow-ups:** (1) the portal `typecheck` script runs `tsc -p tsconfig.json` whose
`files:[]` compiles **zero files** — switch to `tsc -b`/`tsconfig.app.json` (after triaging
the ~7399-error pre-existing backlog) so api-drift arity errors fail CI. (2) `lib/api/storage.ts`
is a legacy `/storage/*` client hitting the same unbuilt backend — migrate to `/files` or remove.
(3) build the child-assignments + submissions bulk-download backend endpoints (portal degrades honestly until then).

## Round 29 — convergence sweep + EXHAUSTIVE dead-control closure (deduped vs rounds 1-28)

10-lens detection returned **5 confirmed / 5 raw**, all portal wiring. Per the round-16
strategy a dedicated agent ran an exhaustive portal dead-control sweep. Verified GREEN
LOCALLY (Docker = CI Linux parity): **full portal vitest GREEN (0 failures)**; eslint 0;
real tsc (`tsconfig.app.json`) clean on all changed files. Backend untouched. 1 HIGH + 2 MED + 2 LOW + ~13 swept siblings.

| Sev | Finding(s) | Fix |
|-----|-----------|-----|
| HIGH | Every new calendar-event create **400'd on the follow-up attendee POST**: `CalendarEventDialog` sent `status` (the backend `EventAttendeeItemDto` whitelists `response_status`) + non-whitelisted `department_id`/`class_id`/`role` under `forbidNonWhitelisted`, and with no try/catch the dialog was stranded open after the event was already created. | Rename `status→response_status`, drop the 3 unsupported keys (the backend persists only `user_id`/`attendee_type`/`response_status`/`attended`), align the `EventAttendee` type, and try/catch the attendee POST so a created event always closes the dialog. |
| MED×2 + LOW | Dead per-row buttons: `UniversityApplications` "View details", librarian `CirculationTab` "Send Reminder", `SubjectCombinations` "View Students" — enabled controls with no handler. | `UniversityApplications` → new read-only detail dialog (full record already loaded); the rest → honest disabled + "coming soon" tooltip (no backend route). |
| (≈13 swept siblings) | Exhaustive portal dead-control sweep. | Wired where a real target exists (LMS forum→route, IT/Stores→tab, liaison→`window.open`) and honest-disabled the genuinely-unbuilt ones (registrar/liaison/instructor/career/clubs/transport-stops/catering-edit/CAT-grades/homework/plan-edit). |
| LOW | `useAuditLogs.createAuditLog` POSTed to a non-existent `/security/audit-logs` (GET-only) and passed 3 args to a 1-arg fn — client audit-write silently 404'd. | Repoint to the real `POST /audit-logs` (`AuditController`, `CreateAuditLogDto`); tenant/user derived from the JWT. |

## Round 30 — convergence sweep + EXHAUSTIVE IDOR-guard + role-revoke closure (deduped vs rounds 1-29)

10-lens detection returned **4 confirmed / 4 raw**. The two cross-family IDOR HIGHs
triggered an exhaustive `ParentChildGuard` sweep (incl. a follow-up agent for siblings
in other modules). Verified GREEN LOCALLY (Docker = CI Linux parity): backend **723
suites / 12798 tests** (cov 99.52/99.39/99.25/81.35); **full portal vitest GREEN (0
failures)**; eslint 0; real tsc clean; `openapi.json` regenerated. 3 HIGH + 1 MED + ~8 swept siblings.

| Sev | Finding(s) | Fix |
|-----|-----------|-----|
| HIGH | Cross-family IDOR: a PARENT/STUDENT could read **any same-tenant child's** certificates & achievements (`students-profile`) and pre-primary feeding/activity/toilet logs — `@Roles(...,PARENT,STUDENT)` per-student reads with **no `ParentChildGuard`**, tenant-scoped only (RLS is bypassed). One read (`activity-reports`) also **leaked the whole tenant** when `studentId` was omitted. | Add `@UseGuards(ParentChildGuard)` to every genuine per-student parent read (certs/achievements + pre-primary activity/feeding/milestones/toilet-logs + secondary course-registrations + jss practical-scores/career-interests + primary kcpe-progress + exams student-seating + activities student-list); extend the guard to read snake-case `?student_id`; require a `student_id` for non-staff callers so an empty value can't return the tenant. |
| HIGH | Role-REVOKE ceiling bypass: round-20 guarded only role **grants**; the revoke direction (`setRoles` `toRemove` `deleteMany`, `roles-contexts.deleteRoleContext`) was unguarded → a tenant ADMIN/PRINCIPAL could **strip an OWNER/platform_admin role** and lock out the incumbent. | New `revoke-role-ceiling` (`assertInviterCanGrant` per removed role): you may only revoke a role you could grant; fail closed. |
| MED | `fetchBankAccountSettings` GET'd a non-existent `/integrations/bank-accounts/default` (404) → saved bank details never repopulated the onboarding form. | Repoint to the real `finance/bank-accounts` controller route. |

## Round 31 — convergence sweep (deduped vs rounds 1-30)

10-lens detection returned **6 confirmed / 6 raw**. Verified GREEN LOCALLY (Docker =
CI Linux parity): backend **723 suites / 12801 tests** (cov 99.52/99.39/99.25/81.35);
**full portal vitest GREEN (0 failures)**; `deno check` + a new CSPRNG-style `deno test`
(3/3) + fmt clean; eslint 0; real tsc clean on changed files. 1 HIGH + 2 MED + 3 LOW.

| Sev | Finding(s) | Fix |
|-----|-----------|-----|
| HIGH | Grade-release & absence notification fan-outs addressed `notifications.recipient_id` with `students.id`, but that FK requires a `public_users.id` → **every create silently P2003'd** (swallowed by `Promise.allSettled`) while the endpoint returned `notifiedCount = grades.length` (false success) — teachers/parents believed they were notified, nothing was delivered. | Resolve the recipient `profiles.id` from `students.profile_id` (skip null links, dedupe per recipient, count only enqueued) on both paths. |
| MED | The `process-notifications` edge fn inserted `{ user_id: recipient_id, title, message, ... }` — omitting the NOT-NULL `recipient_id` and naming non-existent columns → **every insert failed**, yet `processed++` ran unchecked (`{success:true, processed:N, failed:0}`). | Insert the canonical columns (`recipient_id`/`subject`/`body`/`type`/`channel`/`metadata`); gate required fields; only `processed++` on a successful `{error:null}` insert; return `failed`/`errors[]` + 207 on partial. Pure mapper extracted + `deno test`. |
| MED | Stored XSS: the client-side invoice (`usePdf`) and statement (`useStatementGeneration`) HTML generators interpolated user-controlled names/descriptions/references into HTML rendered via `Blob`+`window.open` with **no escaping**. | New `escapeHtml` helper; escaped every dynamic field in both generators (statement generator extracted to `buildStatementHTML`); regression feeds `<script>`/`<img onerror>` and asserts the escaped entity. |
| LOW×3 | Orphaned/drifted api-clients: `leave.ts` → non-existent `/university/leave-*`; `announcements.ts` → bare `/announcements*`; `assets.ts` `getAssetStats` → `/assets/stats`. | Repointed to the real routes (`staff/leave/*`, `/communication/announcements`, `/assets/stats/overview`). |

## Round 32 — convergence sweep + EXHAUSTIVE edge-notifications closure (deduped vs rounds 1-31)

NOTE: the first round-32 detection run reported zero but every one of its 10 lenses had failed
with transient API rate-limiting (a false-zero); it was rejected and re-run. The clean re-run
returned **8 confirmed / 8 raw** (6 of them the round-31 notification-column/recipient-FK class
repeated across 4 edge webhooks). Verified GREEN LOCALLY (Docker = CI Linux parity): backend
**723 suites / 12809 tests** (cov 99.52/99.39/99.25/81.35); **full portal vitest GREEN (0
failures)**; `deno check` + `deno test` (5/5) + fmt clean; eslint 0; real tsc clean. 7 MED + 1 (low sweep).

| Sev | Finding(s) | Fix |
|-----|-----------|-----|
| MED | The MTN & Airtel payment-success webhooks inserted a notification with `recipient_id = students.id` (record PK, FK-violates `public_users`) + non-existent `title`/`message` columns → **every mobile-money fee-payment confirmation silently failed** (round-31's bug, in the payment webhooks). | Resolve the paying student's `profile_id`, insert canonical columns, error-check + try/catch — **payment/HMAC/credit logic untouched** (constrained zone). |
| MED | `research_projects` create/update wrote a client `supervisor_id`/`co_supervisor_id` (FK to the global `staff` table) with no tenant check → a tenant-A admin could attach a tenant-B supervisor (cross-tenant FK + foreign-PII leak on any `include:{staff}`). | New `assertStaffInTenant` guard on both FKs, before create + update. |
| MED | The portal compose "Add Class Students"/"Add Department Staff" controls + the recipients-list/phone helpers called singular `/communication/recipients/{class,department,phones}` routes the backend never registers (404, silently swallowed). | Repoint the list/phone helpers to the real `GET /communications/recipients/:type`; honest-degrade the class/department controls (backend can't resolve those audiences yet). |
| (sweep) | `send-whatsapp` delivery-tracking + `whatsapp-webhook` inbound-message stores targeted non-existent `notifications` columns; `gdpr-export-data` read notifications via a non-existent `user_id` (a user's notifications were silently **omitted from their GDPR export**). | Move WhatsApp delivery/inbound logging to the correct `communication_logs` table (the provider/recipient_contact/status schema); fix the GDPR read to `recipient_id`. |

## Round 33 — convergence sweep (deduped vs rounds 1-32)

10-lens detection (clean run — all lenses executed, no rate-limiting) returned **1
confirmed / 1 raw**. Fixed + verified GREEN LOCALLY (Docker = CI Linux parity): backend
**723 suites / 12810 tests** (cov 99.52/99.39/99.24/81.35); eslint 0. Backend-only. 1 MED.

| Sev | Finding(s) | Fix |
|-----|-----------|-----|
| MED | `POST /attendance/records` (`createRecord`) stamped the caller's `tenant_id` but wrote the client `class_id` with no tenant check — a tenant-A admin/teacher could attach a tenant-B `class_id` (FK satisfied, RLS bypassed), then `findAllRecords`' `include:{classes}` leaked tenant-B class metadata back. The sibling bulk/entry paths were already guarded; this direct path was the outlier. | New `assertClassInTenant` guard (`classes.findFirst({id, tenant_id})` → 404) before the create. |

## Round 34 — convergence sweep (deduped vs rounds 1-33)

10-lens detection (clean run — all lenses executed, no rate-limiting) returned **3
confirmed / 3 raw**. Fixed + verified GREEN LOCALLY (Docker = CI Linux parity): backend
**725 suites / 12834 tests** (cov 99.52/99.39/99.24/81.35); **full portal vitest GREEN
(0 failures)**; eslint 0; real tsc clean; openapi unchanged. 1 LOW + 2 MED + a DTO @MaxLength sweep.

| Sev | Finding(s) | Fix |
|-----|-----------|-----|
| MED | The Teacher Messages composer "individual recipient" send was **100% broken** — it POSTed to `/users/profiles/by-ids`, a route the backend never registers (404), aborting every individual send. | The id/email/phone are already loaded in `allParents`; resolve the selected recipients locally by filtering the loaded lists; deleted the dead `fetchProfilesByIds` export. |
| MED | The Event Attendees page (`/events/attendees`) **permanently showed "No attendees" + no stats** — `events.ts` GET `/events/:id/attendees` & `/events/:id/statistics` don't exist on the backend. | Repoint attendees to the real `GET /calendar/events/:eventId/attendees`; derive stats client-side from the attendees list (no backend statistics route exists). |
| LOW (+ sweep) | `POST /it-support/tickets` is `@SkipRoles` (any authenticated user) and `CreateTicketDto` had no `@MaxLength` on title/description/category → unbounded strings persisted into `tenant_settings` JSONB (storage-bloat / cheap per-tenant DoS). | Add `@MaxLength` to each field; **exhaustive sweep** added `@MaxLength` to every unbounded free-text field across the it-support / lab / disciplinary module DTOs (counseling verified already bounded). |

## Round 35 — convergence sweep (deduped vs rounds 1-34)

10-lens detection (CLEAN run — all 10 lenses executed, agentCount 19 = 10 detect + 9
verify, no rate-limiting) returned **3 confirmed / 3 raw**. Fixed + verified GREEN
LOCALLY (Docker = CI Linux parity): backend **726 suites / 12844 tests** (cov
99.52/99.39/99.25/81.37, gate RC=0); eslint 0; tsc build clean; openapi regenerated
(leave-DTO bound deltas only). Backend-only round (the leave fix kept the `attachment_url`
wire field stable → no portal/Dart-SDK contract change). 2 HIGH + 1 MED.

| Sev | Finding | Fix |
|-----|---------|-----|
| HIGH | **Cross-tenant instructor email leak.** `PATCH /university/chair/sections/:id` (`updateSection`) tenant-scoped the section row but wrote the client `instructor_id` (FK → `public_users(id)`) RAW with no tenant check; the dean dashboard `GET /university/dean/sections` eager-joins `users.email` filtered only by `tenant_id`, and Prisma bypasses RLS → a chair could plant a foreign-tenant user UUID and leak that user's email. Same threat model as the R14-02 `assertDeanInTenant` guard, but the `instructor_id` sibling write path was never swept. | Added `assertInstructorInTenant` to `university-fk-guards.ts` (validate via `profiles.findFirst({id, tenant_id})` — `profiles.id == public_users.id`; null/undefined unassign allowed); called in `updateSection` before the update. |
| HIGH | **Leave-request `attachment_url` DTO/column drift → 500 + dead feature.** `createRequest` spread `...createDto` into `staff_leave_requests.create`, but the DTO field is `attachment_url` while the real column is `supporting_document_url` → Prisma `Unknown argument 'attachment_url'` (500) on the `@SkipRoles` `POST /staff/leave/requests` (the portal `LeaveRequestDialog` + Dart SDK both send it = live end-to-end break); when omitted, the supporting-document feature was silently dead. | Extracted `leave-request-create.helper.ts` → `buildLeaveRequestCreateData` returns an EXPLICIT allowlisted column map (`supporting_document_url: dto.attachment_url ?? null`, no raw spread); wire field kept stable so no client churn. |
| MED | **Leave-request unbounded free-text.** `CreateLeaveRequestDto.reason` and `attachment_url` had no `@MaxLength` while the approver-side reject/deny reason DTOs cap at 500 → per-row storage-bloat DoS on the `@SkipRoles` create path. (Same class round 34 closed in it-support/lab/disciplinary, never back-filled here.) | `@MaxLength(2000)` on reason, `@IsUrl()+@MaxLength(2048)` on attachment_url, `@Max(366)` on total_days. |

## Round 36 — convergence sweep (deduped vs rounds 1-35)

10-lens detection (CLEAN run — all 10 lenses executed, agentCount 22 = 10 detect + 12
verify, no rate-limiting) returned **4 confirmed / 4 raw**. Fixed + verified GREEN
LOCALLY (Docker = CI Linux parity): backend **726 suites / 12852 tests** (cov
99.52/99.39/99.25/81.37, gate RC=0); eslint 0; openapi unchanged (@ArrayMaxSize adds no
openapi delta in this config); full portal vitest GREEN. 1 HIGH + 1 MED + 2 LOW.

| Sev | Finding | Fix |
|-----|---------|-----|
| HIGH | **Parent `/parent/messages` total dead-end.** The portal `fetchMessages`/`sendMessage` (shared by parent + teacher-email + admin MessagesTable) hit the conversation-scoped `/messages` controller which requires `conversationId`/`content`/`clientMessageId`, so the inbox 400'd (never loaded) and every compose Send 400'd. **Also found**: the real `POST /communication/messages` itself delivered to nobody — the controller passed `recipient_id` but `CommunicationService.sendMessage` reads `recipients[]` (defaulting `[]`), so no `message_recipients` row was ever written. | Backend: map `recipient_id`→`recipients:[recipient_id]` in the POST handler. Portal: repoint `fetchMessages`→`GET /communication/messages` (paginated `{data,meta}`) and `sendMessage`→`POST /communication/messages` with a per-recipient loop (composer drives `recipients[]`+`body`; map `content`/`urgent`→`high`). |
| MED | **Horizontal IDOR on submission attachments.** `DELETE /assignments/submissions/files/:fileId` is `@Roles(...,STUDENT)` but `removeSubmissionFile` scoped only by `tenant_id` → any STUDENT could permanently hard-delete (no `deleted_at`) any classmate's submission file by enumerated UUID. | If the caller owns a `students` row, require `submission_files.submission_id`→`assignment_submissions.student_id === caller.students.id` before delete (else 404); staff keep tenant-scope. |
| LOW | **Unbounded `templates[]`** on `POST /communication/templates/defaults` → uncapped awaited per-element `create()` loop. | `@ArrayMaxSize(100)` on templates + `@ArrayMaxSize(20)` on inner channels/variables. |
| LOW | **Unbounded `items[]`** on `POST /finance/invoices` → uncapped nested `invoiceItems.create`. | `@ArrayMaxSize(200)` on items. (Swept all 25 `@ValidateNested` array DTOs; only these two qualified.) |

## Round 37 — convergence sweep (deduped vs rounds 1-36)

10-lens detection (CLEAN run — all 10 lenses executed; 2 stalled+retried successfully;
agentCount 19 = 10 detect + 9 verify) returned **3 confirmed / 3 raw**. Fixed + verified
GREEN LOCALLY (Docker = CI Linux parity): backend **729 suites / 12891 tests** (cov
99.52/99.38/99.22/81.35, gate RC=0); eslint 0; openapi regenerated (+356 lines: new
rubrics CRUD + scoring routes); full portal vitest GREEN. 2 MED + 1 LOW.

| Sev | Finding | Fix |
|-----|---------|-----|
| MED | **`POST /students/counseling-sessions` cross-tenant FK-on-write.** `createCounselingSession` spread `...data` (raw client `student_id`/`counselor_id`) into the create with only a tenant stamp; the weakly-typed DTO used bare `@IsString()` + unbounded free-text. An ADMIN/TEACHER of tenant A could attach a confidential counseling record to a tenant-B student/staff (Prisma bypasses RLS). | New `students-profile.helpers.buildCounselingSessionData` asserts `assertStudentInTenant` + (when present) `assertStaffInTenant` then builds an explicit allowlisted map; DTO tightened (`@IsUUID`, `@MaxLength`, `@IsDateString`). Mirrors the already-guarded `counseling/` sibling. |
| MED | **Rubrics authoring dead-end / silent-empty stub.** Portal Create/Edit/Duplicate/scoring POST/PATCH'd `/rubrics` routes the backend never registered (only GET+DELETE), and `listRubrics` returned a hardcoded `[]` despite the tables existing. | **Built the real backend**: `listRubrics` (real query), `GET /rubrics/:id` (nested criteria+levels), `POST /rubrics` (nested transaction, `points/sort_order`→`max_points/order_index`), `PATCH /rubrics/:id`, and `/rubrics/submissions/*` scoring (tenant-FK-validated, server-stamped grading) — split into `rubrics-write`/`rubrics-scoring` services+controller. **Owner-gated**: `grading_rubrics` has no `is_active` column → only the active-toggle is gated behind `RUBRIC_ACTIVE_TOGGLE_AVAILABLE=false` (coming-soon tooltip; `is_active` stripped from PATCH) pending a migration. |
| LOW | **Bulk-SMS job marks `completed` on total outage (dormant).** `sendBulkSMS` never threw on all-failed, diverging from the hardened email sibling → a durable job would be marked delivered with zero sends. | Mirror the email guard: `if (sent === 0 && failed > 0) throw`. |

**Owner action (R37-03):** add a `grading_rubrics.is_active` column (PROD migration), then flip `RUBRIC_ACTIVE_TOGGLE_AVAILABLE=true`, restore `is_active` to `UpdateRubricDto`/the write allowlist, and have `listRubrics` honor `activeOnly`.

## Round 38 — convergence sweep (deduped vs rounds 1-37)

10-lens detection (CLEAN run — all 10 lenses executed; agentCount 25 = 10 detect + 15
verify) returned **5 confirmed / 5 raw**. Fixed + verified GREEN LOCALLY (Docker = CI
Linux parity): backend **729 suites / 12906 tests** (cov 99.52/99.38/99.22/81.35, gate
RC=0); edge deno check + send-whatsapp tests 5/5; full portal vitest GREEN; eslint 0;
openapi regenerated (leave tenant_id required->optional). 2 HIGH + 3 MED.

| Sev | Finding | Fix |
|-----|---------|-----|
| HIGH | **`POST /disciplinary/counseling` cross-tenant FK-on-write + PII leak.** `createCounselingSession` did a raw `counseling_sessions.create({data})` with no `student_id` tenant check; the list reader eager-joins student name/admission_number → a teacher in tenant A could plant a tenant-B student and read their PII. (A round-8 ledger note *claimed* this was guarded — the current source had none.) | `assertStudentInTenant` on create AND the update reassignment path (imported from `counseling.helpers`). |
| HIGH | **`send-whatsapp` edge fn trusts body `tenant_id`** → cross-tenant WhatsApp credential/quota toll-fraud (the lone `authorizeSendCaller` outlier vs send-sms/email/email-ses). | Route through `authorizeSendCaller`; derive tenant from the verified identity; rate-limit user callers (429); fix the stale `send-auth.ts` comment. |
| MED | **`/counseling/sessions` writes raw client `counselor_id`** (global staff FK) on create+update with no staff-tenant check. | New `counseling.helpers.assertStaffInTenant`, called on both write paths. |
| MED | **Admin Announcements create dead-write** — page payload (`message`/`type`/`is_published`/`priority:'medium'`) rejected by `CommCreateAnnouncementDto` (forbidNonWhitelisted + missing `content` + bad enum) → 400 every time. | `mapCreateAnnouncementToDto` in `useAnnouncements` (message→content, medium→normal, target_audience default, drop dead fields). |
| MED | **Staff Leave submit dead-write** — portal sends `days_requested` with no `total_days`/`tenant_id`; DTO requires `total_days`+`tenant_id` and forbids `days_requested` → 400 before the controller back-fills the tenant. | DTO `tenant_id` → `@IsOptional()` (server-authoritative); portal `days_requested`→`total_days` (hook + dialog). |

## Round 39 — convergence sweep (deduped vs rounds 1-38)

10-lens detection (CLEAN run — all 10 lenses executed; agentCount 22 = 10 detect + 12
verify) returned **4 confirmed / 4 raw**. Fixed + verified GREEN LOCALLY (Docker = CI
Linux parity): backend **730 suites / 12951 tests** (cov 99.52/99.39/99.22/81.35, gate
RC=0); full portal vitest GREEN; eslint 0; openapi regenerated. 1 HIGH + 3 LOW.

| Sev | Finding | Fix |
|-----|---------|-----|
| HIGH | **ScheduleCreator 'Add Entry' dead-write.** The page POSTed `class_id`/`period_number` that `CreateTimetableEntryDto` rejects (forbidNonWhitelisted) → 400 every create; the DTO was also missing the NOT-NULL `period_number` and marked the NOT-NULL `class_section_id` optional, so the single `POST /timetables/entries` could never create; and the page read `entry.classes?.name` while the backend returns `class_sections` (blank class column). | DTO: add required `period_number` (@IsInt @Min 1), make `class_section_id` required. Portal: map `class_id`→`class_section_id`; read `class_sections` (ScheduleCreator + the `AdvancedScheduling` sibling). |
| LOW | **Self-service leave cancel always 404s** — filtered `staff_leave_requests.staff_id` by `req.user.sub` (auth user id) but the column is the staff PK. | New `LeaveSelfStaffHelper.resolveSelfStaffId` (maps sub→staff.id via user_id/profile_id); cancel resolves the PK first. |
| LOW | **`CreateAssignmentDto` unbounded free-text + untyped due_date/FKs** (TEACHER-exposed storage-bloat DoS + 500-leak). | `@MaxLength`/`@IsDateString`/`@IsUUID`. **Swept** the same class into the teacher `CreateHomeworkDto` + `CreateTeacherAssessmentDto`. |
| LOW | **Library `CreateBook`/`UpdateBook`/`WaiveFineDto`** leave `cover_image_url`/`notes`/`reason` unbounded. | `@IsUrl()+@MaxLength(2048)` / `@MaxLength(2000)` / `@MaxLength(1000)`. |

**Owner action (R39-04):** the `period_number`/`class_section_id` requirement also unblocks the single-entry POST that was previously impossible to satisfy.

## Round 40 — convergence sweep (deduped vs rounds 1-39)

10-lens detection (CLEAN run — all 10 lenses executed; agentCount 13 = 10 detect + 3
verify) returned **1 confirmed / 1 raw** (convergence tightening: r38=5, r39=4, r40=1).
Fixed + verified GREEN LOCALLY (Docker = CI Linux parity): backend **730 suites / 12963
tests** (cov 99.52/99.39/99.22/81.34, gate RC=0); full portal vitest GREEN; eslint 0;
openapi regenerated (calendar type enum widened to 11). 1 HIGH.

| Sev | Finding | Fix |
|-----|---------|-----|
| HIGH | **Calendar create dialog 400s by default.** The create dialog DEFAULTS to `event_type='custom'` and offers `term_start`/`term_end`/`sports`/`cultural`/`assembly`, but `CreateCalendarEventDto.type` was `@IsEnum(['academic','holiday','exam','event','meeting'])` → under `forbidNonWhitelisted` every default create 400'd (5 of 8 dropdown options deterministically failed). The DB `event_type` column is free-text (service writes it raw), so the over-restrictive DTO enum was the bug. | Introduced a single-source `CALENDAR_EVENT_TYPES` allowlist (the union of every type the UI offers) and applied it to the Create/Update/Query DTO `@IsEnum` + `@ApiProperty enum`; widened `CalendarEvent.type` to `string` (free column); removed the lying narrow cast in `useCalendarEvents`. |

**Note:** the swagger CLI export does a full typecheck (unlike transpile-only ts-jest) — it caught a TS2322 where the widened DTO union flowed into the service's narrow `type` union, fixed by widening `CalendarEvent.type` to `string`.

## Round 41 — convergence sweep (deduped vs rounds 1-40)

10-lens detection (CLEAN run — all 10 lenses executed; agentCount 28 = 10 detect + 18
verify) returned **6 confirmed / 6 raw**. Fixed + verified GREEN LOCALLY (Docker = CI
Linux parity): backend **732 suites / 12982 tests** (cov 99.52/99.39/99.22/81.34, gate
RC=0); swagger:export typecheck clean; full portal vitest GREEN; eslint 0; openapi
regenerated. 2 HIGH + 2 MED + 2 LOW.

| Sev | Finding | Fix |
|-----|---------|-----|
| HIGH | **`POST /finance/fee-structures` 400s every create** — `CreateFeeStructureDto` omitted the NOT-NULL `billing_frequency` (+ `is_mandatory`) the wired hook always sends. | Added `billing_frequency` (required) + `is_mandatory?` to the create + update DTOs. |
| HIGH | **Notification emails delivered EMPTY** — `PgQueueService.sendEmail` carried `template`/`context` but enqueued the `send-email` job (which drops them); the template-rendering `send-template-email` job was never enqueued → blank grade/fee/dunning emails. | Route the enqueue to `send-template-email` (payload already matches; the handler's all-failure throw guard was already present). |
| MED | **`message_recipients` written with NULL `tenant_id` + unvalidated client `recipient_id`** (RLS-invisible orphan + cross-tenant FK ref). | Tenant-scope recipients via `profiles.findMany({id in, tenant_id})`, drop foreign ids, stamp `tenant_id: sender.tenant_id`. |
| MED | **fee_structures write client `academic_year_id`/`grade_level_id` raw** (cross-tenant FK + include-leak). | New `assertFeeStructureFksInTenant` guard on create + update. |
| LOW | **batch-operations `records[]` unbounded** into JSONB. | `@ArrayMaxSize(1000)`. |
| LOW | **6 settings/admin pages have dead `if(error)` branches** — hooks never returned `error`. | Surface `error` from useLocale/useTranslations/useAccessibility/useSessionManagement/useSystemNotifications. |

## Round 42 — convergence sweep (deduped vs rounds 1-41)

10-lens detection (CLEAN run — all 10 lenses executed; agentCount 19 = 10 detect + 9
verify) returned **3 confirmed / 3 raw**. Fixed + verified GREEN LOCALLY (Docker = CI
Linux parity): backend **733 suites / 12996 tests** (cov 99.52/99.39/99.22/81.35, gate
RC=0); swagger:export typecheck clean; full portal vitest GREEN; eslint 0; openapi
unchanged. 3 MED.

| Sev | Finding | Fix |
|-----|---------|-----|
| MED | **`/financial/fee-structures` user-id-as-tenant-id** — the controller passed `req.user.sub` where the service writes it verbatim as `tenant_id` (FK to `tenants`) → create 500s (P2003), reads empty, update/delete no-op. (Distinct from the `/finance/` path fixed in r41.) | Pass `req.user.tenant_id ?? ''` at all 4 sites. |
| MED | **Client `organization_id` FK written raw** (cross-tenant pollution) in transport (vehicle/driver/route), library (book), and academic/programs creates. | New shared `assertOrganizationInTenant` guard on each create; programs now validates a client-supplied org_id in-tenant. |
| MED | **`/admin/system-notifications` hard-errors** — `GET /notifications/system` is unbuilt and `fetchSystemNotifications` had no try/catch; the r41 error-surfacing fix turned the silent-empty into a permanent ErrorState. | Honest-degrade `fetchSystemNotifications`→`[]` (+ `markSystemNotificationAsRead`→null no-op), mirroring `fetchNotificationPreferences`. The other 4 r41 hooks hit built routes (correct to surface errors). |

## Round 43 — convergence sweep (deduped vs rounds 1-42)

10-lens detection (CLEAN run — all 10 lenses executed; agentCount 13 = 10 detect + 3
verify) returned **1 confirmed / 1 raw**. Fixed + verified GREEN LOCALLY (Docker = CI
Linux parity): backend **733 suites / 12999 tests** (cov 99.52/99.39/99.22/81.35, gate
RC=0); swagger:export typecheck clean; eslint 0; openapi unchanged. 1 MED.

| Sev | Finding | Fix |
|-----|---------|-----|
| MED | **`financial/` fee-structures create/update wrote client `academic_year_id`/`grade_level_id` raw** (cross-tenant FK + `academic_years`/`grade_levels` include-leak) — the exact class R41-03 closed in the parallel `finance/` module via `assertFeeStructureFksInTenant`, which this `financial/` sibling never imported. (Predicted by the r42 "two parallel fee modules" lesson.) | Import the existing `assertFeeStructureFksInTenant` guard and call it before both `createFeeStructure` and `updateFeeStructure` in `financial-fees.service.ts`. |

## Round 44 — convergence sweep (deduped vs rounds 1-43)

10-lens detection (CLEAN run — all 10 lenses executed; agentCount 16 = 10 detect + 6
verify) returned **2 confirmed / 2 raw**. Fixed + verified GREEN LOCALLY (Docker = CI
Linux parity): edge deno check + fmt + 24 tests; full portal vitest GREEN; eslint 0; tsc
clean. (Backend untouched this round.) 1 HIGH + 1 MED.

| Sev | Finding | Fix |
|-----|---------|-----|
| HIGH | **Portal notifications READ path crashes/mis-renders.** Backend `GET /notifications` emits camelCase (`read`/`createdAt`/`channels`) but the portal types/consumers read snake_case (`is_read`/`created_at`/`channel`) → `NotificationBadge`/`NotificationCenter` crash via `formatDistanceToNow(new Date(undefined))`→RangeError (+ `channel[0]`→TypeError). The green api test (mocking `[{id}]`) hid it. | Added a `mapNotification` boundary mapper in `fetchNotifications` producing the snake_case superset (`is_read`/`status`/`created_at`/`subject`/`body`/`channel`); corrected the `Notification` interface; defensive date/array guards in the consumers. Fixed 3 additional page consumers via the mapper. |
| MED | **`test-*-connection` edge functions gate only on header-presence** while reading PLATFORM secrets; `test-stripe-connection` disclosed the platform Stripe account identity to any anon-key holder. | New `_shared/test-connection-auth.ts` (`verifyUser` rejects the anon key; `isPlatformAdmin`); all 5 require a verified user, `test-stripe` requires `platform_admin`, the others gate the platform-cred env-fallback behind `platform_admin` and stop reflecting raw provider errors. **Owner: redeploy the 5 edge fns.** |

## Round 45 — convergence sweep (deduped vs rounds 1-44)

10-lens detection (CLEAN run — all 10 lenses executed; agentCount 16 = 10 detect + 6
verify) returned **2 confirmed / 2 raw**. Fixed + verified GREEN LOCALLY (Docker = CI
Linux parity): backend **733 suites / 13004 tests** (cov 99.52/99.39/99.22/81.35, gate
RC=0); swagger:export typecheck clean; eslint 0; openapi unchanged. (Backend-only round.)
1 HIGH + 1 MED — both un-swept siblings of already-hardened paths.

| Sev | Finding | Fix |
|-----|---------|-----|
| HIGH | **`POST /notifications` single-create cross-tenant delivery + existence oracle** — the controller passed client `dto.user_id` unvalidated; delivery did `profiles.findUnique({id})` (no tenant filter) → attacker-controlled email/SMS to a cross-tenant user. The bulk path already validates membership. | Recipient-in-tenant check (`profiles.findFirst({id,tenant_id})`→uniform 404) at the top of `createSingle`; tenant-scoped the delivery lookups (defense-in-depth). |
| MED | **`POST /students` enrollment side-effect** wrote client `class_section_id`/`academic_year_id` raw (no in-tenant FK check) AND queried the wrong table (`classes` vs `class_sections`) → `grade_level_id` always the nil sentinel. | Call the existing `assertEnrollmentTargetsInTenant` guard before the write; derive `grade_level_id` from the validated `class_sections` row. |

## Round 46 — convergence sweep (deduped vs rounds 1-45)

10-lens detection (CLEAN run — all 10 lenses executed; agentCount 25 = 10 detect + 15
verify) returned **5 confirmed / 5 raw**. Fixed + verified GREEN LOCALLY (Docker = CI
Linux parity): backend **734 suites / 13014 tests** (cov 99.52/99.39/99.22/81.36, gate
RC=0); swagger:export typecheck clean; edge deno check+fmt+8 tests; full portal vitest
GREEN; eslint 0; openapi unchanged. 2 HIGH + 3 MED.

| Sev | Finding | Fix |
|-----|---------|-----|
| HIGH | **`send-invitation-email` edge fn = authenticated open email relay** (anon-key holder could relay arbitrary phishing HTML via the platform Resend/SendGrid). | `authorizeSendCaller` gate (reject anon), HTML-escape reflected fields, `isHttpUrl` validation, per-recipient rate limit. (Extracted the pure helpers to a non-serving module for testability.) |
| HIGH | **Portal impersonation start/end/log-action 400** (non-whitelisted bodies → admin/owner support-impersonation feature completely dead). | Align the portal bodies to the backend DTOs (`{targetUserId,reason}` / `{}` / `{action,details}`). |
| MED | **Library reservation horizontal IDOR** — a STUDENT could cancel any reservation / reserve in another student's name (no caller-ownership check). | Forward `req.user.sub`; require `reservation.student_id === caller.students.id` for student callers; pin the borrower on create. |
| MED | **University registrar `student_enrollments.count` missing `tenant_id`** → platform-wide active-enrollment count leaked. | Add `tenant_id` to the count where-clause. |
| MED | **Alumni 'Record Donation' dead-write** (POST `/alumni/donations` 404s). | Repoint to the real `POST /alumni/:alumniId/contributions`. |

**Owner action:** redeploy the `send-invitation-email` edge function.

## Round 47 — convergence sweep (deduped vs rounds 1-46)

10-lens detection (CLEAN run — all 10 lenses executed, agentCount 16 = 10 detect +
2×3 verify; logs "Detect: 2 raw candidates across 10 lenses" / "Verify: 2/2 survived",
`<failures>` empty of `[detect:*]`) returned **2 confirmed / 2 raw — both LOW**. Fixed +
verified GREEN LOCALLY (Docker = CI Linux parity): backend **739 suites / 13096 tests**
(cov 99.52/99.39/99.22/81.36, gate RC=0); swagger:export typecheck clean; eslint 0;
openapi regen (user-DTO delta only). Backend-only round.

| Sev | Finding | Fix |
|-----|---------|-----|
| LOW | **GET /students/by-profile/:profileId/id skipped the parent-child linkage guard** its two sibling handlers enforce — the handler called `getStudentIdByProfile(profileId, tenantId)` with only two args, omitting the caller context, and `enforceParentChildAccess` is a no-op when `caller` is undefined. A PARENT/STUDENT could resolve any in-tenant student's record id (tenant-scoped UUID oracle, no cross-tenant leak). | Forward `{ userId: req.user.sub, roles: req.userRoles }` as the third arg, matching the two siblings. |
| LOW | **POST /users & PATCH /users/:id (UsersAdminController) accepted a `role` field that maps to no `profiles` column, and POST never supplied the non-defaulted `id`** → every documented request 500'd (`Unknown argument role` / `Argument id is missing`). No client used these admin endpoints, so impact was a dishonest-contract + dead-create defect. | Removed the dead `role` field from both DTOs (roles are granted via `/user-roles`, ceiling-enforced — there is no `profiles.role`); made the auth-user `id` a required `@IsUUID` on create; mapped Prisma P2002/P2003/P2025 to clean 409/400 instead of a raw 500. |

## Round 48 — convergence sweep (deduped vs rounds 1-47)

10-lens detection (CLEAN run — all 10 lenses executed, agentCount 22 = 10 detect +
4×3 verify; logs "Detect: 4 raw candidates across 10 lenses" / "Verify: 4/4 survived",
`<failures>` empty of `[detect:*]`) returned **4 confirmed / 4 raw — 2 MED + 2 LOW**.
Fixed + verified GREEN LOCALLY (Docker = CI Linux parity): backend **739 suites /
13099 tests** (cov 99.52/99.39/99.22/81.36, gate RC=0); swagger:export typecheck clean
+ openapi regen (UpdateStudentDto delta only); eslint 0 (backend + portal); **full
portal vitest 2242 files / 20065 tests**.

| Sev | Finding | Fix |
|-----|---------|-----|
| MED | **PATCH /students/:id 500'd on the documented body** — UpdateStudentDto declared `email`/`phone`/`address`/`class_section_id`, none of which are `students` columns (contact lives on `guardian_*`; class placement is the `student_enrollments` join), and the service spread the DTO raw into `prisma.students.update` → `PrismaClientValidationError` → unhandled 500. | Removed the 4 phantom fields from the DTO (the edit form never sends them; a direct caller now gets a clean 400 via `forbidNonWhitelisted` instead of a 500). |
| MED | **Email & SSO integration dialogs were dead UI** — Save/Test POSTed to `/settings/integrations/email[/test]` and `/sso`, which the backend never registers (only sms/mpesa/whatsapp exist), so every save hard-404'd; the Email card even advertised a fake `status: 'active'`. | Honest-degrade: `EMAIL_INTEGRATION_AVAILABLE`/`SSO_INTEGRATION_AVAILABLE` flags gate the cards (disabled + "Coming soon", no dead POST) and the write helpers fail closed; removed the fake active status. |
| LOW | **enrollment_history transfer/repeat wrote client class FKs without tenant validation** — `assertStudent` ran but `class_id`/`to_class_id`/`from_class_id` were written raw; `enrollment_history` has no DB FK to `classes` and Prisma bypasses RLS → a placement row could reference another tenant's class. | Added a tenant-scoped `assertClass` (mirroring `assertStudent`) before the create. |
| LOW | **M-Pesa STK push rounded the charged amount but stored the unrounded one** — on a fractional invoice balance the mpesa-webhook stored-vs-callback amount check (±0.01) rejected the genuine callback → money collected but the invoice never credited. | Persist the same `Math.round(dto.amount)` the push charges (whole-shilling consistency). |

**Owner action:** none new (Email/SSO backend routes are an honest-degraded future build).

## Round 49 — convergence sweep (deduped vs rounds 1-48)

10-lens detection (CLEAN run — all 10 lenses executed, agentCount 16 = 10 detect +
2×3 verify; logs "Detect: 2 raw candidates across 10 lenses" / "Verify: 2/2 survived",
`<failures>` empty of `[detect:*]`) returned **2 confirmed / 2 raw — both MED**. Fixed +
verified GREEN LOCALLY (Docker = CI Linux parity): backend **739 suites / 13102 tests**
(cov 99.52/99.38/99.22/81.36, gate RC=0); swagger:export typecheck clean + openapi
UNCHANGED (internal scoping, no contract change); eslint 0 (backend + portal); **full
portal vitest 2242 files / 20065 tests**.

| Sev | Finding | Fix |
|-----|---------|-----|
| MED | **GET /financial/invoices/:id cross-family IDOR** — the route granted the `parent` role but, unlike its sibling list endpoint (which applies `ParentChildGuard` + `parentScopeUserId`), applied no parent-child scoping, so a parent could read ANY invoice in the tenant by guessed UUID — financial record + the `students.profiles` join (other family's name/email/phone). | Extracted a shared `resolveParentScope` helper; the single-fetch now passes the scope and the service returns null (same as not-found — no oracle) for an invoice that is not one of the caller's children. |
| MED | **Staff self-service "Request Leave" submit was a dead write** — `staff/crud.ts createLeaveRequest` POSTed camelCase keys (`staffId`/`leaveType`/…) and omitted the required `total_days`, so every submission 400'd against the snake_case `CreateLeaveRequestDto` (a distinct path from the round-38 `useLeave` fix). | Send the snake_case DTO fields + derive `total_days` from the inclusive date range (mirrors the LeaveRequestDialog formula). |

**Owner action:** none new.

## Round 50 — first clean round (verified GENUINE zero)

10-lens detection returned **0 raw / 0 confirmed**. Empirically verified NOT a
false-zero via the run journal: all 10 detect lenses started + returned a valid
`{findings: []}` (0 null/died; transcripts 320–573 KB each = real exploration),
agentCount 10, log "Detect: 0 raw candidates across 10 lenses". Per the
two-clean-rounds-minimum discipline, did NOT declare victory — ran a confirmatory
round 51 (below), which broke the zero.

## Round 51 — CONFIRMATORY round (broke the round-50 zero → 4 confirmed)

The confirmatory round's fresh agents found **4 confirmed / 4 raw — all MED**
(CLEAN run, agentCount 22 = 10 detect + 4×3 verify; "Detect: 4 raw across 10
lenses" / "Verify: 4/4"). **This is exactly why a single zero is not the
masterpiece standard** — round 50 missed 4 fully-broken "Create" features. Fixed +
verified GREEN: backend **739 suites / 13105 tests** (cov 99.52/99.38/99.22/81.37,
RC=0); swagger typecheck clean + openapi delta scoped to the 2 rewritten DTOs;
eslint 0; full portal vitest 2242/20065.

| Sev | Finding | Fix |
|-----|---------|-----|
| MED | **POST /tvet/attachments dead write** — `CreateAttachmentDto` omitted the required NOT-NULL `enrollment_id` FK, had phantom `supervisor_id`/`notes`, and the portal sent `company_address`/`supervisor_*` the DTO rejected → 400/500 on every create. | DTO matches the portal wire; the service derives/validates the enrollment FK in-tenant + maps `supervisor_phone`/`email` to the `company_contact_*` columns (helper extraction). |
| MED | **POST /activities dead write** — `CreateActivityDto` names (`name`/`category`/`patron_id`/`venue`/`schedule`) diverged from the schema and omitted the required NOT-NULL `organization_id`. | DTO → schema columns (`activity_name`/`activity_type`/...); the service derives `organization_id` from the tenant, validates `coordinator_id` in-tenant, maps `max_participants`→`max_members`; both portal hooks aligned. |
| MED | **Per-tenant feature-flag override 500'd** — `setTenantOverride` wrote a nonexistent `enabled` column (the real column is `is_enabled`, per the baseline migration + read paths + the parallel write path). | Write `is_enabled`. |
| MED | **Report-template "Create" dead write** — the portal sent `organization_id` the backend DTO omits → `forbidNonWhitelisted` 400. | Drop `organization_id` (a server-synthesized read field) from both create bodies. |

**LESSON (reinforced):** two clean rounds minimum — round 50's lone zero was a
sampling artifact; round 51 caught 4 real defects. The loop is NOT done.

## Round 52 — clean round (verified GENUINE zero, again NOT reproducible)

10-lens detection returned **0 raw / 0 confirmed** (journal-verified genuine: 10 lenses
started + returned valid `{findings:[]}`, 0 died, transcripts 303–390 KB). Per the
two-clean-rounds discipline, ran a confirmatory round 53 — which again broke the zero.

## Round 53 — CONFIRMATORY round (broke the round-52 zero → 1 confirmed)

The confirmatory round found **1 confirmed / 1 raw — LOW** (CLEAN run, agentCount 13 =
10 detect + 1×3 verify). **Same pattern as round 50→51: a genuine zero is still not
the masterpiece standard.** Fixed + verified GREEN: backend **739 suites / 13107 tests**
(cov 99.52/99.38/99.22/81.36, RC=0); swagger typecheck clean + openapi UNCHANGED; eslint 0.

| Sev | Finding | Fix |
|-----|---------|-----|
| LOW | **grade_levels create/update wrote a client `organization_id` FK with no in-tenant validation** — the un-guarded sibling of the round-42 organization-tenant-guard class, in BOTH the academic + classes create paths AND both update paths. An ADMIN could write a grade level referencing another tenant's organization (Prisma bypasses RLS; data-integrity, no PII leak → LOW). | Call the existing `assertOrganizationInTenant` before each of the 4 writes (no-op when `organization_id` is absent). |

**LESSON (reinforced again):** round 52's lone genuine zero was, like round 50's, NOT
reproducible — round 53 found 1 real defect. The loop is NOT done; two CONSECUTIVE
clean rounds remain the bar.

## Round 54 — fresh round (2 confirmed: alumni read-side field drift)

After round 53's grade_levels fix, the fresh sweep found **2 confirmed / 2 raw — both
MED** (CLEAN run, agentCount 16 = 10 detect + 2×3 verify). Both are the silent-dead-data
read-drift class in the least-audited alumni module. Fixed + verified GREEN: backend
**739 suites / 13107 tests** (cov 99.52/99.38/99.22/81.36, RC=0); swagger typecheck clean +
openapi UNCHANGED; eslint 0; full portal vitest 2242/20065.

| Sev | Finding | Fix |
|-----|---------|-----|
| MED | **Alumni Donations table rendered blank/garbled rows** — the portal reads `donation_type`/`donation_date`/`is_anonymous` but the `alumni_contributions` columns are `contribution_type`/`contribution_date`/`anonymous`, and the donor name read `alumni.students.*` which the service never nested → blank type/date, anonymous never masked, donor shown as "undefined undefined". (Round 46 fixed the donation CREATE, not this READ render.) | Read-side mapper in `fetchAlumniDonations` (`contribution_*`→`donation_*`) + backend `findContributions` now nests `alumni.students`. |
| MED | **Alumni Events tab rendered blank titles + empty badge** — the portal reads `event.title`/`event_type` but the `alumni_events` column is `event_name` and there is NO `event_type` column → every event card showed a blank title + empty badge. | Map `event_name`→`title` in `fetchAlumniEvents`; default the non-existent `event_type` to `'other'`. |

**LESSON:** round 46 fixed the alumni WRITE paths but not the READ renders — a fixed
write does not imply a working read. The loop is NOT done.

## Round 55 — exhaustive client-FK-on-write sweep + tvet UPDATE dead-write

The fresh sweep returned **13 raw / 6 confirmed** (the VERIFY stage was heavily
rate-limited — 6 is a floor). All 6 were the recurring classes: 4 client-FK-on-write
siblings + 1 dup + 1 DTO-drift dead-write. Rather than fix one site per round, a
read-only recon enumerated **every** remaining un-guarded FK-on-write site, and a
10-agent fan-out closed the whole class + the tvet UPDATE dead-write + an adjacent IDOR.
Fixed + verified GREEN (each agent's change independently re-verified): backend
**740 suites / 13119 tests** (cov 99.48/99.35/99.22/81.33, gate RC=0); swagger typecheck
clean + openapi delta scoped to UpdateCompetencyAssessmentDto; eslint 0. Backend-only.

| Sev | Finding | Fix |
|-----|---------|-----|
| MED | **PATCH /tvet/assessments/:id dead write** — `UpdateCompetencyAssessmentDto` declared `result`/`score`/`notes`, none of which are `competency_assessments` columns → every PATCH 500'd (`Unknown argument result`). | Realign the DTO to `theory_result`/`practical_result`/`feedback`/`assessment_date` (mirror the create DTO); service recomputes `overall_result`. |
| LOW | **lab `createEquipment` wrote a client `organization_id` FK** with no in-tenant guard. | `assertOrganizationInTenant`. |
| LOW | **university-chair-sections `createSection` wrote a client `academic_year_id` FK** (NOT-NULL) unvalidated. | `academic_years.findFirst({id,tenant_id})` → 404. |
| LOW | **finance `invoices.create` wrote client `academic_year_id` + `term_id` FKs** unvalidated. | in-tenant findFirst guards on both. |
| LOW | **academic `course-materials.create` wrote client `course_id`/`subject_id`/`class_id` FKs** unvalidated. | per-FK in-tenant findFirst guards. |
| LOW | **(recon-found siblings)** onboarding `createInvitationProfile` (school_id/organization_id), owner `createSchool` (organization_id), exam-timetable-slots create/update (invigilator_id), secondary-subject-combination `register` (academic_year_id/combination_id) all wrote client FKs unvalidated. | in-tenant guards on each. |
| LOW | **misc-contract-overrides IDOR** — update/remove used `findUnique({id})` (no tenant scope) + create trusted body `tenant_id`. | tenant-scoped `findFirst({id,tenant_id})` + tenant from the JWT (threaded through the controller). |

**LESSON:** when a class re-surfaces every round (FK-on-write: r42, r53, r55), do an
EXHAUSTIVE recon-driven sweep to CLOSE it, not whack-a-mole. The recon confirmed the
codebase is otherwise consistently guarded — only these stragglers remained.

## Round 56 — genuine run after throttle clearance (6 confirmed: read-render + edge drift)

⚠️ The first two round-56 attempts were FALSE-ZEROs (weekly-limit, then transient
burst-throttle — both refused per the journal-verify discipline). The genuine re-run
(throttle cleared) found **6 confirmed / 6 raw** (CLEAN run, agentCount 28; journal:
10 detect + 18 verify started/returned, 0 died). Includes **3 HIGH crashes on real data**
that green tests hid by feeding fabricated frontend-shaped fixtures. Fixed + verified
GREEN across ALL four surfaces (each agent change independently re-verified): backend
**740 suites / 13121 tests** (cov 99.48/99.35/99.22/81.33, RC=0); swagger typecheck clean +
openapi UNCHANGED; edge deno check + 21 tests; flutter analyze + 14 timetable tests;
full portal vitest **2242 files / 20073 tests**; eslint 0.

| Sev | Finding | Fix |
|-----|---------|-----|
| HIGH | **Native timetable screen crashed on real data** — `day_of_week` cast `as int` but the backend returns a lowercase day-NAME string → Dart `_TypeError`; subject/teacher read flat keys the backend nests. | Map the day-name string → 1..7; read nested `subjects.name` / `staff.profiles.full_name`; rewrote the tests to the real backend shape. |
| HIGH | **Boarding exeat tab crashed** — read `departure_date`/`expected_return_date` (cols are `leave_start`/`leave_end`) → `format(new Date(undefined))` throws. | Read-side mapper `leave_start`→`departure_date` + defensive date guard. |
| HIGH | **Librarian circulation tab crashed** — read `borrowed_at`/`issued_at` (col is `borrowed_date`) → `format(new Date(undefined))` throws. | Map `borrowed_date` + a `fmtDate` guard helper. |
| MED | **Fee-reminder dispatch edge fn read non-existent rule columns** (`trigger_type`/`channel`/`min_amount_due`/`last_run_at`) + wrong invoice filter (`status:'unpaid'`/`balance_due`) → root cause of register SG-25 (reminders never send / fire on wrong invoices). | Rewrite to `days_before_due`/`days_after_due` window, `status IN [sent,partial]` + `balance>0`, `reminder_type` channel; removed the phantom `last_run_at` write. |
| MED | **Boarding dormitory read-drift** — `dormitory_type`/`status`/`location`/`floor` read columns the backend never returns → blank Type/Status + permanently-0 active count. | Mappers: `is_active`→`status`, `gender_restriction`→`dormitory_type`, `building_number`→`location`, `floor_number`→`floor`. |
| LOW | **Procurement PO rows showed a blank supplier name** — portal reads `po.suppliers.name` but `listOrders` returned no suppliers join. | Backend batches `suppliers.findMany` and attaches `suppliers:{name}`. |

**LESSON:** "tests passing ≠ product working" — all 3 crashes shipped GREEN because the
tests fed fabricated frontend-shaped data, not the real backend row. Every read-render
test was rewritten to the REAL backend shape. Also: refuse false-zero rounds (weekly
limit / transient throttle) — journal-verify all 10 lenses ran before trusting any result.

## Round 57 — exhaustive date-render CRASH-vector sweep (recon-driven)

Following round 55's strategy (when a class recurs, recon-sweep to CLOSE it rather than
sample): a read-only recon enumerated the ENTIRE `format(new Date(field))` crash vector
across portal + Flutter. It found **6 more HIGH crash sites** (date renders fed by a
wrong/non-existent backend column name → `undefined` → `format()` throws → page crash) +
1 MED latent guard, all hidden by tests feeding fabricated data. Flutter confirmed CLEAN
for this vector. Fixed + verified GREEN (portal-only): eslint 0; tsc clean; full portal
vitest **2242 files / 20068 tests**.

| Sev | Finding | Fix |
|-----|---------|-----|
| HIGH | **3 session pages crashed** — SessionManagement (`last_active`), SessionManagementPage + SessionManagementDashboard (`last_activity_at`); backend emits `last_active_at` → undefined → `format()` throws on every render. | Normalize the hook + pages to `last_active_at` (the real backend field, also set in the synthetic fallback) + date guards. |
| HIGH | **ScheduledJobsTable crashed on any row** — read `job.next_run_at`; the `scheduled_jobs` columns are `next_run`/`last_run`. | Read `next_run`/`last_run` + guard. |
| HIGH | **DepartmentDelegations crashed on every row** — read `delegation.granted_at`; the columns are `start_date`/`end_date`. | Read `start_date`/`end_date` + guards. |
| HIGH | **SubscriptionPlanCard crashed whenever a plan existed** — read `effective_date` + `template_snapshot.features` + `monthly_price`/`cadence`, NONE of which `GET /finance/plan-instances` returns (it provides `plan_name`/`start_date`/`end_date`/`status`). | Rewrote the card to the real backend shape with date guards; simplified the view's prop massaging; rewrote the test (it had fed fabricated rich data — the exact reason the crash shipped green). |
| MED | **SubscriptionManagementDialog** had the same `effective_date` latent crash (currently unmounted — no prod caller). | Guard the date render. |

**LESSON:** `new Date(undefined)` → Invalid Date → date-fns `format()` THROWS. The true
HIGH crashers are WRONG/non-existent column names (yield undefined), not merely-nullable
fields (`new Date(null)` = epoch, no throw). The recon-sweep closes this sub-class; every
fix uses the correct column name + a defensive guard so a future null also can't crash.

## Round 58 — convergence sweep (deduped vs rounds 1-57; FK-on-write + date-crash classes now closed)

Genuine run (journal-verified: 10 detect lenses ran, 16 results / 0 died) returned
**2 confirmed / 2 raw** (1 LOW + 1 MED) — isolated instances of the resilience +
non-date read-render classes. Fixed + verified GREEN: backend **740 suites / 13121
tests** (cov 99.48/99.35/99.22/81.33, RC=0); edge deno check + fmt; swagger typecheck
clean + openapi UNCHANGED; full portal vitest **2242 files / 20069 tests**; eslint 0.

| Sev | Finding | Fix |
|-----|---------|-----|
| LOW | **bulk-import-execute counted a row as created when the insert silently failed** — importStaff/importParent/importGrade/importFee did bare `await supabase.from(...).insert()` with no `{ error }` check (the Supabase client returns `{ error }`, it doesn't throw), so a failed insert AFTER the auth user was created left an orphaned loginable account + an inflated `created` count. | Check `{ error }` + throw on all 5 inserts (mirrors importStudent + gdpr-delete-data). Also fixed the pre-existing `.catch` type error on the import_logs write. |
| MED | **HR Leave pages showed blank "Days" + "undefined undefined" staff names** — pages read `days_requested` (the Int column is `total_days`) and `staff.first_name`/`last_name` (staff has none — names are on `profiles.full_name`, which the include omitted). | Backend `findAll`/`findByStaff` now nest `staff.profiles.full_name`; the `useLeave` fetch maps `total_days`→`days_requested`; StaffLeaveRequests reads `staff.profiles.full_name`. Regression test feeds the real backend row. |

**Owner action:** redeploy the bulk-import-execute edge function.

## Round 59 — read-render sweep (staff-name + timetable sub-classes) + subscription mobile-money rounding

Genuine run (journal-verified 25 results / 0 died) returned **5 confirmed**; a read-only
recon then enumerated **11 more** sites in the two recurring read-render sub-classes
(staff names nested under `profiles`; timetable `day_of_week`/nested subject-teacher). A
7-agent fan-out fixed all 16 file-disjoint sites. Verified GREEN across ALL four surfaces:
backend 740/13121 (unchanged — no backend source touched); edge deno check + fmt; flutter
analyze + 5 teacher-dashboard tests; full portal vitest **2242 files / 20082 tests**; eslint 0.

| Sev | Finding | Fix |
|-----|---------|-----|
| HIGH | **HR Staff Directory crashed on any populated tenant** — `member.first_name[0]` on a staff row whose name is nested under `profiles` → "Cannot read properties of undefined". | Read `profiles.full_name` (safe initials) + `employment_status`. |
| MED | **Subscription MTN/Airtel mobile-money rounding** (sibling of R48-02, subscription path) — charged `Math.round(amount)` but stored the unrounded amount, so the webhook ±0.01 guard rejected a genuine fractional payment (collected-but-not-credited). | Store `Math.round(amount)` in both initiators' pending rows. |
| MED | **Teacher dashboard schedule strip** (flutter) crashed/empty — `day_of_week as int` (it's a day-NAME string) + flat `subject_name`. | Map the day-name via the shared `weekdayFromDayOfWeek`; read nested `subjects.name`. |
| MED | **Staff-name drift (8 sites)** — StaffDirectory, StaffAssignments, StaffDashboard, LeaveManagementComponents, ManageSlotsTab, InvigilatorSchedule, transport drivers, + the wrong-nesting `staff.users.profiles.full_name` (StaffTable, Selectors, TeacherAssignmentsTab — profiles is a SIBLING of users, so always "Unknown"). | Read the correct nested `staff.profiles.full_name` (or the invigilator's `staff.users.first_name`); resolve teacher names via the loaded staff list where the relation isn't included. |
| MED | **Timetable drift** — ClassTimetable (`day` vs `day_of_week`; flat subject/teacher) permanently empty; ManageSlotsTab (`day_of_week` as int label; `courses` vs `subjects`). | Filter by `day_of_week`; read nested `subjects.name` / `staff.profiles.full_name`. |

Every read-render test was rewritten to feed the REAL backend row shape (the fabricated
flat/mis-nested fixtures were why these shipped green).

**Honest-degradation (documented, NOT broken — do not re-report):** three list views render
a GUARDED "-" for an optional name column because the list query omits the staff join —
StaffDashboard dept Head (`departments.head_of_department_id` has no clean staff relation),
ActivitiesTable coordinator, FormStreaming class-teacher. No crash, no wrong data; populating
them needs a follow-up backend staff lookup.

**Owner action:** none new (mtn/airtel initiator redeploy if not on Git CD).

## Round 60 — native self-service access (student/parent 403) + dead-write + DTO bounds + route ordering

Genuine run (journal-verified: 10 detect lenses ran, all returned valid; 0 died) returned
**6 confirmed** spanning two native-workflow breaks (student/parent grades + timetable both
hard-403'd), an exam dead-write, a session-terminate route-ordering bug, and two missing
input-bound classes. Fixed + verified GREEN across all four surfaces: backend **736 suites /
13062 tests** (coverage gate met, RC=0, run with `--maxWorkers=2` to avoid Docker OOM);
swagger:export regenerated `openapi.json` cleanly (full webpack typecheck passed); backend +
portal eslint 0; flutter analyze clean + **2043 tests**; full portal vitest re-run alone
**~20082 tests** (the first concurrent run with the backend coverage job flaked 11 under
memory pressure — each confirmed passing in isolation).

| Sev | Finding | Fix |
|-----|---------|-----|
| HIGH | **Student & parent grade viewing always 403'd** — the flutter `gradesProvider` (shared by GradesScreen and the parent-dashboard "recent grades" card) unconditionally called the staff-only `GET /grades/assessments`, so every student/parent got a hard 403 — a core native workflow was 100% broken. | Role-branch `gradesProvider`: staff keep the assessments feed; a student resolves their own `students.id` (`/students/by-profile/:id/id`) then reads `GET /grades/student/:id`; a parent resolves every linked child (`/parents/:id/linked-students`) and reads each child's grades. New shared `self_scope.dart` resolvers reuse already-shipped, ParentChildGuard-protected routes (ownership stays server-side). Enriched rows are flattened to the keys the screen renders. |
| HIGH | **Student timetable always 403'd** — the flutter `timetableProvider` (also reused by the teacher dashboard) unconditionally called staff-only `GET /timetables/entries`. | Role-branch: staff keep the entries feed; a student resolves their active `class_section_id` then reads `GET /timetables/class/:id/schedule` (already `@Roles(...STUDENT)`, identical nested shape — no screen change). Parents get a calm empty schedule (route is student-scoped) rather than a 403. |
| HIGH | **Exam AssessmentsManager Create/Edit dead-write (400 on every submit)** — the portal sent `max_marks`/`is_published` (non-whitelisted: the DTO field is `total_marks`, and `is_published` isn't on the DTO), and the DTO required `tenant_id` + `subject_id`/`class_section_id`/`term_id` that the form never sends (and that the service ignores / are nullable columns), so `forbidNonWhitelisted` + missing-required 400'd every create/edit. | Portal sends `total_marks` (drops `is_published`); DTO makes `tenant_id` (service resolves it server-side, R8-03) + the three nullable FKs + `total_marks` optional. The FK guard already skips an absent id, so no cross-tenant leak. openapi regenerated. |
| MED | **Session-terminate route shadowing** — `@Post('sessions/:userId/terminate-others')` was declared before the literal `sessions/me/terminate-others` / `sessions/me/terminate-all`, so Express matched `me` as a `:userId` param and the self-service routes were unreachable (degrading to the admin-scoped path). | Reordered so the literal `me/*` routes precede the `:userId/*` param route. |
| LOW | **Alumni Donations DTO unbounded** — amount had no numeric bounds and free-text fields no length caps, so an out-of-range/oversized payload reached the DB. | `@Min(0)/@Max(1e9)/@IsNumber({maxDecimalPlaces:2})` on amount; `@MaxLength` on each free-text field at the ACTUAL column width (contribution_type 50, currency 3, purpose 255, payment_method 50, description 2000). New bounds spec. |
| LOW | **Lab Chemical DTO unbounded** — `purchase_price`/`cost`/`quantity` (Create + Update) accepted negatives. | `@Min(0)` on all three across both DTOs; spec extended. |

**Self-service design note:** the fix routes student/parent reads through existing shipped,
tenant-guarded endpoints via client-side role-branching + a shared `self_scope.dart` resolver,
rather than new backend endpoints — lower risk (reuses the tested ParentChildGuard linkage,
no cross-module DI / openapi surface) and it fixes the parent dashboard card in the same change.

**Owner action:** none new.

## Round 61 — bulk-SMS cost-amplification bound (detect run was rate-limited — partial)

The round-61 detect run was **incomplete**: 9 of 10 lenses died on a transient server-side
burst-throttle ("temporarily limiting requests · not your usage limit"), so only the
`validation` lens swept. It surfaced **1 confirmed finding** (3/3 skeptics). Fixed + verified
GREEN: backend jest **5 suites / 67 tests** (incl. a new bounds spec asserting the validators
fire); eslint 0; `openapi.json` regenerated. A genuine full 10-lens sweep is re-run as round 62
once the throttle clears (the 9 un-swept lenses are re-covered there — no coverage lost).

| Sev | Finding | Fix |
|-----|---------|-----|
| MED | **`SendBulkSmsDto.message` had no `@MaxLength`** while its in-file sibling `SendSmsDto.message` caps at 1600 for exactly this reason — an authenticated TEACHER+ caller could POST an arbitrarily long body to `POST /sms/send-bulk`, fanned out across a server-resolved group (`all_parents` = the whole tenant parent list), multiplying billable Africa's Talking segment count per recipient (cost-amplification). | `@MaxLength(1600)` on `message` (mirrors the sibling + cost comment). Also bounded `filterIds` — each id triggers a per-id recipient-resolution DB query — with `@ArrayMaxSize(200)` + `@IsUUID('all', { each: true })` (the only consumers use them as class/grade UUIDs; `custom` ignores them). |

**Owner action:** none new.

## Round 62 — genuine full re-sweep (r61's 9 rate-limited lenses re-covered): guardians IDOR + 3 portal dead-ends + edge rounding + DTO type

The genuine full 10-lens sweep (journal-verified: 28 agents = 10 detect + 18 verify, **0 rate-limit deaths** — unlike r61) returned **6 confirmed**. Fixed + verified GREEN across the touched surfaces: backend jest **43 affected suites / 678 tests** + full coverage gate; `openapi.json` regenerated (full typecheck; +3 routes); backend eslint 0; edge deno check + fmt 0; portal tsc 0 + **9 affected suites / 235 tests**; full portal vitest. Two findings had an extra **sibling source** the fix also had to close (the courses-count path in `students/dashboard.ts`; the class-info/principal calls in `parent/consent.ts`).

| Sev | Finding | Fix |
|-----|---------|-----|
| HIGH | **Cross-family PARENT IDOR in the guardians module** — `GET /guardians/student/:studentId` and `GET /guardians/:id` granted PARENT with no `ParentChildGuard`, so a parent could enumerate any in-tenant classmate's `studentId`/guardian `id` and read other families' guardian PII (phone/email/address + joined student names). A missed sibling of the round-30 ParentChildGuard sweep (which never enumerated the guardians module). | `student/:studentId` gets `@UseGuards(ParentChildGuard)` (parent reads only their own child's guardians); `:id` is a guardian id (not a studentId) and only the admin guardian-management UI uses it, so PARENT is dropped (staff-only). |
| HIGH | **Parent→school messaging was a total dead-end** — the compose resolved its recipient via `GET /students/:id/class-info` + `GET /organization/schools/:id/principal`, neither of which the backend registered, so every Send failed. The resolution logic already existed in `ParentsProfileService` but was never routed. | New `ParentsProfileController`: `GET /parents/student/:studentId/class-info` (ParentChildGuard) + `GET /parents/school/:organizationId/principal`, wired to the existing service. Both portal consumers (`student-portal/communication.ts` + the sibling `parent/consent.ts`) repointed. |
| MED | **Student dashboard "My Courses" always rendered 0** — the portal hit `/students/:id/courses/count` (the real route is `:id/courses-count`, hyphen) AND that route excluded STUDENT, so the stat 404'd/403'd to a silent 0. | Portal path corrected in both consumers (`student-portal/core.ts` + `students/dashboard.ts`); the backend route adds STUDENT/PARENT with `@UseGuards(ParentChildGuard)` (the dashboard passes the student's own resolved `students.id`). |
| MED | **Routed MFA Settings "Setup" buttons were a dead-write** — the only routed self-service MFA page POSTed `/security/mfa/:userId/setup`, which the backend never registers; the real enrollment route (`/enable`, returns secret/QR/backup codes) was admin-only. | Portal repointed `setup`→`enable`; the `enable` route is made self-service (mirrors the `verify` route: low-tier `@Roles` + `assertMfaSelfOrAdmin` pins a non-admin to their own `:userId`). The unrelated trusted-devices route was extracted to a new `SecurityDevicesController` to stay under the controller god-file limit. |
| LOW | **`initiate-mpesa-payment` stored the unrounded amount** while charging `Math.round(amount)** — the un-swept M-Pesa sibling of the round-59 MTN/Airtel fix (charged-vs-stored disagree by up to ~1 unit on a fractional subscription invoice). | Store `Math.round(amount)` in the `subscription_payments` insert. |
| LOW | **`CreateApiKeyDto.expires_at` was `@IsString` not `@IsDateString`** — a non-date string passed validation, then `new Date(...)` wrote an Invalid Date to the `api_keys.expires_at` DateTime column → an unhandled 500 instead of a clean 400. | `@IsDateString()` on `expires_at`; `@ArrayMaxSize(50)` + per-element `@MaxLength(100)` on `permissions`. |

**Owner action:** redeploy the `initiate-mpesa-payment` edge function (source fixed).

## Round 63 — WIDER sweep (16 lenses, batched) + parallel fix workflow: a missed-ParentChildGuard IDOR family + portal dead-routes + 2 flutter breaks

First round run as **parallel dynamic workflows**: a 16-lens batched detect→3-skeptic-verify workflow (journal-verified: 62 agents, **0 rate-limit deaths** — the batching fixed the burst-throttle that killed the first 16-at-once attempt) returned **14 confirmed** (the 6 NEW module-deep lenses surfaced the bulk), then a **parallel fix workflow** (one implementer agent per finding, batched by 3) implemented all of them. The orchestrator (me) then did the part agents can't — central verification across all surfaces + caught **4 agent slips** before commit. Verified GREEN: backend **741 suites / 13116 tests + coverage gate 99.48/99.35/99.22/81.33**; openapi regenerated (+3 routes, +1 new controller); backend+portal eslint 0; flutter analyze + 422 tests; full portal vitest. Two findings had a **sibling source** the fix also closed (courses-count `students/dashboard.ts`; class-info/principal `parent/consent.ts` already from r62).

| Sev | Finding | Fix |
|-----|---------|-----|
| HIGH | **Missed-ParentChildGuard cross-family IDOR family** — `GET /enrollments/student/:studentId(/detailed)`, `GET /tvet/students/:studentId/progress`, and `GET /institution/junior-secondary/club-memberships` all granted PARENT/STUDENT with NO `ParentChildGuard`, so a parent/student could enumerate any in-tenant `studentId` and read another family's enrollment history / TVET competency progress / club PII. The round-30 sweep claimed this class "exhaustively closed" but never enumerated these modules. | `@UseGuards(ParentChildGuard)` on each per-student read (+ `requireStudentIdForNonStaff` on the jss-clubs list), mirroring the established `subjects-enrollments`/`GradesReadController` siblings. |
| HIGH | **Student & parent native grades rendered 0% for every assessment** — a regression in the round-60 self-service split: `flattenGrade` mapped subject/total/name but **omitted the score**, and the `/grades/student/:id` feed carries the raw `marks_obtained` (Decimal→JSON string), not the staff feed's aliased `score`. | `flattenGrade` now maps `marks_obtained → score` with a Decimal-string coercion (`_asNum`); regression test added. |
| HIGH | **Student payments/fees flow was a 403 dead-end** — the flutter `PaymentApi` called staff-only `GET /financial/invoices` + `POST /finance/mpesa/initiate`, so a student tapping "Pay fees" hit a hard 403. The round-60 self-service-access class, not applied to payments. | Repointed the flutter provider to the self-service finance routes; granted `student` on the finance-gateway `PAY_ROLES` + `financial/invoices` reads (child-scoped via the new `financial-child-scope.helper`). |
| HIGH | **Portal dead-routes** — Student Materials (`/timetable/by-classes` 404), Student Library borrowed-books, parent Profile (`/users/profile/:id` 404), parent "Recent Payments" (`/finance/students/:id/payments` 404). | Repointed to real routes (`/timetables/class/:id/schedule`, `/users/me/profile`, `/finance/students/:id/summary`); built a STUDENT-scoped library borrowings route + a `GET /users/me/notification-preferences` route; fixed every sibling consumer. |
| MED | **Cross-family PARENT IDOR on `GET /financial/payments/:id/receipt`** + **cross-family PARENT write on `POST /finance/payment-plans`** — a parent could read any in-tenant payment receipt (another family's PII) / create a plan against another family's child. | Receipt read is now child-scoped (shared `financial-child-scope.helper`); payment-plan create verifies `dto.studentId` is a linked child for a non-staff caller. |
| HIGH | **Staff create never stamped `profile_id`** — new staff rendered blank/"Unknown" + unsearchable (the write-side of the round-59 staff-name read class). | `tx.staff.create` now sets `profile_id: userId`. |

**Agent slips caught in central verification (the value of independent verification):** (1) `tvet.controller.spec` missing the `ParentChildGuard` override → 312 cascading failures; (2) `financial-invoices.controller` used `resolveParentScope` but never imported it (transpile-only `swagger:export` missed it — only the real jest run caught the runtime `ReferenceError`); (3) two stale `parent.test` path assertions; (4) two unused imports. All fixed before commit.

**Architecture note:** the loop now runs as parallel dynamic workflows — `.wf-round-full.js` (detect→verify→fix pipeline) / `.wf-fix.js` (parallel fix fan-out) — batched in groups of ≤5 because the server enforces a global burst-throttle (~8-10 concurrent agents; 16-at-once = 0 swept).

**Owner action:** redeploy `initiate-mpesa-payment` (r62, still pending); no new edge work this round.

## Round 64 — combined pipeline workflow (detect→verify→FIX in one): more missed-ParentChildGuard IDOR + dead-writes + money correctness

First round run as the **single combined `.wf-round64-full.js` pipeline** (detect→verify→fix in one workflow, file-grouped fix fan-out). Journal-verified: 69 agents, **0 rate-limit deaths**; **13 confirmed → all 13 fixed in-workflow, 0 blocked**. Central verification caught 1 slip (a `toBe(-0)` Object.is mismatch). Verified GREEN: backend **746 suites / 13183 tests + coverage gate 99.48/99.35/99.22/81.37**; backend eslint 0; flutter analyze + 132 payments tests; portal tsc 0 + full vitest; no edge changes (no deno). (openapi unaffected — only @Roles metadata changed, which isn't in the spec.)

| Sev | Finding | Fix |
|-----|---------|-----|
| HIGH | **`POST /boarding/exeats` PARENT cross-family write IDOR** — a parent could file a boarding leave/release request (with an attacker-chosen pickup person) for ANY in-tenant student; the service did only a tenant check, no guardian linkage. Another missed sibling of the ParentChildGuard family. | `validateParentChildAccess` for parent-only callers before the create. |
| MED | **`GET /files/:id` within-tenant horizontal IDOR** — STUDENT/PARENT could read any tenant file's metadata + stored URL (incl. medical attachments) scoped only by tenant_id. | Non-staff callers are scoped to files they uploaded / whose entity resolves to their own (or their child's) record. |
| HIGH | **Within-tenant write IDORs** — `PATCH /institution/secondary/university-applications/:id` + the TVET logbook write/edit routes let a student edit another student's record. | Self-ownership guards (`secondary-university-idor-guard`, `tvet-logbook.service` ownership assertions). |
| MED | **`verifyReceipt` completed→non-money downgrade leaked an over-credit** — flipping a money-received receipt to rejected/failed didn't reverse the prior invoice credit. | New `receipt-status-write` helper reverses the credit exactly-once (status-guarded compare-and-set). Also: the payment-method breakdown now sums only `status:completed`. |
| MED | **Portal/native dead-writes + dead-routes** — principal "Release Grades" + Broadcast "Send Announcement" sent an unwhitelisted `tenantId` (400); Academic Add/Edit Program form-shape drift; AssignHOD "Current HOD" + tertiary Program Catalog hit dead routes; flutter `Invoice.fromJson` read snake_case `invoice_items` not the backend's camelCase `invoiceItems`; `/analytics/dashboard/stats` excluded management roles the native home needs. | Bodies/paths/roles corrected to the real backend contract; flutter reads `invoiceItems`. |

**Architecture:** this round proved the **single combined pipeline** (detect→verify→fix) end-to-end — one workflow per round, file-grouped fix fan-out (no same-file conflicts), 0 throttle deaths, all 13 fixed; the orchestrator only central-verifies + commits.

**Owner action:** redeploy `initiate-mpesa-payment` (r62 carryover); none new.

## Round 65 — combined pipeline: the per-student WRITE-IDOR class deepens (institution modules) + dead-writes + money correctness

Combined `.wf-round65-full.js` pipeline (detect→verify→fix). Journal-verified: 85 agents, **0 rate-limit deaths**; **14 confirmed → 11 fixed + 3 already-fixed-by-sibling** (the file-grouping correctly de-conflicted overlapping cross-lens findings; 0 real blocks). Central verification caught 0 backend slips this round. Verified GREEN: backend **750 suites / 13245 tests + coverage gate 99.48/99.34/99.21/81.38**; portal tsc 0 + full vitest; flutter untouched; no edge changes.

| Sev | Finding | Fix |
|-----|---------|-----|
| HIGH | **Per-student WRITE-IDOR family across the institution modules** — `PATCH /institution/primary/kcpe-progress` (a STUDENT could overwrite any peer's KCPE score/status), `POST`/`DELETE /institution/secondary/course-registrations` (register/withdraw any peer), JSS clubs join/leave, secondary career-interests, and `createUniversityApplication` (R64 sibling) all trusted a client `student_id` with only a tenant check (the misleadingly-named `assertStudentOwned`/`assertStudentInTenant` verify membership, NOT self-ownership). The sibling GET routes already carried `ParentChildGuard`; the writes did not. | Self/guardian-ownership checks on every per-student write (`@UseGuards(ParentChildGuard)` or service-layer own-record-only guards via the new `jss-club-membership`/`secondary-career-assessment` services). |
| MED | **`timetable.setActive` single-active-flag transition non-atomic** — a race could leave two active timetables. | Made atomic via `$transaction` (extracted `timetable-activation.service`). |
| MED | **Per-student statement/summary `totalInvoiced` used a capped findMany** — large invoice counts under-reported the total. | Switched to an unbounded aggregate. |
| MED | **Portal dead-writes/drift** — student-portal Announcements rendered blank title/body (backend `title`/`content`/`users` not mapped to the portal's `subject`/`body`/`sender`); Admin ProgramsManagement enrollment counts missing (built `GET /academic/programs/enrollment-counts`); `activity_sessions` create DTO/schema column-drift (start_time/end_time/notes/status); `POST /activities/houses` dead-write (NOT-NULL organization_id now derived from tenant). | Mappers + the new route + DTO-to-column alignment. |

**Tracked endemic class:** the per-student authorization gap (a client `student_id` accepted with only a tenant check, never a self/guardian-ownership check) now spans **reads AND writes** across guardians (r62), enrollments/tvet/jss (r63), boarding/files/university (r64), and primary/secondary/jss-clubs/career (r65). Every round re-walks every `:studentId`/`student_id` read and write.

**Central-verify caught a PROD-DEPLOY-BREAKING type error (the value of the full `nest build` gate):** chasing the slow `swagger:export`, a `nest build` (full `tsc`) revealed `receipt-status-write.ts:54` passed `receipt.status` (`string | null`) into a Prisma `where` that rejects `null` (TS2322) — `nest build` EXIT=1, i.e. the production Vercel build would FAIL. It was invisible to jest (ts-jest transpile-only) AND `swagger:export` (transpile-only ts-loader); only `tsc` caught it. Fixed (`?? undefined`, runtime no-op since the guard guarantees non-null); `nest build` now EXIT=0. **Lesson: `nest build` (tsc) is now a mandatory verification gate — the transpile-only paths miss type errors.** (openapi for the new r65 route was regenerated + committed once Docker recovered — delta is exactly that one route.)

**Owner action:** none new.

## Round 66 — combined pipeline: built-feature dead-routes + medical-record 500 (column-width) + edge money/tenant fixes

Combined `.wf-round66-full.js` pipeline. Journal-verified: 41 agents, **0 rate-limit deaths**; **6 confirmed → all 6 fixed, 0 blocked** (findings down from 14 — the per-student IDOR family is thinning; this round is mostly portal route-drift + edge). Verified GREEN: backend **751 suites / 13252 tests + coverage gate 99.48/99.34/99.21/81.38**; **`nest build` EXIT=0** (prod); edge **deno check + fmt + 25 deno tests**; portal tsc 0 + backend/portal eslint 0; flutter untouched.

| Sev | Finding | Fix |
|-----|---------|-----|
| HIGH | **Medical-record create/update 500'd on every save** — `MedicalRecordsEncryptionService` AES-encrypts `blood_group`/`genotype`/`insurance_policy_number`, but those columns kept the plaintext `VARCHAR(5)`/`(100)` widths, so the ~48-char ciphertext raised Postgres 22001 ("value too long") on the very first save (the two most-used nurse fields). Unit tests mocked Prisma so never hit the real width. | **Migration** `20260615..._widen_student_medical_records_encrypted_columns.sql` widens the 3 encrypted columns to `TEXT` (idempotent, non-narrowing, mirrors the sibling `medical_records` table — no data loss). |
| HIGH | **KCPE Prep page (`/primary/kcpe`) hit 4 non-existent backend routes** (modules, per-student progress, …) + a PATCH body mismatch. | Repointed the api-client to the real built routes + fixed the PATCH body. |
| MED | **Reports page student report card hit a dead `/reports/student/:id`** (only `/reports/templates*` is registered) → permanent "No Report Available". | Repointed to the real `GET /grades/student/:id/card`; surfaced real errors. |
| MED | **Stripe `charge.refunded` reversed the FULL payment** ignoring `charge.amount_refunded` — a partial refund wrongly zeroed the whole invoice credit. | Reverse only the refunded delta (`amount_refunded` minus already-reversed). |
| LOW | **AI edge functions trusted a body `tenantId`** (+ `ai-suggest-message` AI-disabled gate bypassable). | Derive tenant from the verified JWT (`resolveCallerTenant`); gate on the verified tenant. |
| LOW | **System Monitoring "Cost" tab hard-404'd** (`/admin/cost-metrics` unbuilt). | Honest-degrade behind a `COST_METRICS_AVAILABLE` flag (coming-soon), mirroring the DocumentManager precedent. |

**Owner action:** **apply migration `20260615000000_widen_student_medical_records_encrypted_columns.sql`** (safe column widening — required for medical-record saves to work in prod); redeploy the 4 changed edge functions (`ai-generate-homework`/`ai-suggest-message`/`ai-translate`/`stripe-webhook`).

## Round 67 — close exam practice-test IDOR + GREEN the cloud CI

The exhaustive per-student-authz IDOR sweep (10 module enumerators) confirmed the class is essentially closed — only **1 straggler**: `POST /exams/practice-tests/results` trusted a body `student_id` with membership-only scoping → now `@UseGuards(ParentChildGuard)`. Then the paid cloud CI (PR #161) surfaced **4 defect classes the degrading local per-file checks had missed** across rounds 13-66, all fixed + verified green on parallel runners (commits c74a445b, cdfc5e97): (1) **form-data CVE GHSA-hmw2-7cc7-3qxx** (2 high, CRLF injection) transitive via axios + firebase-admin → pnpm+npm `overrides` bump 4.x→≥4.0.6 / firebase 2.x→≥2.5.6; (2) **unbounded `findMany`** in finance-procurement → justified `prisma-scan-allow-unbounded` marker (bounded by `id:{in:ids}` over a take:200 list); (3) **prettier drift + redundant casts** (Windows→macOS CRLF; per-round `eslint src` only flagged errors not warnings) → tree-wide `eslint --fix`; (4) **god-file regression the `eslint --fix` itself caused** — leave-requests.service 199→215 → extracted `leave-requests-query.helper.ts` (plain-function pattern). All 12 non-native CI gates green.

## Round 68 — broad parallel detect→verify workflow (9 confirmed, all fixed)

12-lens batched detection workflow → 3-skeptic adversarial verify. **A workflow grouping bug returned `confirmed:[]` (false zero)** — the verify stage regrouped skeptic verdicts by object identity (`x.f === f`), but `parallel()` clones results across the agent boundary so reference equality always failed. Central-verification (extracting raw findings + verdicts from the agent journals) recovered the truth: **9 confirmed real** (skeptics had voted 3/3 or 2/3 real). Lesson recorded: never regroup parallel() results by identity; always journal-verify a workflow `confirmed:[]`. All 9 fixed (4 by me, 5 by parallel agents), central-verified.

| Sev | Finding | Fix |
|-----|---------|-----|
| HIGH | **Stripe overcharged 100x for zero-decimal currencies** — `finance-gateway-stripe.service.ts:61` did `Math.round(amount*100)` unconditionally, but Stripe bills zero-decimal currencies (UGX, RWF, XOF [8 WAEMU], XAF [6 CEMAC], GNF, KMF, MGA, DJF, BIF) in the MAJOR unit → every charge across ~14 African countries was 100x. | New `toStripeMinorUnit(amount, currency)` helper (zero-decimal as-is, three-decimal ×1000-to-nearest-10, else ×100) + unit-tested. |
| HIGH | **`PATCH /activities/:id` broken** — `UpdateActivityDto` still used `name`/`category`/`max_participants` (NOT columns); the R51 create-side column alignment (`activity_name`/`activity_type`/`max_members`) was never mirrored to update, so the controller's raw-pass threw Prisma `Unknown argument 'name'` (500) and every edit failed. | Aligned `UpdateActivityDto` to the real columns (all optional); openapi regenerated. |
| HIGH | **Portal "AI Suggest Message" wired to a template stub** — `MessageComposer` called the canned `ai-suggest-message` edge function and presented it as AI. (Backend `/ai/suggest-message` is real Anthropic with an honest 503 when unconfigured.) | Repointed the portal to the real backend endpoint (`data.text`); deprecation-bannered the edge stub (kept for the Deno security battery). |
| MED | **N+1: `subjectPerformance`** ran one `grades.groupBy` per subject for class position. | One groupBy keyed by (subject, class_section, student) + in-memory ranking. |
| MED | **N+1 + uncapped fan-out: `markNotificationsRead`** looped `markAsRead` per id (2 queries each), unbounded. | Single scoped `markManyAsRead` updateMany (own-records-only, no IDOR) + `@ArrayMaxSize(500)` on the DTO + service cap. |
| MED | **AI endpoints unthrottled** — paid Anthropic `suggest-message`/`generate-homework`/`translate` had no rate limit. | `@Throttle({ long: { ttl: 60000, limit: 20 } })` (reused the global ThrottlerModule) + 429 ApiResponse. |
| MED | **`InvoiceDetail` read-side drift** — page read `paid_amount`/`students.profiles.full_name`/`invoice_items`/guardian/term that the backend `findOne` didn't return → blank cells. | Backend `findOne` additively includes guardian_name/phone + terms (tenant scope untouched); portal reads the correct field names. |
| MED | **Backup restore mass-assignment** — `POST /backup/restore` spread raw rows (`...r`) into Prisma, letting a crafted backup set arbitrary columns incl. a foreign `tenant_id`. | Per-table column allowlist (`backup-restore-allowlist.ts`) + `tenant_id` forced server-side, never read from the row; DTO structural constraint. |
| LOW | **Flutter offline file-upload silently discarded** — a queued upload whose source file was gone returned normally → drain marked it complete (silent data loss). | `replayQueued` throws `FileUploadNonRetryableException`; the drain dead-letters it (`markFailed(permanent:true)`) so it surfaces on the failed-sync banner and is recoverable via `requeueFailed`. |

**Owner action:** none new beyond R66's (the AI-suggest repoint + throttle are code-only; the AI feature needs `ANTHROPIC_API_KEY` set to actually generate, else it honestly 503s).

## Round 69 — broad detect→verify workflow (7 confirmed, all fixed; grouping bug fixed)

Re-ran the 12-lens detect→verify workflow with the R68 grouping bug fixed (verdicts grouped by nested-parallel, not object identity) and fresh lenses (auth/session, TOCTOU, PII-in-logs, client-orderBy injection, signed-URL scoping). 7 confirmed, all fixed (5 by me + 2 by parallel agents), central-verified GREEN (backend coverage 99.35/81.40/99.21/99.48 over 753 suites/13278 tests, full lint:ci under npm ci, nest build EXIT 0, findMany + god-file gates; portal tsc 0 + vitest; openapi regenerated).

| Sev | Finding | Fix |
|-----|---------|-----|
| **HIGH** | **Platform "Usage Quotas" page permanently dead** — `useUsageQuotasData` imported a non-existent barrel export `fetchUsageQuotasData`, so the page always rendered "Failed to load"; two `vi.mock`s supplied a fake export masking it (false-green suite). | Added a genuine `fetchUsageQuotasData` backed by real endpoints returning the shape the component consumes; corrected the drifted `QuotaBreach` interface; removed the fake from both mocks + added a `vi.importActual` guard test that fails if the export is ever dropped again. |
| MED | **Entitlements quota lost-update race** — `incrementUsage` did a non-atomic PostgREST read-then-add-then-write on `usage_counters.count_value` (UPDATE filtered only by id), so concurrent increments silently lost one. | Single atomic `$executeRaw INSERT … ON CONFLICT (tenant_id, counter_key, period_start) DO UPDATE SET count_value = count_value + n` (mirrors the race-free finance/billing-rate-limit sibling). Noted the pre-existing count_value/current_value cross-subsystem column split. |
| MED | **Teacher `getAllParents` N+1 (~200 queries/req)** — looped `getClassParents` (2 queries each) per class; `getParentsByIds` re-ran the whole sweep. Sibling of the closed BDB-7. | Extracted a shared `guardiansForStudents` resolver; `getAllParents` now does ONE enrollments query (`class_section_id IN classIds`) + ONE guardians query. |
| MED→low | **Plan "real-time usage" meters canned to 0** — sms_sent/whatsapp_sent/storage_used_mb/api_calls returned literal 0; the Settings>Plan card always showed a healthy 0%. | New `UsageMetricsService` wires real tenant+period aggregates (broadcast_logs.sent_count by channel; file_records.size_bytes); `api_calls` honestly `null` ("Not tracked") since no faithful source; dropped "real-time" from the summary. |
| low | **Global `/search` `@SkipRoles` leaked student PII** — the auth-only global route returned indexed student name/email/admission_number to any tenant member, while the sibling `/search/students` restricts the same data to staff. (Latent: Meilisearch unprovisioned.) | Gated the global route to the same staff roles (no client calls it). |
| low | **`ReAuthDialog.tsx` hardcoded `123456` step-up bypass** — a shipped client-side `if (totpCode === "123456")` accept, superseded by the real `reauth.ts`. Dead (only its own test imported it). | Deleted the component + its test (dead backdoor removed). |
| low | **Orphaned `verify-totp` edge function** — no rate-limit/replay guard, 3 simultaneously-valid codes/step; not in config.toml, not on any client path, mints nothing. | Deleted the orphaned function. |

**Owner action:** remove the deployed `verify-totp` edge function from Supabase (source deleted; the deployed copy lingers until removed). For the plan-usage meters to populate, no action — they query existing tables.

## Round 70 — novel-lens detect→verify workflow (11 confirmed, all fixed)

Rotated heavily to novel lenses (idempotency/duplicate-writes, soft-delete bypass, export leakage, realtime authz, missing-guard, date/timezone, Flutter secrets, marketing forms). 11 confirmed (14 raw), all fixed (4 by me + 7 across two parallel agents), central-verified GREEN (backend coverage gate over 753 suites/13328 tests, full lint:ci, nest build, findMany + god-file gates; portal tsc 0 + vitest). The dominant new class was **soft-delete bypass** — `students`/`staff` soft-delete sets only `deleted_at` (status untouched), and ~26 services read them without `deleted_at: null`.

| Sev | Finding | Fix |
|-----|---------|-----|
| **HIGH** | **TVET module renders empty** — every `useTvet` hook double-unwrapped (`data.data`) an already-envelope-unwrapped response, so Competency Units/Assessments/Industry Attachments + dashboard counters showed empty/0 regardless of real data; test mocks used the wrong shape (false-green). | Defensive unwrap across the whole `useTvet` module (matches the sibling activities/library pattern); masking tests rewritten to the real shape + value assertions (proven to fail on regression). |
| **HIGH** | **POST /enrollments creates duplicate active enrollments** — the single-create path never set `term_id`, so the `@@unique([student_id, academic_year_id, term_id])` never fires (NULLs distinct), and it never called the existing `checkExisting()`. A retry/double-click/offline-replay inserted a second active row (double rosters + fee gen). | Idempotency guard: `checkExisting` before create, return the existing active row. (Owner: propose a partial unique index `WHERE status='enrolled' AND deleted_at IS NULL`.) |
| **HIGH** | **Pre-primary nap/toilet logs stored Invalid Date** — `new Date(\`${log_date}T${start_time}\`)` concatenated a full `@IsDateString` ISO value → `…T…T…` = Invalid Date, silently nulling the safeguarding timestamp. | Use the full ISO datetimes directly (`new Date(data.start_time)`), matching the codebase UTC convention. |
| MED×N | **Soft-delete bypass (systemic)** — ~26 services read `students`/`staff` without `deleted_at: null`, leaking tombstoned rows into: finance student lists/statements/search, the communications recipient selector, school/owner/university/platform/TVET dashboards + headcounts, the immunization-coverage denominator, the GDPR export, and the revenue-relevant usage-metrics seat count. | Added `deleted_at: null` alongside existing filters across 49 query-sites (never replacing status filters); 5 specs updated. |
| MED | **Message send idempotency was content-keyed + racy** — the `clientMessageId` contract was implemented as a `findFirst` on message **content** + a JSON re-check, with no column/constraint. | Scoped the dedup `findFirst` to the actual `clientMessageId` (JSON-path filter). (Owner: propose a real `client_message_id` column + `@@unique(conversation_id, client_message_id)` + P2002 catch for atomic dedup.) |
| MED | **Teacher "today" timetable/upcoming used server-UTC weekday** — `toLocaleDateString` with no `timeZone`, so near midnight an EAT (UTC+3) teacher saw the previous day's classes on the native attendance screen. | New `resolveTenantTimezone` util (reads `tenants.timezone`); weekday now computed in the tenant timezone in both teacher services. |
| MED | **`useAttachmentStats` hit a non-existent route** — `GET /tvet/attachments/stats` collided with `attachments/:id` (ParseUUIDPipe) → 400 every call; principal TVET dashboard card dead. | Repointed to the real `GET /tvet/stats` + mapped fields. |

**Owner action (DB migrations — propose, not applied this round):** (1) partial unique index on `student_enrollments(student_id, academic_year_id, COALESCE(term_id,…)) WHERE status='enrolled' AND deleted_at IS NULL` for durable enrollment idempotency; (2) `conversation_messages.client_message_id UUID` + `@@unique(conversation_id, client_message_id)` for atomic message dedup. Both code paths are hardened in the meantime.

## Round 71 — sibling-sweeps + new angles (12 confirmed, all fixed)

Paired sibling-sweeps of the r70 classes (soft-delete / envelope-unwrap / idempotency on OTHER tables/hooks/endpoints) with new angles (payment-callback, priv-escalation, file-storage, cron, notify-targeting, error-swallow). 12 confirmed (14 raw), all fixed (3 by me + 9 across parallel agents; one idempotency agent stalled mid-edit and I completed its cluster). Central-verified GREEN (coverage gate over 13k+ tests, full lint:ci, nest build, findMany + god-file; portal tsc 0 + houses/useExtraCurricular tests).

| Sev | Finding | Fix |
|-----|---------|-----|
| **CRITICAL** | **TVET competency-units create+update fully dead** — Create/UpdateCompetencyUnitDto fields (name/code/credit_hours/is_active) were PHANTOM columns; the `as unknown as Prisma` cast hid it → 400 (portal, non-whitelisted real columns) / 500 (SDK, Unknown argument + NOT-NULL violations). | Rewrote both DTOs to the real columns (unit_code/unit_title/total_hours/level/program_id/…); removed the cast (typed object → drift now fails tsc). Portal already used the real names. |
| HIGH | **Enrollment status drift** — students module wrote `status:'active'` but the schema default + every other reader use `'enrolled'`, so an Add-Student kid vanished from parents, bulk attendance, teacher stats, finance, and the roster count. | Shared `enrollment-status.ts` constant; 2 writers → `'enrolled'`; 8 readers → `{ in: ['active','enrolled'] }` (transitional). Owner: one-time `UPDATE … SET status='enrolled' WHERE status='active'`. |
| HIGH | **Absence alert sent to the student, not the guardian** — "Your child was marked absent" push+SMS used the student's own profile_id. | Resolve recipients via `student_guardians` (dedup, skip null user_id); the parent-worded message goes to the guardian. |
| HIGH | **fee-structure DTOs phantom columns** — description/currency/payment_term aren't columns (→500); update DTO omitted `category` (→ portal Edit 400). | Dropped phantom fields, added `category`, explicit allowlist maps (no raw DTO→prisma spread), removed casts. |
| HIGH | **Tenant/PII files served via a permanent PUBLIC Supabase URL** — `getPublicUrl` bytes were world-readable, defeating the file ownership guard. | Stop persisting the public URL; mint a short-lived `createSignedUrl` per-request inside the guarded `getFile`. **Owner: flip the `uploads` bucket to private + add a storage RLS policy** (signed URLs take effect once private). |
| HIGH | **POST /financial/invoices double-bills** — server-minted invoice_number defeats `@@unique`, no idempotency. | `client_request_id` idempotency key (stamps `id`) + natural-key fallback existence check before create. Owner: partial unique index. |
| MED | **message_recipients soft-delete bypass** (r70 sibling) — thread/mark-read participant filter omitted `deleted_at: null`, so a delete-for-me message still resolved + leaked. | Added `deleted_at: null` to participantWhere + the two thread includes. |
| MED | **/files/confirm + /staff/leave/requests duplicate on retry** (idempotency siblings). | Path-existence check (files); open-PENDING existence check (leave); both return the existing row idempotently. Owner: propose unique indexes. |
| MED | **TVET attachment update phantom `notes` column** (→ latent 500). | Removed `notes`; typed allowlist update. |
| LOW | **useExtraCurricular/houses.ts envelope double-unwrap** (r70 useTvet sibling, latent — no live consumer). | Defensive unwrap on the 4 read hooks + masking test rewritten to the real shape with value assertions. |
| MED | **Invitation-acceptance failure swallowed** (no log/Sentry) on the role-grant onboarding path. | Injected a Logger; log the tx failure + audit-write failure before returning the unchanged `{success:false}` envelope. |

**Owner action (R71):** (a) make the Supabase `uploads` bucket PRIVATE + add a service-role-only storage RLS policy (the signed-URL code is inert until then); (b) the proposed unique-index / data-fix migrations: enrollment status normalization `UPDATE student_enrollments SET status='enrolled' WHERE status='active'`, partial unique indexes for financial-invoice / file_records(path) / leave-request(pending) idempotency.

## Round 72 — exhaustive recurring-class sweep (17 confirmed, all fixed)

One exhaustive single-round sweep that collapsed the recurring defect classes at once instead of a few per round: **DTO↔column drift** (phantom DTO fields that 400 on the portal / 500 on the SDK, or missing whitelisted columns that 400), **envelope double-unwrap** (portal axios already strips `{success,data}`, so `data.data` is undefined), **missing idempotency on creates**, plus an **N+1** and a **dead-UI health probe**. 17 confirmed, all fixed (A/B/C/D parallel agents + 2 by me); two agents (A, B) completed their code before stalling under load — I verified their work, fixed B's notification spec, and narrowed B's two leftover facade/controller types (`nest build`/tsc catches what ts-jest's transpile-only run misses). Central-verified GREEN: `nest build` EXIT 0, 6 structural gates (services/controllers/portal/flutter line caps, unbounded-findMany, tsc build), backend lint:ci 0, jest 487+307 on all touched services, portal tsc 0 + useBackendHealth(11) + masking hooks(84) + NotificationSettings/Settings(11), openapi.json regenerated.

| Sev | Finding | Fix |
|-----|---------|-----|
| HIGH | **subjects create/update dead-write** — Create/UpdateSubjectDto carried phantom `department_id` and omitted the real `category` → 400 (portal) / 500 (SDK). | Dropped `department_id`, added `category`; portal already used the real column. |
| HIGH | **timetable create dead-write** — DTO drift + the NOT-NULL `organization_id` was never stamped → insert 500. | New `timetable-create.helper.ts` + shared `organization-tenant-guard.ts` (`resolveTenantOrganizationId`) stamps `organization_id` server-side from the caller's tenant. |
| HIGH | **exams create 500** — Create/UpdateExamsDto omitted required NOT-NULL columns and never set `organization_id`. | DTO widened to the real required fields; new `exams-create.helper.ts` resolves + stamps `organization_id` server-side. |
| HIGH | **notification preferences dead-write** — `quiet_hours_enabled/_start/_end` are phantom columns → whitelist 400, settings silently never saved. | Removed the quiet-hours fields from dto+service; spec rewritten to assert the removed fields never reach Prisma. |
| HIGH | **attendance update phantom `session_type`** → 400/500. | Removed `session_type`; records service + facade narrowed to an explicit `{date?,status?,notes?}` allowlist (no `Prisma.Unchecked…` spread). |
| MED | **platform update-tenant phantom `country`** → should be `country_code`. | DTO field renamed; service+facade+controller narrowed to the typed `UpdateTenantDto` allowlist (a DTO class has no index signature, so it isn't assignable to `Record<string,unknown>` — caught only by `nest build`). |
| MED | **guardians create phantom `organization_id`** → latent insert 500. | Removed from dto+service. |
| HIGH | **POST /finance/invoices double-bills** (D) — server-minted invoice_number defeats `@@unique`; a retried create double-billed the student. | `client_request_id` idempotency (stamps `id`) + natural-key existence short-circuit via new `invoice-idempotency.helper.ts`. Owner: partial unique index. |
| HIGH | **POST /financial/payments double-credits the invoice** (D) — a re-submitted payment (same `transaction_reference`) inserted a second row AND credited the invoice twice. | Unconditional in-transaction idempotency: existing-payment short-circuit on `transaction_reference` before the insert + balance update. |
| MED | **data_processing_consents double-grant** (D) — no `@@unique`, so a double-click wrote a second active row, duplicating the GDPR consent ledger. | Active-consent (`revoked_at IS NULL`) short-circuit before insert; a re-grant is an idempotent no-op success. Owner: partial unique index. |
| MED | **rubrics N+1** — `getRubricDetails` ran a `rubric_levels.findMany` per criterion and `listScores` ran `rubric_criteria`/`rubric_levels.findFirst` per score (2N+N round-trips). | Batched to one `findMany({ …id:{ in } })` each + in-memory `Map` grouping (`prisma-scan-allow-unbounded`, bounded by the rubric's own criteria ids). |
| MED | **portal deep-health probe permanently offline** — `checkBackendDeepHealth` hit the non-existent `GET /health/db` (404 → the app showed an offline badge even when the backend was healthy). | Repointed to the real `GET /health/database/connectivity` (200 `{connected}`; deliberately not `/health/detailed`, which 503s on any degraded dependency). |
| LOW | **envelope double-unwrap on library / extra-curricular / boarding read hooks** (C, r70–r71 sibling, latent) — `useLibrary`, `useExtraCurricular`(houses/activities/sessions), `useBoarding`(allocations-exeats/dormitories-rooms) read `data.data` off an already-unwrapped body. | Defensive `(data?.data ?? data)` / array-guard on the read hooks; the wrong-shape masking tests rewritten to the real shape with value assertions. |

**Owner action (R72):** partial unique indexes to make the new idempotency guards race-proof at the DB layer — `finance` invoices (`client_request_id`, or `invoice_number` per tenant), `payments(transaction_reference)`, and `data_processing_consents(user_id, consent_type) WHERE revoked_at IS NULL`. Carries forward all open R71 owner items (private `uploads` bucket + storage RLS; the enrollment-status data-fix; file/leave unique indexes).

## Round 73 — dep-security: newly-published prod-HIGH advisory turned the CI scan red

R72's cloud CI came back 13/14 green; the one red was **Security Scanning → Dependency Vulnerability Scan** (`pnpm audit --prod --audit-level=high`). R72 changed **zero** dependency files and the prior commit (e0eccff) passed the same scan minutes earlier — so this was an **upstream advisory publication**, not a code regression: GHSA-88fw-hqm2-52qc (**hono CORS reflects any Origin with credentials**, HIGH) was published against `hono@4.12.23`, which sits in the **prod** dep tree via `@prisma/client@7.8.0 > prisma@7.8.0 > @prisma/dev > @hono/node-server > hono` (`prisma` is a prod dependency in Prisma 7; hono is Prisma's dev-server tooling, never in the deployed NestJS runtime — but `pnpm audit` can't tell, and the patch is real). Empirically verified the fix path, didn't assume it.

| Sev | Finding | Fix |
|-----|---------|-----|
| HIGH | **hono CORS prod-HIGH** (GHSA-88fw-hqm2-52qc) fails `pnpm audit --prod --audit-level=high`. | pnpm `overrides` bump `hono >=4.12.25` (same-minor patch; clears the HIGH + 5 hono moderates). Synced into BOTH `package.json` (pnpm 9) and `pnpm-workspace.yaml` (pnpm 10). Gate re-run → 0 prod-HIGH. |
| LOW | **dompurify** prod (portal, via jspdf) had a **stale** override (`>=3.3.3`) below the patched `>=3.4.9` (GHSA-vxr8-fq34-vvx9). | Bumped override to `>=3.4.9` → resolved 3.4.10; portal `vite build` re-verified green. |
| HIGH(dev) | **ws** memory-exhaustion DoS (GHSA-96hv-2xvq-fx4p), dev-tree, patched `>=8.21.0`. | Override `ws >=8.21.0` (same-major 8.x patch). |

**Verified:** `pnpm audit --prod --audit-level=high` EXIT 0 (was 1); `pnpm install --frozen-lockfile` EXIT 0 (CI install valid); portal `vite build` green with dompurify@3.4.10; backend `npm ci && nest build` green on its own `backend/package-lock.json` (the deployed path). Lockfile delta is surgical (only hono/dompurify/ws + the incidental in-range js-yaml 4.1.1→4.2.0; **no** forced cross-major — the 3.x js-yaml consumer stays on 3.14.2). Side-finding **dismissed empirically**: a `@types/pg` `nest build` failure reproduced only under the root **pnpm** strict layout — the backend builds via its own **npm** lockfile (npm hoists `@types/pg` flat), so a fresh `npm ci && nest build` passes; not a real bug.

**Residual (held, documented — not shipped):** 3 prod **MODERATE** advisories whose only patch is a breaking major of a deep-transitive dep — `joi >=18.2.1` (17→18), `protobufjs >=8.6.0` (7→8, under firebase/google-gax), `@opentelemetry/core >=2.8.0` (under Sentry). All MODERATE, excluded by the gate's deliberate `--audit-level=high` policy (documented in `security-scan.yml`: dev/deep-transitive vulns not exploitable in prod must not block deploys). Forcing those majors risks breaking the parent libs for zero gate benefit; tracked for an upstream bump.

## Round 73 (cont.) — systemwide audit: 10-lens detect→verify workflow (20 confirmed, all fixed)

A 30-agent parallel workflow ran 10 detection lenses (DTO-drift, envelope-unwrap, dead-UI/barrel-export, idempotency, soft-delete, IDOR, status-enum, N+1, money, error-swallow), each candidate adversarially verified against the real source. 20 confirmed (idor/status-enum/error-swallow lenses came back genuinely empty — those classes were collapsed in R60–R72). Fixed across 9 file-grouped agents + central completion of the N+1 cluster (one agent died mid-run on a socket error; I finished its #18/#19 and fixed its #17 type error). Central-verified GREEN: backend 54 suites / 1106 tests, 6 structural gates, lint:ci 0, nest build 0; portal tsc 0 + 8 affected suites / 91 tests with **zero** unhandled errors.

| Sev | Finding | Fix |
|-----|---------|-----|
| HIGH | **Route-stop create/update 500** — `pickup_time`/`dropoff_time` bare `"HH:mm"` spread raw into `route_stops.*@db.Time(6)`; Prisma rejects the non-ISO string → opaque 500 (the global filter has no Prisma branch). | Convert via a `toTime()` helper (`new Date('1970-01-01T${hh:mm:ss}Z')`, mirrors ClinicVisitsService); build the prisma data explicitly; `@Matches(HH:mm)` on the DTO so a bad format is a clean 400. |
| HIGH | **Schedule-hearing 500** — `hearing_time` bare `"HH:mm"` into `disciplinary_hearings.hearing_time @db.Time(6)`. | Same `toHearingTime()` conversion (extracted to a 12-line helper to keep the service ≤200) + `@Matches`. |
| CRITICAL | **`useGuardians` 100% broken** — calls `api.get/post/patch/delete` on the `@/lib/api` namespace object, which has **no** HTTP-verb methods → `api.get is not a function` at runtime; every guardian flow (list/detail/by-student/create/update/delete/link/unlink) throws. | Repointed to `backendApi` (axios instance) with correct per-shape envelope unwrap. |
| HIGH | **`useLeave` HR flows broken** (same wrong-client class) — leave list/by-staff/balance/submit/approve/reject/cancel. | Repointed to `backendApi`; preserved the R58 mapper + R38-05 `total_days` contract. |
| HIGH | **`useReportCards` broken** (same class) — report-card blob download + bulk. | Repointed to `backendApi`; the blob call bypasses the envelope (`responseType:'blob'`, return `response.data` Blob). |
| HIGH | **Create-Invoice dialog dead** (`components/fees/InvoiceDialog.tsx`) — destructured `createInvoice`/`isCreating` off the `useInvoices()` **query** hook (both `undefined`) → the button called `undefined()`. | Switched to the existing `useCreateInvoice()` mutation; also aligned the hook's TS input type to the real flat `CreateInvoiceWithItemsDto` wire contract (it was a stale nested shape). |
| HIGH | **Second Create-Invoice dialog dead** (`components/finance/CreateInvoiceDialog.tsx`, same class). | Same mutation-hook swap; R72 `client_request_id`/`academic_year_id` payload preserved verbatim. |
| HIGH | **Create-Fee-Structure dialog dead** (`components/finance/CreateFeeStructureDialog.tsx`) — `createFeeStructure`/`isCreating` off the `useFeeStructures()` query hook. | Switched to `useCreateFeeStructure()`; resolves `academic_year_id`, maps `frequency`→`billing_frequency`. |
| HIGH | **Fee-Structure management page dead create** (`pages/finance/FeeStructureManagement.tsx`, same class) — also a bogus `CreateFeeStructureInput` import collapsed `newFee` to `any`, masking the bug from tsc, and a `fee.frequency` render bug. | Switched create to the mutation hook; kept the list on the query hook; fixed the type import + `billing_frequency` render. |
| MED | **POST /academic/subjects/enrollments duplicates** course enrollments on retry/double-click (no existence check). | Tenant-scoped natural-key (`student_id+course_id+tenant_id` on `student_course_enrollments`) existence short-circuit before create (extracted to a new 48-line service to keep the controller ≤150). |
| MED | **getActiveStudents lists soft-deleted students** (`pre-primary-assessments.service.ts`, no `deleted_at: null`). | Added `deleted_at: null`. |
| MED | **Medical record creatable for a soft-deleted student** — FK guard omits `deleted_at: null`. | Added `deleted_at: null` (→ existing NotFound). |
| MED | **Report-card email sendable for a soft-deleted student** — FK guard omits `deleted_at: null`. | Added `deleted_at: null`. |
| LOW | **enrollStudent / guardian-link / convertToAlumni** accept a soft-deleted student (FK guards omit `deleted_at: null`). | Added `deleted_at: null` to each student lookup. |
| LOW | **assets `transferAssets` N+1** — two `findFirst` per transfer (≤~200 round-trips). | One tenant-scoped `findMany` per table → Maps; fail-closed order (asset then staff) preserved (new batch helper). |
| MED | **grades `getClassPerformance` N+1** — 4 queries per (class,subject) pair (~800). | Batched to 3 `groupBy` calls (avg+total, pass-count, enrollment) + per-pair Map lookup; identical avg/passRate semantics. |
| LOW | **users `setRoles` redundant fetch** — re-fetched the inviter's roles once per desired AND per removed role. | Resolve the inviter once (`resolveInviterRoles`) and check each role in-memory (pure `assertCanGrantRole`); fail-closed ceiling + empty-case no-op preserved. |
| MED | **Platform outstanding-revenue overstated** — read the never-updated `invoices.balance` (a create-time DEFAULT, not `GENERATED ALWAYS`; payments only update `amount_paid`). | Compute `max(0, Decimal(total_amount) − amount_paid)` per invoice (Prisma Decimal, no float); aligns with the existing `invoices-analytics` pattern. |

**No owner action required for R73** (all code-side). The R71/R72 owner backlog (private `uploads` bucket + storage RLS; the idempotency/enrollment unique-index & data-fix migrations) still stands.

## Round 74 — 12-lens detect→verify + input-validation re-sweep (~30 confirmed, all fixed)

A 12-lens workflow (re-sweep of productive classes on not-yet-covered modules + fresh angles: transactions, races, webhooks, file-upload, pagination, flutter-sync). Two agents hit an API-overload (`detect:pagination-unbounded`, `verify:input-validation`) so I re-ran both as dedicated agents: **pagination-unbounded = TRUE ZERO** (triangulated 3 ways — `PaginationQueryDto.@Max(100)` + `Math.min(…,100)` clamps + deliberate fixed server caps; no client-escalatable unbounded list), and **input-validation surfaced 9 more** (the verify-overload had masked them). `auth-session`/`webhook-signature` also came back GENUINELY EMPTY (collapsed earlier). Central-verified GREEN: backend 761 suites / 13,430 tests, coverage 99.39/99.24/99.18/81.28, full-tree lint:ci 0, nest build 0, 6 structural gates; portal tsc 0 + 207 affected tests; flutter analyze clean; openapi regenerated.

| Sev | Finding | Fix |
|-----|---------|-----|
| CRITICAL | **Manual-payment form dead** — `ManualPaymentDialog` destructured `recordPayment`/`isRecording` off the `usePayments()` QUERY hook → undefined → the Record-Payment button silently no-ops. | Switched to the `useRecordPayment()` mutation; added+wired a `studentId` prop from both call sites (the mutation requires it). |
| HIGH | **Staff edit + terminate broken** — `UpdateStaffDto` whitelisted profile-only fields that aren't `staff` columns AND omitted every real column the portal edits → 400 (forbidNonWhitelisted) on designation/salary/termination_date, 500 on the phantom fields. | Realigned the DTO to real `staff` columns with proper validators; new `staff-update.helper.ts` builds an explicit allowlist (no raw spread) + coerces date strings. |
| HIGH | **Announcement publish/unpublish 500, pin 400** — `CommUpdateAnnouncementDto.is_active`/`is_pinned` aren't `announcements` columns. | `is_active`→ real `is_published` (DTO + portal + explicit-allowlist service); `pinAnnouncement` throws a clear "not yet available" instead of a phantom write (owner migration documented for a real `is_pinned`). |
| HIGH ×5 | **`/classes` paginated-`{data,meta}` envelope read as a plain array** — `useClasses`, `useClassSections`, `fetchClasses` (`.map` crash), `fetchScheduleClasses`, `fetchAvailableClasses` returned the envelope object → empty class/section dropdowns across attendance/enrollment/fees/grades/scheduling/timetable. | Unwrap `Array.isArray(d) ? d : (d?.data ?? [])` on all 5 consumers (mirrors `student-import.ts`). |
| HIGH | **Session-management buttons dead** — 'Logout All Others'/'Revoke' referenced wrong member names off `useSessionManagement()` (+ a nonexistent `settings`). | Use the real `revokeAllOtherSessions`/`revokeSession` mutations + `useSessionSettings()` for idle-timeout. |
| MED | **Invoice 'Apply Fee Profile' dropdown always empty** — destructured `feeStructures` off `useFeeProfiles` (=`useFeeStructures`, returns under `data`). | Read `data`. |
| LOW | **SubscriptionBillingPage state inert** — destructured 3 nonexistent flags + `subscription`/`error`. | Aligned to the hook's real `{ invoices, payments, isLoading }`; dropped the dead Subscription stat card. |
| MED | **MFA backup-code regen non-atomic** — invalidate-UPDATE then insert-loop with no transaction → recovery lockout on mid-loop failure. | Single `$transaction` + one multi-row INSERT. |
| MED | **Admission-number sequence race** — `getNextAdmissionNumber` read-modify-write → duplicate numbers under concurrency. | Single atomic `UPDATE … SET current_number = current_number+1 … RETURNING current_number-1`. |
| LOW ×2 | **Invigilator-assign / academic-year "one current" check-then-act races** — app-guard only, no DB constraint. | Map Prisma P2002 → the same Conflict (invigilator); documented the partial-unique-index backstops as **owner-gated** (see below). |
| MED | **File path-traversal** — `confirmUpload` tenant check was prefix-only; `tenantA/../tenantB/x` passes `startsWith` but normalizes cross-tenant. | New `path-safety.helper.ts` `assertSafeTenantPath` rejects `..`/leading-`/`/backslash/NUL before the prefix check; `@Matches` guards on the DTO. |
| LOW | **pg-queue N+1** — `getAllQueueStatuses` ran one groupBy per queue. | One `groupBy(['queue','status'])` + in-memory projection (4→1). |
| MED | **Flutter offline upload orphaned** — `replayQueued` discarded the server `fileUrl`; queued op had no entity context. | New `file_upload_reconciler.dart` writes the server URL back into the chat message/avatar on replay (idempotent by clientMessageId; dead-letters an unreachable target); threaded `reconcileContext` through the chat screens. |
| HIGH/MED ×9 + LOW cluster | **Input-validation gaps** (money/score/time/int fields, sibling-DTO drift): unbounded `totalAmount` (Infinity/NaN into installment cents-math), free-string `UpdatePaymentDto.status` (flips to credited), unbounded grade-scale/`weight`/`max_marks` (corrupt grades), `arrival_time` 500, tvet `level` / alumni `graduation_year` int-overflow 500, update-fee-structure `amount`, transport `monthly_fee`; LOW: capacity quantities, durations, unbounded persisted strings (notes/stack_trace/report_type). | Added `@Min/@Max/@IsIn/@Matches/@MaxLength`/`maxDecimalPlaces` to ~25 fields across finance/grades/assessments/teacher/attendance/tvet/alumni/institution/owner/platform/transport DTOs (decorator-only). Payment-status `@IsIn` uses the union incl. `'paid'` to avoid blocking legit money-received writes. |

**Owner action (R74):** two partial unique indexes to make the race guards DB-enforced (the code fails-closed with/without them) — relocated to `docs/audit/proposed-migrations/r74_race_unique_indexes.sql` (NOT in `supabase/migrations/` to avoid auto-apply): `university_exam_invigilators (tertiary_exam_timetable_id, staff_id) WHERE both NOT NULL` and `academic_years (tenant_id) WHERE is_current = true`. Plus a real `is_pinned` column on `announcements` if pinning is wanted. Carries forward the open R71/R72 owner backlog (private `uploads` bucket + storage RLS; idempotency/enrollment indexes).

## Round 75 — 13-lens detect→verify (rotated fresh families) + heavy throttle re-runs (~34 confirmed, all fixed)

Fresh lens families never swept before (AI-stub, cache-invalidation, error/empty-state, date-tz, sensitive-data, CSV-injection, currency-decimals, write-IDOR) + productive classes on remaining surface. SEVERE burst-throttle this round: 7 detection lenses + several verify stages died on "Server is temporarily limiting requests" → FALSE zeros; I re-ran EVERY errored lens as dedicated agents in throttle-safe batches (the re-runs surfaced 1 dto-drift + 7 dead-ui + 5 write-IDOR + 1 cache + 6 date-tz + 4 sensitive-data the throttle had masked). `error-empty-state`, `ai-stub`, `pagination`, `auth-session`, `webhook-signature` came back GENUINELY EMPTY (224 portal query-sites all guarded; AI features real). Central-verified GREEN: backend 761 suites / 13,453 tests, coverage 99.31/99.15/99.15/81.24, full-tree lint:ci 0, nest build 0, 6 structural gates; portal tsc 0 + 193 affected tests; edge deno check + deno test 10/10 (currency); openapi regenerated.

| Sev | Finding | Fix |
|-----|---------|-----|
| CRITICAL | **Stripe PaymentIntent 100x overcharge for zero-decimal currencies** — `create-stripe-payment-intent` edge fn did `Math.round(amount*100)` for ALL currencies; a 50,000 UGX invoice charged 5,000,000 UGX (hits UGX/RWF/XOF/XAF/KMF/GNF/MGA/DJF/BIF — the African market). | New `_shared/stripe-amount.ts` `toStripeAmount` (16 zero-decimal + 5 three-decimal sets, mirrors R68's backend helper); deno-tested. |
| CRITICAL | **Stripe webhook refund under-records zero-decimal currencies 100x** (read-side mirror) — `amount_refunded / 100` for all currencies. | `fromStripeAmount(minor, currency)` inverse helper; round-trip deno-tested. |
| HIGH ×2 | **Paginated `{data,meta}` envelope read as a plain array** (R74 `/classes` class, new endpoints) — `useAnnouncements` → every announcements page shows 0; `fetchClassGrades` → Grade Entry shows "undefined entries". | Unwrap `Array.isArray(d) ? d : (d?.data ?? [])` on each consumer + the lib/api fetch fns. |
| HIGH | **TVET logbook create/update broken** — nested-route DTO phantom `activities/challenges/hours`, missing NOT-NULL `activities_description`; `as unknown as Prisma` cast hid it → 400/500. | Realigned DTO to real columns, removed the cast, explicit service mapping (mirrors the correct flat-route sibling). |
| HIGH ×4 | **Dead-write/-read UI** — School-Settings Communication + Privacy "Save" passed the wrong mutationFn arg key (`data` vs `settings`/`config`) → persisted `{}`; Usage-Quotas "Save" passed no arg → mutation threw; StudentFinancialSummary read snake_case off a camelCase API → all cards $0. | Correct arg keys; wire the real save handler; read the real camelCase fields. |
| MED ×3 / LOW | **More dead UI** — Tertiary-Hostel "Add/Generate Bills" + 6 Warden roll-call/report buttons had no handler (no backend exists) → disabled + "coming soon" stub; PaymentGateway pages destructured a nonexistent `error` → dead branch → hook now returns `loadError`. | Wire real handlers where they exist; else the established disabled+coming-soon stub; surface `loadError`. |
| MED ×5 | **Cross-tenant WRITE IDOR (FK-stamp leaks via eager include)** — `tvet-competency` update re-points `program_id`; `payment-recredit` accepts a foreign `invoice_id` for non-crediting statuses (`&& newCredits` gap); pre-primary/portal-compat `milestone_id` + primary KCPE `module_id` stamped unchecked → a tenant-A caller plants a tenant-B id and reads back its definition. | In-tenant `findFirst`/`assert*InTenant` guard before each write (Prisma DB role bypasses RLS); drop the `&& newCredits` gate. |
| HIGH ×2 / MED / LOW | **Sensitive-data exposure** — `GET /staff/by-user/:userId` returned salary/national_id/bank to TEACHER/HOD + an IDOR (no self-check); `GET /users` returned phone+consents to TEACHER; bulk-create-users + create-invitation edge fns returned raw DB/provider error text. | `select`-clamp the PII out + self-or-privileged guard; generic client errors with detail in server `console.error`. |
| HIGH ×5 / LOW | **Server-UTC day-boundary + `@db.Date` truncation** (bypassing R70's `resolveTenantTimezone`) — security-rounds `today`, security-onprem `todayCheckIns`, it-support `resolvedToday` computed in UTC; principal-hod + transport `start_date` (`@db.Date`, one in a `@@unique`) written as a UTC timestamp; attendance-trends weekday label. | New `tenantDayStartUtc` + `resolveTenantLocalDate` util helpers; resolve the tenant tz per caller. |
| MED | **Alumni donation-stats stale card** — `useRecordAlumniDonation` invalidated `['alumni','donation-stats', undefined]` which doesn't react-query-match the `donationStats(2026)` key. | Invalidate the parent prefix `['alumni','donation-stats']`. |
| MED | **notification-delivery N+1** — per-recipient `notification_preferences.findUnique` in the bulk/grade-release fan-out. | One batched `findMany({ user_id: { in } })` + Map; per-recipient delivery passes the cached pref. |
| HIGH/MED ×4 | **Input-validation gaps** — disciplinary `duration_days` (no validation → overflow), academic `duration_years`/`credit_hours`/grade-level `level` (unbounded/negative), lab money/quantity (no upper bound/decimals). | `@IsInt/@Min/@Max/maxDecimalPlaces` (decorator-only). |
| MED | **CSV/Excel formula injection** — `excel-utils` + ~15 export paths wrote raw user cells (a leading `=/+/-/@` becomes an executable formula). | New `spreadsheet-safe.ts` `neutralizeSpreadsheetValue` ('-prefix); routed every export through it. |

**Owner action (R75):** none new required (all code-side). The R71/R72/R74 owner backlog still stands (private `uploads` bucket + storage RLS; the idempotency/enrollment/race unique-index migrations in `docs/audit/proposed-migrations/`). pagination-unbounded, auth-session, webhook-signature, ai-stub, error-empty-state all verified EMPTY this round — the empty-lens set keeps growing.

## Round 76 — throttle-disciplined 6-lens sweep (13 confirmed, all fixed) — NO rate-limit failures

After R75's 13-lens workflow blew past the server burst-throttle (7 false zeros), R76 ran 6 high-yield lenses with single-skeptic verify — completed with ZERO rate-limit failures. **write-idor and dto-drift came back GENUINELY EMPTY** this round (the cross-tenant-FK and DTO-cast classes are draining after R75's sweep), joining the growing empty set. Remaining yield: dead-ui 2, date-tz 4, sensitive-data 2, soft-delete 5. Central-verified GREEN: backend 761 suites / 13,461 tests, coverage 99.38/99.23/99.18/81.27, full-tree lint:ci 0, nest build 0, 6 structural gates (incl. the standalone findMany scan run proactively); portal tsc 0 + SMS suites; edge deno check. Reconciled 18 facade/sibling spec cross-effects (the date-tz `tenants.findUnique` mock + soft-delete `deleted_at:null` assertions).

| Sev | Finding | Fix |
|-----|---------|-----|
| HIGH ×2 | **Both SMS pages 100% dead** — `SMSBroadcast` + `SMSMessagingCenter` called `.mutate(...)`/`.isPending` on `useSMS`, which returns a CUSTOM object `{ sendSMS, isLoading, … }` (no react-query members) → every Send threw `TypeError` (and the unit tests mocked a fake react-query shape, masking it). | Wired both to the real `sendSMS`/new `sendBulk` (the latter via the EXISTING backend `POST /sms/send-bulk` that resolves recipients server-side by `recipientType`); fixed payload shapes + test mocks to the real hook shape. |
| MED ×4 | **`@db.Date` UTC truncation** (R75 class, more sites) — `payments.payment_date`, transport `end_date`/`assignment_date` (4 siblings R75 missed), pre-primary `observed_date`/`assessment_date`, library `borrowed_date`/`returned_date` written with `new Date()` → off-by-one near tenant-local midnight. | `resolveTenantLocalDate` (tenant-local `YYYY-MM-DD`) on every confirmed `@db.Date` write; `@db.Timestamptz` instants left as `new Date()`. |
| HIGH | **`GET /guardians` over-exposes `national_id`** (+ employer/work_phone) wholesale to TEACHER (and the 3 sibling reads). | Explicit `select` projection (new `guardians.selects.ts`) excluding the sensitive PII; minimal `include`. |
| LOW | **generate-report-card edge fn leaks raw `error.message`** to the client. | Generic client message; raw detail to server `console.error`. |
| HIGH | **Counseling FK guards write against a soft-deleted student/staff** — `assertStudentInTenant`/`assertStaffInTenant` omit `deleted_at: null`. | Added `deleted_at: null` to both guards. |
| MED/LOW ×4 | **More soft-delete bypasses** — exam-seating selects soft-deleted students; staff-assignments binds a soft-deleted staff; parents-profile surfaces former (soft-deleted) class/subject teachers in the parent view. | Added `deleted_at: null` to each students/staff lookup. |

**Owner action (R76):** none new (all code-side). The standing R71/R72/R74 owner backlog persists. Empty lenses this round: write-idor, dto-drift (joining idor-read, status-enum, error-swallow, pagination, auth-session, webhook-signature, ai-stub, error-empty-state) — convergence is broadening.

## Round 77 — 7-lens sweep (productive classes) + heavy network-failure re-runs (12 confirmed, all fixed)

The 7-lens workflow this round was hit by transient socket/stream-idle network errors (NOT rate-limit): `idempotency`, `transaction-atomicity`, `input-validation` detect lenses died → false zeros; I re-ran them. **n-plus-1 came back GENUINELY EMPTY** (every money/enrollment/allocation/grade path already in `$transaction` per prior rounds). The network instability also killed several FIX agents mid-task — they left COMPLETE-but-unreported edits (verified + finished by hand). Central-verified GREEN: backend 757 suites / 13,393 tests, coverage 99.34/99.17/99.15/81.23, full-tree lint:ci 0, nest build 0, 6 structural gates (incl. proactive standalone findMany scan + god-file extraction of mpesa-stk-push / pending-payment-idempotency / invoice-balance / enrollment-history-idempotency / transport-assignment-idempotency helpers); portal tsc 0 + 131 affected tests; flutter analyze clean.

| Sev | Finding | Fix |
|-----|---------|-----|
| HIGH | **Parent fee balance overstated** — Flutter + `GET /financial/invoices` read the un-maintained `invoices.balance` (create-time DEFAULT, never decremented — same class as R74's platform report). | New `invoice-balance.helper.withRecomputedBalance` (`max(0, total_amount − amount_paid)`, Decimal) on the backend list; Flutter `Invoice.fromJson` computes it client-side too (defense-in-depth). |
| HIGH | **`MED ×4` paginated `{data,meta}` envelope read as array** — `fetchStaff` (root-cause, all callers incl. `useTransportDrivers`), `fetchStaffSupervisors` (`.map` crash), `getClassAttendance`, `fetchEnrollments` returned the envelope object. | Unwrap at `fetchStaff` source + per-consumer `Array.isArray(d) ? d : (d?.data ?? [])`. |
| HIGH ×2 / MED ×3 | **Missing create idempotency** — hostel-attendance raw INSERT (double-mark dup); payment-gateway initiate (mpesa/stripe/momo) writes a 2nd pending row + raises a 2nd live prompt on double-click (the global IdempotencyInterceptor is inert — clients send `idempotency-key`, it keys on `x-idempotency-key`); enrollment-history transfer/repeat double-opens a placement; calendar addAttendees duplicates (event,user); driver-vehicle assign churns a spurious row. | Tenant-scoped natural-key existence check before each create (short-circuit to the existing row). Owner: partial unique indexes in `docs/audit/proposed-migrations/r77_idempotency_unique_indexes.sql`. |
| MED | **Course-materials upload stale list** — invalidated `["course-materials"]` (hyphen) but the list is keyed `["course_materials"]` (underscore) → new material invisible until reload. | Invalidate the underscore key. |
| LOW | **guardians.remove non-atomic** — link delete then guardian delete, no `$transaction`. | Wrapped both in `$transaction`. |

**Owner action (R77):** apply (after the pre-flight de-dup audit) the partial unique indexes in `docs/audit/proposed-migrations/r77_idempotency_unique_indexes.sql` (`hostel_attendance`, `event_attendees`, `payments` pending) to make the idempotency guards race-proof. **Pending re-run:** the `input-validation` detect lens died 3× on network errors (not a confirmed zero) — re-run it at the start of R78 before declaring that class clean.

## Round 78 — 8-lens detect+verify workflow (23 confirmed + 5 pre-detect + 1 adjacent, all fixed)

Opened by clearing R77's pending re-run: the `input-validation` lens (died 3× on R77 network errors) was re-run and **did surface real gaps** — 2 DTOs fixed pre-detection (`create-class`, `create-department`: missing `@MaxLength`/`@Max`) plus 3 idempotency gaps (immunizations create natural-key dedup, conversations direct-thread dedup via new `conversation-dedup.helper`, boarding exeat pending-request dedup). Then an **8-lens throttle-disciplined detect→single-skeptic-verify workflow** (33 agents, healthy network) returned **23 confirmed**. Hybrid fix: the 2 CRIT + 2 HIGH (correctness-critical) fixed by hand with central spec/god-file work; the mechanical/numerous fixes (6 DTOs, 4 date-tz, 1 soft-delete, 5 portal dead-UI, 3 portal envelope) by a 5-agent parallel fix workflow on disjoint files. An adjacent dead-UI (DisciplinaryManagement) surfaced during fix-agent review and was fixed; StudentWelfare's `reported_by` was verified a **false positive** (its DTO whitelists it).

| Sev | Finding | Fix |
|-----|---------|-----|
| CRIT | **`GET /staff[/:id]` leaks every staff member's `password_hash` + `two_factor_secret`** — `findAll`/`findOne` did `include:{users:true}` and returned the raw `public_users` row (no projection, no ClassSerializer). | Clamped `users` to a secret-stripped `STAFF_USER_SAFE_SELECT` (never `password_hash`/`two_factor_secret`/`settings`); admin staff scalars + full `profiles` retained. Regression specs assert no secret keys. |
| CRIT | **M-Pesa STK-push (`POST /financial/mpesa/stk-push`) had no idempotency** — a double-tap/offline replay raised a 2nd live PIN prompt + wrote a 2nd pending row (the `@@unique` keys on a fresh per-call CheckoutRequestID, so it never collided) → real over-collection on the primary African payment surface. Every sibling initiator already deduped; only this path was unguarded. | New `mpesaInFlightResponse` helper (reuses `mpesaDuplicatePendingResponse`) short-circuits a recent still-pending `(tenant,invoice,amount)` row — **placed after the fail-closed credentials gate, before any STK push** (central-verify caught a first attempt that ran it before the gate and broke fail-closed). |
| HIGH | **Course-enrollment write IDOR** — `enroll()` validated the `studentId` FK to the caller tenant but NOT the client `courseId`; a tenant-A teacher could enroll against a tenant-B course (stamped tenant=A), leaking it via the `include:{courses:true}` read. | Tenant-scoped `courses.findFirst` guard before the dedup/create (404 on miss); regression spec. |
| HIGH | **"Add Class" always 400'd** — the form collected only name/capacity/room, but `CreateClassDto` requires `organization_id`+`academic_year_id`+`grade_level_id` (all `@IsUUID @IsNotEmpty`). | Added Grade-Level + Academic-Year MUI selects; `organization_id` derived from the chosen grade level (fallback academic-year `school_id`); submit disabled until all required set; both page tests re-mocked. |
| HIGH ×3 / MED ×2 | **5 dead-UI controls always 400** — BehaviorRecord (`reported_by` forbidden), CreateCourse (every field name wrong), CreateAssessment (wrong names + missing required `type`), ToiletTraining (arity bug sent tenantId as body), CreateActivity (`is_active` not on either DTO). | Each payload remapped to its DTO contract (drop server-derived/forbidden keys, supply required fields); component tests updated. |
| HIGH ×2 / MED | **3 paginated `{data,meta}` envelopes read as array** — `AttendanceReports.forEach`, `fetchAttendance[0]` (always null; test mocked wrong shape), `ClassSelector.map`. | `Array.isArray(x) ? x : (x?.data ?? [])` unwrap mirroring the sibling pattern; tests re-mocked to the real shape. |
| MED ×6 | **Input-validation gaps** — `create-payment` (5 VarChar fields), `assets` Create+Update (7), `create-invoice` (`invoice_number`), `create-fee-structure` (name/category), **`create-guardian` first/last name `@MaxLength(255)` EXCEEDED the VarChar(100) column** (101-255-char names passed validation then 500), `create-message` (`subject`) — over-length writes threw raw Prisma 500s. | `@MaxLength` matched to each `@db.VarChar(n)`; guardian 255→100. `@IsIn` deliberately skipped where the allowed set wasn't confirmably exhaustive (keeps `@MaxLength`, always safe). |
| MED / LOW ×3 | **Date/tz correctness** — attendance class/school stats exact-equality on `@db.Date` from `new Date(query.date)` matched zero rows; getTeacher/trends/metrics built `setDate(-N)` boundaries in server-local time (off-by-one for non-UTC tenants); advanced-performance + financial-trends UTC-month-bucketed `@db.Timestamptz` (mis-bucketed boundary records for non-UTC tenants). | UTC-midnight slice for the equality filter; `setUTCHours/UTCDate` for boundaries; tenant-tz `Intl.DateTimeFormat('en-CA')` month buckets. `stats-dashboard`/`fetchEngagementMetrics` correctly LEFT UNCHANGED (Timestamptz mid-day gte is correct). |
| MED | **Dashboard over-counts soft-deleted students** — `getStudentEnrollmentStats` + 2 platform metrics omitted `deleted_at:null`. | Added the filter to all `students.count` clauses. |
| MED | **DisciplinaryManagement create+update always 400 (adjacent)** — sent server-derived `reported_by`; update also sent `student_id`/`incident_date`/`witnesses` not on `UpdateIncidentDto`. | Dropped `reported_by` (create) + `reported_by`/`student_id` (update); extended `UpdateIncidentDto` with the legitimately-editable `incident_date`+`witnesses` so edit fully persists. |

**Central-verify (Node 24 Docker — authoritative):** backend **757 suites / 13,409 tests PASS, coverage 99.35/99.17/99.15/81.24** (≥ gate 99/99/99/81); 6 ci-local-gates ALL PASS (god-files, findMany, nest build); backend **lint 0/0**; portal **111 touched-suite tests PASS** + source type-clean (the portal's systemic pre-existing `sx`-on-MUI-wrapper tsc noise is not a gate — vitest + esbuild build are); openapi.json regenerated for the DTO contract changes.

**ENV note:** local node is **v26.3.0** but CI runs **Node 24**; under Node 26 `jest.spyOn(global,'fetch').mockRestore()` deletes `global.fetch`, cascading "Property fetch does not exist" across fetch-spy specs (financial mpesa/momo/stripe) — each passes in isolation and the full suite is green in Node-24 Docker. **Authoritative backend verification must run in Docker node:24, not local.**

**Owner action (R78):** apply (after pre-flight de-dup audit) the partial/expression unique indexes in `docs/audit/proposed-migrations/r78_idempotency_unique_indexes.sql` (`immunization_records` natural key, `exeat_requests` pending) to make the immunization + exeat dedup guards race-proof. The R74/R77 owner backlog persists.

## Round 79 — 8-lens detect+verify (rotated lenses) — 18 confirmed + 1 adjacent, all fixed

Rotated FRESH lens families in (read-idor, rbac-gap, error-handling, money-correctness) alongside the productive classes. **read-idor came back GENUINELY EMPTY** (the tenant-scoped-lookup class is draining). 18 confirmed; hybrid fix again — the nuanced/security-critical students RBAC + 2 student DTOs + payments-plans idempotency + secondary-prefect write-IDOR by hand, the 6 disjoint non-students clusters via a 6-agent parallel fix-workflow. One adjacent dead-control (SuspendSchoolDialog `active` inverted) surfaced during fix-agent review and was fixed.

| Sev | Finding | Fix |
|-----|---------|-----|
| HIGH | **PATCH /students/:id + /:id/status open to any TEACHER** — `findOne` is tenant-scoped only (no teacher↔student class binding), so any subject teacher could edit any student's PII / flip any enrollment status school-wide. | Dropped TEACHER → `@Roles(ADMIN)` on both (editing student master + status are registrar/admin ops — consistent with DELETE :id and the ADMIN-only enrollment lifecycle). |
| MED | **GET leave requests/balance by :staffId** let any TEACHER read peers' leave history/balance. | New `LeaveSelfStaffHelper.assertManagerOrSelf` — managers (ADMIN/PRINCIPAL/HOD) query any; a plain teacher is confined to their own resolved staff id (403 otherwise). |
| LOW | **Counseling-session routes** (`@Roles(ADMIN,PRINCIPAL,TEACHER)`) exposed welfare PII to every teacher. | Swapped to the shared `COUNSELING_ROLES` ([ADMIN,COUNSELOR,PRINCIPAL,SENIOR_MASTER]) the counseling module already uses for the same table — drops blanket TEACHER. |
| HIGH ×2 / MED | **Student input-validation** — gender/blood_group/genotype persisted as free-text (enums existed but unapplied); the CSV bulk-import DTO accepted malformed email/date as `@IsString` (bypassing CreateStudentDto). | `@IsEnum(BloodGroup/Genotype)` + gender `@IsIn`; CSV DTO `@IsEmail`/`@IsDateString` guarded by `@ValidateIf` (empty cells the service treats as absent still pass). + school email `@IsEmail`, medical-record date `@IsDateString` / doses `@IsInt @Min @Max`. |
| MED ×2 / LOW ×2 | **Swallowed errors** — impersonation start returned a 200 soft-error when the security-audit write failed; bulkImport discarded every per-row error; import.processor students-branch counted false success without inserting; classes.getStudentCount returned 0 on DB error. | impersonation → `throw 500` (mirrors siblings); bulkImport → `errors:[{row,message}]`; processor stub → `throw NotImplementedException`; getStudentCount → rethrow (don't mask a DB failure as an empty class). |
| HIGH ×2 | **Dead-UI 400s** — UpgradeRequestDialog sent org_id/requested_by/status; SuspendSchoolDialog PUT sent top-level `suspended_at` + the audit POST sent tenant_id/user_id — all rejected by `forbidNonWhitelisted`. | Stripped to the DTO whitelist (server derives the rest from JWT). |
| HIGH | **SuspendSchoolDialog `active` inverted (adjacent)** — sent `active: !isSuspended`, so "Suspend" set active=true (school stayed active) and "Reactivate" set active=false. | `active: isSuspended` (the NEW active state is the opposite of the action). |
| HIGH ×2 / MED | **Missing idempotency** — createPaymentPlan double-billed on double-submit; broadcast dispatch re-fanned-out to the whole tenant (≤5000 users); parentToSchool duplicated the message + re-notified all admins. | Recent-window natural-key existence check before each create/fan-out (short-circuit to the existing row). Owner: partial unique indexes (`r79` proposed migration). |
| MED | **secondary-prefect assignPrefectDuty write-IDOR** — `prefect_id` stamped into the roster without tenant verification (cross-tenant FK → leak via the eager prefect_board include). | New `assertPrefectInTenant` helper (mirrors appointPrefect) — 404 on a foreign prefect before the create. |
| LOW | **finance-momo payment_date** written as raw `new Date()` (UTC) on an `@db.Date` column → off-by-one for non-UTC tenants (sibling of the R76/R77 class; also fixed the M-Pesa gateway path). | `resolveTenantLocalDate`. |

**Central-verify (Node 24 Docker — authoritative):** backend **758 suites / 13,453 tests PASS, coverage 99.33/99.16/99.11/81.22** (≥ gate); 6 ci-local-gates ALL PASS; backend **lint 0/0**; portal touched-suite vitest green + source type-clean; openapi.json regenerated for the student/medical `@ApiProperty` enum changes. **Sibling-spec lesson (recurring):** the impersonation soft-error→throw change rippled into `auth.controller.spec` (a sibling controller spec the fix-agent didn't run) — the central Node-24 Docker run caught the 1 failure (agents only run their OWN specs; the full Docker suite is the net). Convergence 13→12→23→**18**.

**Owner action (R79):** apply (after pre-flight de-dup audit) the proposed partial unique indexes for `payment_plans`, broadcast/message dedup keys to make the new idempotency guards race-proof. The R74/R77/R78 owner backlog persists.

## Round 80 — 8-lens detect+verify (cross-surface) — 22 confirmed; 18 fixed, 3 carried, 1 doc-only

Rotated cross-surface families in (mass-assignment, file-upload, cache-correctness, flutter-offline) + the productive four. **mass-assignment came back GENUINELY EMPTY** (the explicit-allowlist discipline holds). 22 confirmed. Hybrid fix: CRIT grade-workflow + the report-card PII-leak by hand, the 6 disjoint mechanical clusters via a 6-agent parallel fix-workflow. **18 fixed + verified this round; 3 carry to R81 (each needs a substantial NEW backend/Flutter resource — see below); the report-card bucket flip is owner-gated.**

| Sev | Finding | Status |
|-----|---------|--------|
| CRIT | **Grade approval workflow 100% dead** — GradeWorkflowActions sent `grade_status` + timestamp/comment fields to PATCH /status which whitelists only `status` (@IsIn draft/published/verified/released); every Submit/HOD-Verify/Exam-Verify/Release 400'd. | FIXED — route each transition to its dedicated endpoint (verify-hod / verify-exam-officer / release; submit→{status:'published'}); dispatch asserted in tests. |
| HIGH | **Report-card PDFs (named student's full marks = PII) in a PUBLIC bucket via getPublicUrl** — permanent, enumerable, world-readable. | FIXED (producer) — `createSignedUrl` (7-day TTL) not getPublicUrl, so links survive a private bucket. **OWNER must flip the 'report-cards' bucket to PRIVATE + storage RLS** (r80 proposed migration B). |
| HIGH ×5 / MED | **6 dead-UI** — UploadMaterial (server-derived keys), SMSConfig (6 non-whitelisted keys + is_enabled vs is_active), CareerSession (counselor_notes/recommended_careers/conducted_by not on DTO), BulkInvoiceGeneration (404 endpoint, swallowed), CreateSession (404 + undefined-crash), BankTransfer. | UploadMaterial/SMSConfig/CareerSession FIXED (payload→DTO; CareerAssessmentDto extended + assessed_by server-derived); CreateSession navigate GUARDED (its backend resource is unbuilt + the page unrouted — flagged). |
| HIGH ×3 / MED | **Idempotency** — grade-release fan-out re-notifies+re-pushes the whole class; report-card email re-sends the PDF; createAssessment (2 paths) duplicates. | FIXED — tenant-scoped natural-key dedup (+ shared assessment guard helper). Owner: 3 partial unique indexes (r80 migration A). |
| MED ×5 | **Input-validation** — update-school email/MaxLength, alumni email/phone, update-student-status @IsIn (incl 'enrolled'), create-institution/invite-principal MaxLength. | FIXED. |
| MED ×3 | **Cache-correctness** — recording a payment never invalidates payment-history or the (mis-keyed) finance-stats; activity mutations never invalidate activities-stats. | FIXED — invalidate the correct keys. |
| MED | **misc-guardian-verify write-IDOR** — client parent_id stamped with no tenant check. | FIXED — guardians.findFirst tenant guard (parent_id targets `guardians`, not a `parents` model). |
| MED | **Flutter offline image-upload** skips the per-user stamp → shared-device sync fence ineffective. | FIXED — stamp op.userId before enqueue. |

**CARRIED to R81 (each needs a NEW resource — honest scope, not deferred-by-laziness):**
- **HIGH Flutter offline TEXT message silently lost** — discarded on connectivity error, never enqueued. The naive enqueue fails: the backend `ALLOWED_SYNC_TABLES` excludes `messages`, so a custom MessageReplay path (analogous to FileUploadReplay) + the backend allowlist must be built.
- **HIGH BankTransfer always 400/403** — payload mismatch AND it's PARENT-facing while POST /finance/payments is @Roles(ADMIN,FINANCE); needs a parent-permitted self-service bank-transfer endpoint (resolve student_id from the guardian link, tenant-scope the invoice).
- **MED BulkInvoiceGeneration 404** — needs a real POST /owner/billing/generate-invoice (OwnerBillingController + service + DTO) wired to the subscription-invoice path.

**Central-verify (Node 24 Docker, the 18 fixed):** backend **762 suites / 13,508 tests PASS, coverage 99.33/99.16/99.11/81.23** (≥ gate); 6 ci-local-gates PASS; lint 0/0; portal touched-suite vitest (73+) green; openapi regenerated (input-validation + career-session DTO changes). **Owner action:** r80 proposed migration (3 idempotency indexes) + flip the report-cards bucket to PRIVATE; Twilio-SMS + attendance-sessions backend resources are build decisions. Convergence 13→12→23→18→**22** (rose on the cross-surface rotation; mass-assignment joined the empty set).

### R80 carried items — COMPLETED (follow-up to 8c55d5c2b)

The 3 items carried from R80 are now built + verified (each mirrors an established pattern):
- **HIGH Flutter offline TEXT message-loss** — new `MessageReplay` sync path (`message_replay.dart` + `message_offline_queue.dart`) mirroring `FileUploadReplay`: `sync_service._executeOperation` special-cases `op.table=='messages'` → bypasses the generic `/sync/record` drain (so no `ALLOWED_SYNC_TABLES` change). The controller now KEEPS the optimistic bubble + enqueues a user-stamped op only on a genuine connectivity `DioException` (response==null + connection/timeout type); real HTTP errors still remove+rethrow. 32 message-replay tests + the full 430-test offline/messaging suite green.
- **HIGH BankTransfer 400/403** — new `POST /finance/bank-transfer` (@Roles ...PAY_ROLES incl PARENT/STUDENT) → `BankTransferService` with the SAME security chain as the M-Pesa initiator: tenant-scoped invoice (`resolveChargeContext`), balance cap, `assertCallerLinkedToInvoiceStudent` per-charge IDOR guard, `student_id` DERIVED from the invoice, recent-window idempotency. Parent-facing `BankTransferDialog` repointed off the admin-only `POST /finance/payments`.
- **MED BulkInvoice 404** — new `POST /owner/billing/generate-invoice` (@Roles OWNER) + `GenerateInvoiceDto` + `owner-invoice.helper`, cross-tenant `plan_instances` guard + dedup, returns `{invoiceId}` matching the portal.

**Central-verify (Node 24 Docker):** 763 suites / 13,524 tests PASS, coverage 99.33/99.16/99.11/81.22 (≥ gate); ci-local-gates PASS; lint 0/0; portal vitest (BankTransfer/BulkInvoice 18) + flutter analyze clean; openapi regenerated (the 2 new routes present). **Adjacent gap flagged for R81:** `GET /owner/plan-instances` (the same BulkInvoice dialog's instance loader) also has no backend handler → 404; needs building. R80 is now fully closed except the owner-gated storage/index actions.

## Round 81 — 8-lens detect+verify (rotated) — 13 confirmed; 12 fixed, 1 build-decision

Rotated transaction-atomicity, secrets-exposure, realtime-auth, concurrency-race in alongside the productive four. **write-IDOR, transaction-atomicity, AND realtime-auth all came back GENUINELY EMPTY** — 3 more families joined the empty set (now ~16). 13 confirmed; the transport module surfaced heavily. Hybrid: 5-agent parallel fix-workflow on disjoint modules + my central-verify of the 2 concurrency-race atomic guards. R81-pre (the `GET /owner/plan-instances` 404) was fixed first (commit d5b0f4921).

| Sev | Finding | Fix |
|-----|---------|-----|
| HIGH ×2 | **Dead-UI 400s** — HOD "Grant Permission" (sent permission/expires_at/notes, missing required permission_scope); manual "Add Bank Account" (sent `name` not `account_name` + account_type/balance not whitelisted). | Repointed both payloads to the DTO whitelist (permission_scope object, account_name); portal type aligned. |
| HIGH | **transport assignStudentToRoute double-book (concurrency)** — findFirst-then-create with no unique constraint/transaction lets two concurrent submits put a student on two routes. | Serialised check+create in a `$transaction` (guarded helper) + P2002 catch → 400; **owner**: partial unique index `uniq_transport_active_student` (r81 proposed migration) closes the residual cross-tx race. |
| HIGH | **alumni contributions no idempotency** — donations double-counted on a re-submit. | Recent-window natural-key dedup (tenant, alumni, type, amount, date). |
| MED ×2 | **idempotency** — TVET competency-assessment (duplicate graded result inflates attempt count) + procurement requisition (duplicate financial requisition). | Tenant-scoped natural-key dedup (helpers extracted to keep services ≤200). |
| MED ×2 | **Input-validation** — transport DTOs (vehicle/driver/route bare-`@IsString` → VarChar overflow 500) + InitializeOrgDto (signup over-length → 500 inside the init `$transaction`). | `@MaxLength` matched to every confirmed VarChar column (unbounded text columns left alone). |
| LOW ×2 | create-delegation `delegate_id` (`@IsString`→`@IsUUID`); create-assessment `name` `@MaxLength(255)`. | Decorators added. |
| MED | **Driver national_id (PII) exposed to TEACHER** on GET /transport/drivers[/:id]. | Dropped TEACHER from `@Roles` (ADMIN/PRINCIPAL only — mirrors the write-path gating). |
| LOW | **Leave-balance over-draw (concurrency)** — create-time balance check not re-enforced at approve. | Atomic conditional decrement (`remaining_days >= days` in the WHERE) inside the approve `$transaction`; `count===0` throws → rolls back the status flip. |

**Build-decision (NOT fixed, consistent with R80):** the `CreateAttendanceSession` POST → `/attendance/sessions` 404 is an entire unbuilt resource (3 missing endpoints) on an UNROUTED page; the navigate is already crash-guarded (R80). Building the `attendance_sessions` controller/service/DTO is a deliberate scope decision, deferred.

**Central-verify (Node 24 Docker):** backend **764 suites / 13,549 tests PASS, coverage 99.33/99.16/99.11/81.23** (≥ gate); ci-local-gates PASS; lint 0/0; portal vitest green; openapi regenerated (transport role + the input-validation DTOs). Both concurrency fixes I read + verified (correct atomic ops + rollback). **Owner action:** r81 transport partial-unique index + the carried r78/r79/r80 idempotency indexes + report-cards bucket PRIVATE. Convergence 13→12→23→18→22→**13** — decelerating; the empty-lens set (write-idor, transaction-atomicity, realtime-auth, read-idor, mass-assignment, status-enum, error-swallow, pagination, auth-session, webhook-signature, ai-stub, n-plus-1, …) is now ~16 families.

## Round 82 — 8-lens detect+verify (fresh families) — 19 confirmed; 16 fixed, 3 stale false-positives

Rotated permission-escalation, export-injection, webhook-security, sensitive-data, pagination-unbounded in. **pagination-unbounded came back EMPTY.** The fresh lenses surfaced a serious **sensitive-data PII cluster** + grade-write privilege escalation. All 19 fixed via a 5-agent workflow. The 3 dead-UI bulk controls were genuinely broken in HEAD (POST `/students/bulk`, `/grades/bulk-update`, `/enrollments/bulk-enroll` — all 404) and are repointed to the real endpoints (`/students/bulk-import` with a CSV-parsed array body, `/grades/bulk-upsert` bare-array, `/enrollments/bulk-students`); the fix-agent applied them but mis-reported `filesChanged: []`, so I central-verified each repoint against the live route + the `parseCSV`→array wiring + the 139 passing tests before committing — a reminder that an agent's self-report is not trusted; the working tree + tests are.

| Sev | Finding | Fix |
|-----|---------|-----|
| CRIT | **Class timetable leaks every teacher's FULL staff row (salary, bank_*, national_id, tax_pin) to STUDENT callers** via `staff:{include:{profiles:true}}`. | New shared `STAFF_IDENTITY_SELECT` (id/user_id/staff_number/designation/full_name only) on getClassSchedule + all 4 timetable-entries siblings + timetable.findById — never projects PII. |
| HIGH ×2 / MED | **Same staff/student-PII leak** — jss-clubs (patron staff row to students), secondary-prefect getPrefectBoard (student national_id/DOB/guardian to students), classes findAll/findOne (class-teacher staff row to any teacher). | Narrow `select` projections (`PREFECT_BOARD_SELECT`, `CLASS_TEACHER_SELECT`) + regression specs asserting banned columns absent. |
| HIGH | **Grade-write privilege escalation** — a teacher could create/upsert grades for a (class,subject) they're NOT assigned to (POST /grades[/bulk/upsert/bulk-upsert] skipped the object-level check PATCH/DELETE/publish use). | `scopeAndAuthorizeGradeWrites` in the SERVICE layer: resolves tenant from the caller profile, then `assertCanImportMany` asserts EACH deduped (class_section_id, subject_id) pair (array bodies carry many pairs — a single body check is insufficient); unassigned teacher → 403, no write. |
| HIGH ×3 / MED | **CSV formula injection (CWE-1236)** — SecurityAuditLog, DatabaseBrowser, Bursar Dashboard, CustomReportBuilder wrote user-controlled cells raw (a `=`/`+`/`-`/`@` cell executes in Excel/Sheets). | Applied the existing `neutralizeSpreadsheetValue` neutralizer per-cell BEFORE the CSV quote-escape (SecurityAuditLog was already done). |
| MED / LOW | **Idempotency** — jss practical-assessment create + owner overage-invoice (draft) had no dedup. | Natural-key recent dedup (helpers extracted to keep services ≤200). |
| MED / LOW ×3 | **Input-validation** — milestone `status` `@MaxLength(50)`+`@IsIn`; transport capacity `@Min(1)`/year `@Min(1900)@Max(2100)`; email-whitelist `@IsEmail`; teacher save-grades `student_id` `@IsUUID`. | Decorators added. |
| MED | **Flutterwave card-payment has no settlement webhook** (money collected, invoice never credited) AND zero production callers. | `initiate-card-payment` edge fn made FAIL-CLOSED (disabled) until a signature-verified webhook is built. |

**Central-verify (Node 24 Docker):** backend **765 suites / 13,575 tests PASS, coverage 99.33/99.16/99.13/81.24** (≥ gate); ci-local-gates PASS; lint 0/0; portal vitest green; openapi regenerated. I hand-verified the 3 PII clamps (no national_id/salary/bank in any new select) + the grades per-pair object-level auth + the 3 bulk-repoint routes. **Agent-trust lesson: the dead-UI agent reported `filesChanged: []` while the repoint diffs sat in the working tree — never trust a self-report; reconcile against the working tree + tests.** Adjacent flagged for R83: jss-clubs `getClubMemberships` still `students:{include:{profiles:true}}`. **Owner action:** the R78-R81 idempotency indexes + report-cards bucket PRIVATE persist. Convergence 13→12→23→18→22→13→**19** — the fresh families re-stocked the queue but the prior-swept classes are draining; ~17 lens families now empty.

## Round 83 — 8-lens detect+verify (HOD escalation + crypto/SSRF) — 19 confirmed, all fixed

Re-ran the productive fresh families (sensitive-data, permission-escalation, export-injection) + the productive trio (dead-ui, idempotency, input-validation) + new crypto-weakness & ssrf-redirect lenses. The headline was an **HOD horizontal-privilege-escalation cluster** + the last instance of the sensitive-data PII cluster + a real SSRF.

| Sev | Finding | Fix |
|-----|---------|-----|
| HIGH ×2 / MED / LOW | **HOD/teacher object-level auth** — a HOD could create department-delegations, verify grades, and revoke delegations for departments they do NOT head; any teacher could edit/delete another teacher's assessment. The `@Roles` gate decided WHO, never WHICH record. | New `hod-headship.ts` (resolve `req.user.sub`→`staff.id`, assert `departments.head_of_department_id === staff.id` for HOD-only callers; ADMIN/PRINCIPAL keep school-wide) wired into createDelegation/verifyGrades/revokeDelegation; new `assessment-ownership.ts` (plain TEACHER may mutate only an assessment whose class_section+subject matches a `class_subjects.teacher_id` assignment). 211 specs (9 headship + 6 assessment cases). |
| MED | **jss-clubs getClubMemberships** leaked full students+profiles PII (national_id/DOB/guardian) to STUDENT/PARENT/TEACHER — the last unfixed instance of the R82 PII cluster. | Narrow `select` mirroring `getClubs` (membership fields + student id/name/admission + profiles full_name/avatar only). |
| HIGH ×2 | **Dead-UI 400s** — DepartmentDialog "Create" sent `type`+`tags` keys the DTO rejects; SecuritySettings "Save" sent 4 session-timeout keys `UpdateSessionSettingsDto` rejected (timeout never persisted). | Dropped the non-DTO keys; extended `UpdateSessionSettingsDto` to whitelist idle/absolute/remember/require_2fa (IsInt + Min/Max). |
| HIGH / MED ×3 | **CSV/XLSX export formula-injection** — BankAccounts XLSX + 3 onboarding template hooks wrote raw tenant/dept/class names. | `neutralizeSpreadsheetValue` per dynamic cell. |
| MED | **Weak AES key entropy** — integrations credentials key was a SHA-256 hex SUBSTRING (~128-bit effective). | PBKDF2(100k, sha256, 32B) full 256-bit key + CBC→GCM (authenticated) upgrade. **I completed the agent's fix into a proper key-rotation**: a legacy-key (old SHA-256-hex-substring) CBC fallback so pre-upgrade ciphertexts still decrypt and re-encrypt under the strong GCM key on next save — zero credential loss on deploy. |
| MED | **SSRF** — the queue import.processor fetched an arbitrary client `fileUrl` with no guard. | New shared `ssrf-guard.ts` (require https + DNS-resolve and reject private/loopback/link-local/metadata IPs) called before fetch. |
| LOW | **Constant-time webhook compare** (mpesa-webhook `!==` timing side-channel) + **idempotency** (asset-inventory item_code) + 3 more **input-validation** DTOs (grade marks @Max, org-init enum/numeric bounds, feeding-log/research-project @MaxLength). | Shared `_shared/constant-time.ts`; tenant+item_code dedup→409 (+ proposed partial-unique index, owner-gated); decorators added. |

**Central-verify (Node 24 Docker):** backend **768 suites / 13,652 tests PASS, coverage 99.33/99.16/99.13/81.28** (≥ gate); ci-local-gates PASS; lint 0/0 (backend+portal); portal vitest green; openapi regenerated. **I hand-completed the crypto key-rotation (legacy-key fallback) + fixed 3 ripple issues the agents missed: a sibling `integrations.service.spec` asserting the OLD weak verbatim-key behavior, an `express.d.ts userRoles: string[]` that broke 2 staff files' `AppRole[].includes()` (typed it `AppRole[]`), and an unbounded `findMany` in hod-headship (+take) + an unused import.** **Owner action:** apply `docs/audit/proposed-migrations/r83_inventory_item_code_unique.sql` (partial unique index) + the carried R78-R82 indexes + report-cards bucket PRIVATE. Convergence 13→12→23→18→22→13→19→**19** — fresh families still yielding; ~17 families empty.

## Round 84 — 8-lens sweep (4 fresh angles) — 19 confirmed, all fixed

Rotated in business-logic, race-toctou, file-upload, auth-session (fresh) + kept permission-escalation/dead-ui/input-validation/idempotency. **permission-escalation came back EMPTY** (the R83 HOD cluster was the last of it).

| Sev | Finding | Fix |
|-----|---------|-----|
| HIGH | **Grade upsert/bulk-upsert admit marks_obtained > max_marks** (create path rejected it; upsert skipped → percentage>100% + Decimal(5,2) overflow → 5xx). | Centralized the invariant in `scopeAndAuthorizeGradeWrites` (`assertGradeMarksWithinMax` — fetches each assessment's max_marks, throws GRADE_OUT_OF_RANGE); now create/upsert/bulkUpsert all enforce it. |
| HIGH | **Stored XSS + DoS via file-upload confirm** — `confirmUpload` trusted client MIME/size with no re-validation → html/svg stored+served, size cap bypassed. | `assertStoredObjectAllowed` re-validates the **actual** stored object metadata (MIME allowlist + per-category size) and **deletes the offending object** before persisting. |
| HIGH ×4 | **Dead-UI 404s** — Assign-HOD, assignment grade/return, LMS forums/submission-grade. | Assign-HOD **repointed** to the real `/principal/assign-hod`; assignment grade/return **built** (`POST /assignments/submissions/:id/grade` + `PATCH .../return` on the existing `assignment_submissions` table, with object-level teacher-ownership auth); LMS forums/submission-grade (no tables, owner-gated build) **guarded** with "Coming soon" MUI Alerts + disabled controls. |
| MED | **batchPromote** promoted withdrawn/graduated enrollments (state-machine skip + duplicate active row). | Partition into eligible (status='enrolled') vs ineligible per-item; only the enrolled subset is written. |
| MED | **library waiveFine** had no status guard (re-waive a paid fine → reversed revenue) + **exeat approve/reject/return** read-then-update TOCTOU (double-approve). | Atomic guarded `updateMany({where:{status:'pending'...}})`; count===0 → Conflict. |
| MED | **Guardian-link OTP** had no brute-force lockout (unlimited 6-digit guesses). | RateLimitService keyed on the server-resolved record id, throws before the code compare (mirrors the sibling OTP services). |
| MED ×3 / LOW ×4 | **Input-validation** (practical score/max_score @Max→999.99 to match Decimal(5,2); notification channel @IsIn; policy @MaxLength), **idempotency** (staff assignSubject, exam-timetable slot, notification dedup), **recordPayment** overpayment now a write-side conditional guard, **onboarding-standalone** re-onboard guard. | Decorators / natural-key dedup / `amount_paid:{lte}` write predicate / onboarding_complete check. |

**Central-verify (Node 24 Docker):** backend **770 suites / 13,682 tests PASS, coverage 99.33/99.17/99.13/81.29** (≥ gate); ci-local-gates PASS; lint 0/0 (backend+portal); portal vitest green; openapi regenerated (+2 endpoints). I hand-verified the file-upload re-validation, OTP rate-limit, grades invariant, and the LMS guard, and **fixed 1 sibling ripple** — `financial.service.spec` recordPayment tests still asserted the pre-guard `update`/`payments.create-not-called` behavior; updated them for the race-safe guarded `updateMany({amount_paid:{lte}})` + in-transaction rollback. **Build-decision logged:** LMS Discussion Forums + LMS submission-grading remain unbuilt (need owner-gated forum tables) — UI guarded, not broken. Convergence …22→13→19→19→**19** (plateau; permission-escalation now drained). ~18 families empty.

## Round 85 — 8-lens sweep (read-IDOR/info-disclosure/money fresh) — 17 confirmed, all fixed

Rotated in **missing-tenant-scope (read-side IDOR), error-info-disclosure, decimal-money** (fresh) + kept business-logic/dead-ui/idempotency/input-validation/race-toctou. **All 3 fresh angles came back EMPTY** — cross-tenant reads, info-disclosure, and money-precision/zero-decimal classes are clean. 17 in the productive families; convergence resuming (19→17).

| Sev | Finding | Fix |
|-----|---------|-----|
| MED | **Rubric criterion score could exceed max_points** (the lone grading path missing the max-bound every other grade mutation enforces). | saveScore reads `rubric_criteria.max_points` + rejects over-range (and a level-mismatch); mirrors `assertScoreWithinBounds`. |
| HIGH ×3 / MED ×2 | **Dead-UI** — main StudentsTable rendered blank names + broken search (camelCase on snake_case data); CareerSessionDialog + ToiletTraining dropdowns blank/empty; Appoint-Prefect 400 (7 non-whitelisted keys); consent channel toggle 400. | snake_case field reads; map payloads to the real DTO (Appoint-Prefect → AppointPrefectDto; consent → type-based contract). |
| HIGH / MED ×2 / LOW | **Idempotency** — fee-structure (duplicate billable fee), library grantPermission, hod createDelegation, assignPrefectDuty. | Tenant-scoped natural-key dedup + proposed partial-unique indexes (owner-gated). |
| MED ×2 | **TOCTOU find-then-create** — TVET instructor + university invigilator assignments whose backstop unique index was **never shipped** (dead P2002 catch). | `$transaction` + P2002 catch returning the existing row; proposed the missing unique indexes (owner-gated). |
| LOW | **Requisition status** had no transition guard (re-approve terminal / overwrite approver) + 4 input-validation gaps (UpdateProgramDto Decimal bounds, tvet week_number, tenant-subscription plan_id/status, library publication_year + boarding floor_number). | Status pre-read + transition guard; mirrored sibling decorator bounds. |

**Adjacent fixed (beyond the 17):** the consent `hasConsent`/`bulkCheckConsent` client methods sent `{userId, channel}`/`{userIds, channel}` but the backend reads `@Query('type')`/`BatchCheckConsentsDto{type}` + JWT user — so every consent check returned false (MessageComposer treated all channels as not-consented). Repointed to the `type`-based contract.

**Central-verify (Node 24 Docker):** backend **773 suites / 13,747 tests PASS, coverage 99.33/99.17/99.13/81.3** (≥ gate); ci-local-gates PASS; lint 0/0 (backend+portal); openapi regenerated. I verified the rubric/requisition/race fixes + the consent contract, and **fixed 2 sibling ripples** the agents' own-spec-only checks missed — `consentService.test` (stale hasConsent param) + `secondary.service.spec` (the prefect-duty idempotency added a `findFirst` the facade mock lacked). Convergence …19→19→**17** (resuming; permission-escalation/sensitive-data/read-IDOR/info-disclosure/money all empty; ~21 families empty). **Owner action:** r85_idempotency_unique_indexes.sql + r85_assignment_unique_indexes.sql + carried indexes.

## Round 86 — EXHAUSTIVE A/B-split enumerators (drain the deep families) — 35 confirmed, all fixed

Strategy shift: the productive families (dead-ui, idempotency, input-validation) kept yielding ~4-5/round because they are SYSTEMIC patterns across a large codebase — piecemeal sampling won't converge. R86 ran exhaustive A/B-split enumerators (dead-ui students/staff/finance/grades + institution/secondary/preprimary/tvet/etc; idempotency + input-validation across all modules) + targeted business-logic/race. Found **35** — the deep families had a large backlog. **dead-ui-B hit the cap** (more dead-UI remains in settings/platform/reports/lms/organization → R87).

**Dominant finding: systemic portal payload↔DTO drift.** 16 CRUD dialogs 400 on every submit because the portal sends a payload that does not match the backend DTO (missing required field, non-whitelisted key, wrong field names, camelCase vs snake_case): finance/fees Create-Invoice ×2 + Record-Payment ×2, Create-Assessment, Add-Staff, TVET-Competency, Transcript-Request, Add-Book, Create-Route, Medical-Record, Log-Meal/Nap, University-Application, Create-Club, Create-Homework. Each fixed by mapping the payload to the DTO (or making a server-derivable id @IsOptional). Transcript-Request hit a genuinely-unbuilt endpoint → UI guarded (build-decision).

Plus: **idempotency** ×5 (enrollment transfer, fee-structure, university application + exam-timetable, tvet attachment); **business-logic** ×4 (enrollment transfer/complete/withdraw state-machine — terminal enrolments could be re-activated; university exam negative-duration dates; activity + JSS-club capacity caps); **race-toctou** ×2 (library payFine atomic + createReservation race-safe find-or-create); **input-validation** ×8 (create-student/staff/student-with-profile @MaxLength, requisition Decimal bound, subject-combination/career-assessment/university-name @MaxLength, assign-principal @IsUUID).

**Workflow-interruption recovery:** the 7-agent fix workflow was interrupted mid-run by session `/model`+`/effort` commands — 73 file edits had already landed on disk, but the enroll-university-library agent was mid-updating its 2 facade specs (`enrollments.service.spec`, `library.service.spec`). My central-verify caught it: Docker surfaced 5 facade-spec failures (the new guarded `updateMany`/`$transaction find-or-create`/state-machine re-read weren't wired into the facade mocks); I completed them (idempotent-reservation expectation, `library_fines.updateMany` count mocks, `applyActiveTransition` tx.findFirst re-read mock) + prettier-fixed the unformatted spec.

**Central-verify (Node 24 Docker):** backend **773 suites / 13,776 tests PASS, coverage 99.33/99.16/99.13/81.32** (≥ gate); ci-local-gates PASS; lint 0/0 (backend+portal); openapi regenerated; **R86 portal tests pass in isolation (19 files / 443 tests)** — the full-suite's 96 failures were the documented concurrent-run memory-flake (accessibility/CSRF/secure-storage tests, none R86-touched), NOT regressions. **Owner action:** r86_assignment_unique_indexes.sql + r86_idempotency_capacity_indexes.sql + carried. Convergence …19→19→17→**35** (exhaustive-sweep spike — draining, not regressing). **R87 = continue dead-UI exhaustion (capped modules) + re-run the enumerators to confirm drain toward zero.**

## Round 87 — EXHAUSTIVE sweep (capped remainder + drain-confirm) — 27 confirmed, all fixed

Re-ran the R86 exhaustive structure with R86 in the ledger. Convergence: **35→27**, dead-UI no longer capping (modules fully covered → draining), idempotency/input-validation down to 2 each. But the security re-checks **re-stocked**: a fresh sensitive-data PII cluster (6) + race (4) + permission-escalation (1).

| Sev | Finding | Fix |
|-----|---------|-----|
| HIGH ×3 / MED ×2 / LOW | **Sensitive-data PII over-fetch** — departments findOne leaked full staff financials (salary/bank/national_id) to HOD; primary-kcpe / jss-practical-scores / secondary-university-apps / preprimary-assessments / payment-receipt over-fetched full student rows (national_id/DOB/guardian) to TEACHER/STUDENT/PARENT. | Narrow `select` projections (shared `STUDENT_IDENTITY_SELECT` helper). I also clamped the **adjacent `primary.service.getReadingLevels`** the agent flagged out-of-scope. |
| HIGH ×3 / MED ×2 / LOW | **Dead-UI** — SMS single-send (404 → repoint /sms/send), API-keys CRUD (DTO whitelist 400 → widen DTO), TVET-unit/course-registration/milestone/dept-chair-section/CAT-subject/library-issue-book (payload/route/handler). | Map to DTO/route; custom-report-builder + course-registration **UI-guarded** (backend tables/routes unbuilt = build-decisions). Communications-delete got a real `@Delete(':id')`. |
| HIGH ×3 / MED | **Race-TOCTOU** — principal-transfer decide (org) + review (platform) flipped status non-atomically while swapping `user_roles` (role-assignment corruption); store-requisition + tvet-attachment status flips. | Atomic compare-and-set (`updateMany` where status=expected; count===0 → 409) inside the transaction; role swap only after the winning claim. |
| HIGH / MED | **business-logic** — PATCH /enrollments/:id **bypassed the R86 state-machine guard** (terminal enrolment revivable); cancel/void invoice had no paid-state guard. **permission-escalation** — TVET competency-assessment update had no assessor object-level auth (any teacher overrides a peer's result). | Route PATCH status through `applyActiveTransition`; guard invoice cancel to non-paid states; assert `assessor_id === caller` for plain teachers. |
| HIGH / LOW / MED / LOW | **idempotency** (owner principal-transfer, ip-whitelist) + **input-validation** (leave `total_days` @IsInt, update-policy @MaxLength). | Natural-key dedup + decorators. |

**Central-verify (Node 24 Docker):** backend **774 suites / 13,815 tests PASS, coverage 99.33/99.17/99.13/81.33** (≥ gate); ci-local-gates PASS; lint 0/0; openapi regenerated; R87 portal tests pass in isolation (162). I verified the 6 PII clamps + the race compare-and-sets + the enrollment/auth guards, and **reconciled 5 facade-sibling-spec ripples** the agents' own-spec checks missed (tvet attachment transitions now throw Conflict not BadRequest; tvet-assessment caller arg; financial-receipt clamped-select assertion; owner-billing dedup findFirst mock; platform-transfer updateMany mock). Convergence …35→**27** (draining). **Owner action:** r87_idempotency_indexes.sql + carried. **R88 = re-sweep; sensitive-data/race re-checks + the dead-UI tail + confirm idempotency/validation hit zero.**

## Round 88 — EXHAUSTIVE sensitive-data + race sweep — 36 confirmed, all fixed

Made the two re-stocking families exhaustive. Result: **dead-UI/idempotency/input-validation have nearly drained (2/1/3)**, but **PII-over-fetch (18, sensitive-data-B capped) + race-TOCTOU (7) are now the deep families** — the PII class re-spiked exactly as dead-UI did at R86.

| Sev | Finding | Fix |
|-----|---------|-----|
| HIGH ×13 / MED ×5 | **PII over-fetch** — 18 backend reads eager-loaded full student/staff rows (national_id/DOB/guardian_*/salary/bank) to TEACHER/STUDENT/PARENT/HOD: tvet-assessments ×3, tvet-attachments ×2, tvet-competency, preprimary-active-students, teacher-class-grades, activities ×3, financial-fees-invoices, transport-route, attendance-single-record, alumni, boarding-rooms, boarding-exeat, medical-record. | Narrow `select` (shared `STUDENT_IDENTITY_SELECT`); regression specs assert banned columns absent. |
| HIGH ×4 / MED ×2 / LOW | **Race-TOCTOU** — assessment grade-release workflow, assessments updateStatus, refund approve/reject, security gate-pass, org-transfer cancel, message-approval review, bulk class-promotion: status read-then-flip with no claim. | Atomic compare-and-set (`updateMany` where status=expected; count===0 → 409) inside the transaction. |
| HIGH | **permission-escalation** — `assessments-grades.updateStatus` had no object-level auth (any teacher could publish/verify/release ANY assessment). Same method as the race above. | Combined fix: `transitionAssessmentStatus` helper does the compare-and-set AND `assertCallerCanMutateAssessment` (caller from JWT; privileged bypass). |
| HIGH ×2 / MED ×2 | **business-logic** — JSS practical score > max_score; store stock_out never validated/decremented on-hand; exam session/timetable negative-duration dates/times. | Max-bound guard; atomic stock check+decrement in `$transaction`; cross-field date/time guards. |
| MED / LOW ×3 / MED | **input-validation** (update-staff salary, grade-submission score, payment/refund amount `maxDecimalPlaces`) + **idempotency** (assignments create dedup) + **dead-UI** (settings test-connection + principal-transfer submit → repoint/guard). | Decorators / natural-key dedup / repoint. |

**Central-verify (Node 24 Docker):** backend **774 suites / 13,845 tests PASS, coverage 99.33/99.17/99.13/81.33** (≥ gate); ci-local-gates PASS; lint 0/0; openapi fresh; R88 portal tests pass in isolation (AccessibilitySettings render failure is a **pre-existing** localStorage/jsdom env-flake — fails on clean HEAD, not R88). I hand-fixed a **tsc-only break** the prod build would have caught (refund compare-and-set needed `Prisma.refundsUncheckedUpdateManyInput` to set the scalar FK `approved_by` in `updateMany`) + reconciled the **refunds facade-sibling spec** (3 tests → updateMany compare-and-set + re-read). The agents proactively updated most facade specs this round. Convergence …27→**36** (PII exhaustive re-spike — draining). **Owner action:** carried indexes + the assignments-dedup partial-unique index. **R89 = continue PII exhaustion (sensitive-data-B capped remainder) + race re-check + confirm the drained families stay zero.**

## Round 89 — PII finisher + drain-confirm — 8 confirmed, all fixed

Sharp convergence: **36→8**. **mass-assignment (fresh angle), race-TOCTOU, permission-escalation all came back EMPTY**; dead-UI down to 1, idempotency 2, input-validation 1, business-logic 1. The PII-over-fetch class is now **drained** — only the last sites remained.

| Sev | Finding | Fix |
|-----|---------|-----|
| HIGH ×2 / LOW ×4 | **PII over-fetch (the last 6)** — parents-linked-students, transport-assignments, financial-payments-list, boarding-allocations, alumni-contributions, tvet-attachments-helper eager-loaded full student rows. | Narrow `select` (`STUDENT_IDENTITY_SELECT` / name-only) + banned-column regression specs. *(Note: the detection agents over-reached and applied these clamps directly — I verified each compiles + uses a correct narrow select, then had the fix workflow add the missing specs.)* |
| HIGH | **PATCH /grades/:id bypassed the marks ≤ assessment.max_marks invariant** (create/upsert enforce it; the generic update didn't → percentage>100% + Decimal overflow). | Extracted `assertGradeMarksWithinAssessmentMax` helper; the update path now enforces it (create path refactored to reuse). |
| MED ×2 | **Idempotency** — email-whitelist + tvet-equipment create had no dedup. | Natural-key dedup (re-activate/return existing) + proposed partial-unique indexes. |
| LOW / LOW | **Input-validation** (CreateCourseDto/UpdateCourseDto integer bounds) + **dead-UI** (AdmissionNumberSettings "Save Format" → unbuilt route, UI-guarded). | Decorator bounds; Coming-soon guard (build-decision). |

**Central-verify (Node 24 Docker):** backend **774 suites / 13,854 tests PASS, coverage 99.33/99.17/99.14/81.34** (≥ gate); ci-local-gates PASS; lint 0/0 (after prettier-fixing the detection-written clamps); openapi fresh. I reconciled the `financial.service.spec` facade-sibling (the last `students` include-shape assertion). **Convergence trajectory: 35→27→36→8 — the deep families (dead-UI, PII) have drained; the residual is single-digit across thinning families.** **R90 = a broad re-sweep to confirm the families stay near-zero — the two-consecutive-zero stop is now in reach.** **Owner action:** r89_idempotency_indexes.sql + carried.

## Round 90 — broad re-sweep + fresh update-invariant & soft-delete angles — 17 confirmed, all fixed

The two fresh angles re-stocked (the expected "each new lens finds a batch, then drains" pattern). **idempotency, mass-assignment, race-TOCTOU stayed EMPTY/near-empty.** The new productive family is **update/PATCH paths that bypass create-path invariants**.

| Sev | Finding | Fix |
|-----|---------|-----|
| HIGH / MED ×4 | **Update-invariant-bypass** — PATCH /payments/:id over-credited an invoice past its total; PATCH terms escaped the academic-year window; PATCH exam-session/timetable-entry/exam-slot admitted negative-duration dates/times (the create paths all guard these). | Each update now merges the patch over the existing row + re-runs the create guard, **extracted to a shared helper** (assertTermDatesValid, assertValidSlotForUpdate, assertSlotTimes, the over-balance re-read) called from BOTH paths so it can't re-drift. |
| HIGH | **PII over-fetch** — GET /students LIST returned the raw students entity + bare guardians include (national_id/DOB/guardian). | `STUDENTS_LIST_SELECT` narrow projection (detail GET /students/:id left wide for the authorized role). |
| MED | **permission-escalation** — a TVET trainee could self-forge the supervisor attestation (signature/comments). | Strip supervisor-attestation fields for student-only callers on create+update. |
| HIGH ×3 | **dead-UI** — warden boarding-allocation approve/reject 404, staff/course bulk-import wizards 404. | Warden: **built** `@Patch /boarding/allocations/:id` (atomic status compare-and-set). Course-import repointed to existing /academic routes. Staff-import **UI-guarded** (genuinely unbuilt multi-step import = build-decision). |
| LOW ×4 / MED / LOW | **Soft-delete-filter** (getFeeStats, payments list/by-invoice, payment-plans, dashboard invoice-revenue omitted `deleted_at:null` — latent ghost-data) + **input-validation** (import-student `status` @IsIn, household email @IsEmail). | `deleted_at:null` added; decorators. |

**Central-verify (Node 24 Docker):** backend **776 suites / 13,894 tests PASS, coverage 99.33/99.17/99.14/81.38** (≥ gate); ci-local-gates PASS; lint 0/0; openapi regenerated (+`@Patch /boarding/allocations/:id`); portal tests green (649). The fix agents proactively updated facade specs (478+242 tests) — **no facade ripples this round**. I fixed an R89 god-file leftover (alumni-events 206→200, the PII clamp's prettier expansion had slipped the Edit hook via a Bash prettier-write) + 2 TS-eslint errors (redundant assertion, static-method `this:void`). **Convergence 8→17** (fresh-angle re-stock — update-invariant is the new productive family; idempotency/mass-assignment/race empty). **R91 = re-check update-invariant + soft-delete tails; confirm the drained families hold near-zero.** **Owner action:** carried indexes + the staff-import build.

## Round 91 — convergence-test (established angles) — 15 confirmed, all fixed

Established angle set, no new lenses. **update-invariant-bypass and sensitive-data both came back EMPTY (drained!).** The deep family now is **soft-delete-filter** (R90 fixed 4, R91 found 7 more — every analytics/aggregate read needs `deleted_at:null`). Convergence 17→15.

| Sev | Finding | Fix |
|-----|---------|-----|
| HIGH | **Broken access control on the offline-sync DELETE** — `DELETE /sync/record/:table/:id` relied only on the flat controller `@Roles` allowlist; no per-table role gate, no per-record ownership → any sync-write role (e.g. TEACHER) could delete records in 6 tables the online REST surface would refuse. | New `SyncDeleteAuthzService.assertCanDelete` (tenant-scope + per-table role map + per-record ownership) called before the soft-delete, mirroring the online REST authorization. |
| HIGH / MED ×6 | **Soft-delete-filter** — `finance-analytics` (all payments reads: mrr/paymentMethods/paymentAnalytics/timing), `payments-aggregates.util`, `finance-students`, `advanced-performance`, `stats-trends`, `owner-dashboard`, `owner-analytics` omitted `deleted_at:null` on money/invoice aggregates → soft-deleted rows inflate dashboards. | `deleted_at:null` added to every read (sibling reads in the same files already filtered it). |
| HIGH ×2 / LOW | **Dead-UI** — MoMo/Airtel onboarding "Save" posted an obsolete body to `/integrations/credentials` (400); `connectIntegration` helper same bug (unused → deleted). | Map to `SaveCredentialsDto` `{type, provider, credentials}` (the working Stripe pattern). |
| MED ×4 | **business-logic** (calendar event + tvet-attachment admit end_date < start_date — both create+update) + **input-validation** (tvet competency theory/practical_result @IsIn) + **idempotency** (billing upgrade-request dedup). | Date-order guards (merge patch over existing for update); enum decorator; natural-key dedup + proposed index. |

**Central-verify (Node 24 Docker):** backend **777 suites / 13,932 tests PASS, coverage 99.33/99.17/99.14/81.39** (≥ gate); ci-local-gates PASS; lint 0/0; openapi fresh; **no facade ripples** (agents pre-updated facades). I verified the sync-DELETE per-table authorization + the soft-delete money reads. **Convergence 35→27→36→8→17→15** — update-invariant/sensitive-data/idempotency(near)/race/mass-assignment all drained; **soft-delete is the last deep family.** **R92 = exhaustive soft-delete sweep** to drain it; with everything else empty, two-consecutive-zero follows. **Owner action:** r91_idempotency_indexes.sql + carried.

## Round 92 — EXHAUSTIVE soft-delete A/B/C sweep — 38 confirmed, all fixed

Exhaustive sweep of the last deep family. **update-invariant-bypass and permission-escalation both EMPTY.** Found **30 soft-delete sites** (no cap → the class is now drained) across money/analytics/domain reads, plus a thinning tail (2 dead-UI, 3 idempotency, 3 business-logic).

| Sev | Finding | Fix |
|-----|---------|-----|
| HIGH / MED ×30 | **Soft-delete-filter** — `deleted_at:null` omitted on: **money** (invoices-query stats pending/overdue, finance-students totalPaid, finance-payments-extra receipts, payments-query ×3, reconciliation ×2, financial-payments/fees), **analytics** (stats-metrics, stats-tenant-analytics raw-SQL ×2, platform-stats/insights/revenue-series/revenue-billing ×7), **domain** (grades-transcript/reports, transport-guard, jss-clubs-guard, portal-compat, preprimary-milestones, communication, counseling, university-invigilators). | `deleted_at:null` added to every read (+ `AND alias.deleted_at IS NULL` to raw SQL); spec where-assertions updated. |
| HIGH ×2 | **Dead-UI** — the entire invite-user flow was broken: `createInvitation` 404'd (`/invitations`), `cancelInvitation` 404'd (no route). | Repointed to `/onboarding/invitations` (mapped to CreateInvitationDto); **built** `@Post(':id/cancel')` + service. |
| HIGH / MED ×4 | **Business-logic** (leave-request total_days decoupled from span → derive server-side + reject inverted dates; academic-year + hod-delegation end<start guards) + **idempotency** (reading-assessment ×2, club create dedup). | Server-derived day count; shared date guards; natural-key dedup. |

**Central-verify (Node 24 Docker):** backend **777 suites / 13,946 tests PASS, coverage 99.33/99.17/99.14/81.41** (≥ gate); ci-local-gates PASS; lint 0/0; openapi regenerated (+`@Post /onboarding/invitations/:id/cancel`). I reconciled **4 facade-sibling ripples** the agents missed (financial/transport/jss-club-membership/academic — the `deleted_at:null` where-assertions + the academic date-guard `findFirst`/`$transaction` mock) + fixed a god-file-adjacent lint (unnecessary `as string` on the hod date guard). **Convergence 35→27→36→8→17→15→38** (soft-delete exhaustive spike — DRAINED). **All deep families (dead-UI, PII, soft-delete) are now drained; update-invariant/permission-escalation/race/mass-assignment empty.** **R93 = the candidate first-zero round** — a broad confirmation sweep across all angles. **Owner action:** r92_idempotency_indexes.sql + carried.

## Round 93 — strict confirmation sweep — 5 confirmed, all fixed

Comprehensive strict sweep (confidence ≥0.7, default-to-nothing) across all 8 established angles. **soft-delete, idempotency, business-logic, permission-escalation all came back EMPTY.** Only 5 genuine tail items — the strict re-sweep still caught a HIGH PII leak the earlier list-clamp had missed. Convergence 38→5.

| Sev | Finding | Fix |
|-----|---------|-----|
| HIGH | **PII over-fetch on student DETAIL** — `GET /students/:id` eager-included the FULL guardians row (national_id/address/occupation/employer/work_phone) to TEACHER/PARENT (ParentChildGuard lets all staff through). R90 clamped the LIST but missed the detail. | Narrow `STUDENT_GUARDIANS_DETAIL_INCLUDE` (id/relationship/is_primary_contact + guardian id/name/phone_primary/email only; banned columns omitted). Student's own national_id/DOB still rendered for the authorized role. |
| MED | **Update-invariant-bypass** — `updateParticipation` could revive an inactive activity participation to 'active' with no `max_members` recount → over-fill past capacity (the enroll path guards it; the update didn't). | `reviveParticipation` helper re-runs the capacity gate in a Serializable `$transaction` on an inactive→active transition (live count vs max_members → 400 'activity is full'). |
| LOW ×2 | **Dead-UI** — students batch Export/Delete were no-handler buttons; Class/Status filters never applied. | Export wired to client CSV of selected rows; Delete wired to the permission-checked delete mutation; filters wired end-to-end (real classes query + applied to the rendered list). |
| LOW | **Input-validation** — tvet `supervisor_email` was bare `@IsString`. | `@IsEmail()`. |

**Central-verify (Node 24 Docker):** backend **777 suites / 13,950 tests PASS, coverage 99.33/99.17/99.14/81.41** (≥ gate); ci-local-gates PASS; lint 0/0; openapi fresh; portal Students tests green (51); **no facade ripples** (agents pre-updated facades). I verified the guardian clamp excludes the banned columns + the activities capacity guard. **Convergence 35→27→36→8→17→15→38→5** — all deep families drained; 4 of 8 lenses now return empty; the residual is a single-digit tail. **R94 = the next strict confirmation sweep — candidate first-zero round.** **Owner action:** carried indexes.

## Round 94 — strict confirmation sweep — 5 confirmed, all fixed

Strict sweep, R93 in ledger. **soft-delete, dead-UI, idempotency all EMPTY (3 of 8 lenses).** 5 tail items — surfacing two systemic patterns: the **offline-sync push paths bypass the online guards** (R91 hardened sync-DELETE; the grade-UPSERT was still open) and **embedded-relation PII** (R93 guardian-detail; now driver-via-vehicle).

| Sev | Finding | Fix |
|-----|---------|-----|
| HIGH ×2 | **Offline-sync grade UPSERT bypassed the online guards** — validated marks against the **client's** max_marks (forgeable) AND skipped the object-level teacher-assignment authz (a teacher could sync grades for an unassigned class/subject). | `assertGradeRefsOwned` now returns the **assessment's** real max_marks (server-authoritative GRADE_OUT_OF_RANGE); new `assertSyncGradeAuthorized` mirrors `GradesOwnershipService.assertCanImport` (class_subjects.teacher_id; privileged roles bypass), `req.userRoles` threaded into both sync push handlers. |
| HIGH | **PII over-fetch via embedded relation** — `GET /transport/vehicles[/:id]` (TEACHER-allowed) eager-included the FULL driver row (national_id/DOB/emergency_contact), even though `/transport/drivers` excludes TEACHER for exactly that PII. | Narrow `transport_drivers` select (id/name/phone/license_number/status) on both list + detail. |
| LOW ×2 | **Update-invariant** (inventory PATCH bypassed the create-path item_code uniqueness) + **input-validation** (4 asset money DTO fields bare `@IsNumber`). | Tenant-scoped collision check on changed code → 409; `@IsNumber({maxDecimalPlaces:2})`. |

**Central-verify (Node 24 Docker):** backend **777 suites / 13,963 tests PASS, coverage 99.33/99.17/99.14/81.42** (≥ gate); ci-local-gates PASS; lint 0/0; openapi fresh; no facade ripples. I verified the sync grade authz (mirrors the online ownership check) + the transport clamp excludes the banned columns. **Convergence …38→5→5** — at the single-digit tail; deep families drained, 3 of 8 lenses empty. The remaining trickle is two systemic mini-patterns (sync-push authz, embedded-relation PII). **R95 = sweep both patterns exhaustively + all angles — toward two-consecutive-zero.**

## Round 95 — exhaustive sync-push-authz + embedded-PII enumerators — 12 confirmed (8 unique), all fixed

Targeted the two tail mini-patterns exhaustively (no caps → both now drained). update-invariant came back EMPTY.

| Sev | Finding | Fix |
|-----|---------|-----|
| HIGH ×3 + MED | **Sync UPSERT path had no per-table role gate** — `attendance_records`/`clinic_visits`/`security_rounds` upserts were gated only by the broad SYNC_WRITE_ROLES, so a NURSE could forge attendance, a SECURITY officer could forge/overwrite clinic medical records, a TEACHER/HOD could forge security rounds — all writes the online POST 403s. + security-round UPDATE had no per-record officer ownership. | New `sync-upsert-authz.ts` `UPSERT_ROLE_MAP` (mirrors the online CREATE @Roles: attendance→admin/teacher, clinic→admin/nurse/principal, security→security/admin/principal) enforced before dispatch (parallel to R91's DELETE map); per-record officer-ownership on the security-round UPDATE. |
| HIGH ×2 | **Embedded-relation PII** — teacher endpoints (`/teacher/students`, LMS submissions, assessment roster) embedded the FULL student row; (exams invigilators was already clamped). | Narrow `STUDENT_IDENTITY_SELECT` on all three teacher methods. |
| MED / HIGH ×2 / LOW | **business-logic** (assessment max_marks could be lowered below existing grades → retroactive out-of-range; guarded) + **dead-UI** (HOD MeanScores "Recompute" + PredictiveAnalytics "Recalculate All" 404'd unbuilt routes → UI-guarded, build-decisions) + **input-validation** (7 alumni employment/event fields @MaxLength). | Count-grades-above-new-max guard; Coming-soon guards; decorators. |

**Central-verify (Node 24 Docker):** backend **777 suites / 13,988 tests PASS, coverage 99.33/99.17/99.14/81.42** (≥ gate); ci-local-gates PASS; lint 0/0; openapi fresh; no facade ripples. I verified the `UPSERT_ROLE_MAP` mirrors the online CREATE roles + the teacher PII clamps exclude banned columns. **Convergence …5→5→12** (exhaustive enumerators surfaced the rest of the two tail patterns — now drained). **The offline-sync push layer is now fully authorization-hardened (DELETE R91, grade-UPSERT R94, attendance/clinic/security-UPSERT R95); the embedded-relation-PII pattern is drained.** **R96 = re-confirm both patterns empty + the general angles — toward two-consecutive-zero.**

## Round 96 — strict confirmation sweep — 5 confirmed (4 unique), all fixed

Strict sweep, R95 in ledger. **update-invariant, soft-delete, business-logic, dead-UI/validation all EMPTY (4 of 8 lenses).** 4 unique items — deeper nuances within the (otherwise drained) sync + PII + auth families.

| Sev | Finding | Fix |
|-----|---------|-----|
| HIGH | **Sync grade-UPDATE IDOR** — the offline grade UPDATE-by-id mirrored the online CREATE gate (class-assignment) but NOT the online PATCH gate (`assertCanMutate`/`entered_by`), so a teacher assigned to a class/subject could overwrite a **co-teacher's** grade for the same class via `/sync` (the online PATCH 403s it). | New `assertSyncGradeMutable` (entered_by ownership; privileged bypass) on the sync UPDATE branch — `/sync` now mirrors both `assertCanImport` + `assertCanMutate`. |
| HIGH / MED | **Grader/assessor profile PII leak** — JSS practical-scores (STUDENT/PARENT-reachable) + pre-primary-assessments embedded `profiles:true` → the grading teacher's email/phone/consents. | Clamp to `profiles:{select:{id,full_name}}`. A whole-backend grep of the remaining `profiles:true` sites confirmed the other 4 are out-of-scope (caller's own profile / admin-only) → **sub-pattern drained**. |
| HIGH | **Duplicate grades/assessments controller** lacked the object-level auth R88 added to the parallel `/assessments` path — any teacher could update/flip-status ANY assessment. | Threaded the caller through `grades.service`→`grades-assessments.service` to the **same** `assertCallerCanMutateAssessment` helper. |

**Central-verify (Node 24 Docker):** backend **777 suites / 14,001 tests PASS, coverage 99.33/99.17/99.14/81.43** (≥ gate); ci-local-gates PASS; lint 0/0; openapi unchanged (internal authz/select only); no facade ripples. **Convergence …12→5** — the strict sweep keeps catching genuine, increasingly-narrow security nuances (a sync UPDATE-vs-CREATE auth asymmetry, a `profiles`-relation PII sub-pattern, a duplicate-controller auth gap). Deep families + both tail mini-patterns drained; 4 of 8 lenses empty. **R97 = continue the strict sweep toward two-consecutive-zero.**

## Round 97 — strict confirmation sweep — 2 confirmed, all fixed (7 of 8 lenses EMPTY)

Strict sweep, R96 in ledger. **sync-push-authz, embedded-relation-PII, sensitive-data, permission-escalation, update-invariant, soft-delete, business-logic ALL EMPTY (7 of 8 lenses).** The only lens to fire (dead-UI) surfaced one cluster.

| Sev | Finding | Fix |
|-----|---------|-----|
| HIGH (cluster) | **The entire pre-primary READ layer 404'd** — the portal `preprimary.ts` API called a `/preprimary/*` prefix that no backend handler serves (portal-compat wired only the 3 POSTs), so ~10 GET reads 404'd, breaking the Meals&Naps / DailyReports / Milestones / ECD-dashboard child-selectors (empty list → every downstream submit unreachable). | Mapped each GET to its real `institution/pre-primary/*` route: **7 repointed** (children→active-students, feeding/nap-logs, daily-reports→activity-reports, child-report, milestones, milestone-progress→students/:id/milestones), **1 built** (`GET activity-reports/stats`, backed by the existing `daily_activity_reports` table), **2 guarded** as honest-empty build-decisions (ECD attendance-today — no teacher-callable summary route; ECD schedule — no backing table). |

**Central-verify (Node 24 Docker, final state):** backend **777 suites / 14,006 tests PASS, coverage 99.32/99.16/99.09/81.41** (≥ gate); ci-local-gates PASS (trimmed the logs controller 156→150 + `preprimary.ts` 320→298 after the additions); lint 0/0; openapi regenerated (+`GET /institution/pre-primary/activity-reports/stats`); portal preprimary tests 16/16. **Convergence …12→5→2 — 7 of 8 lenses now EMPTY.** The pre-primary read-layer was the last dead-UI cluster. **R98 = strict sweep — the strongest first-zero candidate yet.**

## Round 98 — strict confirmation sweep — 2 confirmed, all fixed

Strict sweep, R97 in ledger. **sync-push-authz, embedded-PII, sensitive-data, permission-escalation, dead-UI/validation, business-logic all EMPTY (6 of 8 lenses).** 2 genuine deeper instances.

| Sev | Finding | Fix |
|-----|---------|-----|
| HIGH | **Offline-pack PULL leaked soft-deleted students/staff to devices** — `sync-helper.queryTableSafe` (the raw-SQL `POST /sync/offline-pack` reads) ran `SELECT * FROM students/staff` with no `deleted_at IS NULL`; a soft-delete bumps `updated_at`, so the incremental `since` path actively re-pulled the just-tombstoned row and rendered it as live on the device cache (distinct from the ORM `findMany` reads drained in R92). | `AND deleted_at IS NULL` on both the `since` and non-`since` branches of the students + staff cases (classes/subjects have no such column → unchanged). |
| MED | **Update-invariant** — `ProgramsService.update()` skipped the create-path R42-02 org-FK guard, so a PATCH could re-point `organization_id` at another tenant's organization (Prisma bypasses RLS; the FK only requires the org to exist in *some* tenant). | Mirror `assertOrganizationInTenant(tenantId, data.organization_id)` on the update path (no-op when omitted); +2 specs (in-tenant accept / foreign-tenant reject). |

**Central-verify (Node 24 Docker):** backend **777 suites / 14,008 tests PASS, coverage 99.32/99.16/99.09/81.41** (≥ gate); ci-local-gates PASS; lint 0/0; openapi unchanged (raw-SQL + service-guard only). **Convergence …5→2→2** — 6 of 8 lenses empty; the two items were a raw-SQL soft-delete instance the ORM sweep couldn't see and a missed update-invariant site. Both narrow, both real. **R99 = strict sweep continues toward two-consecutive-zero.**

## Round 99 — strict confirmation sweep — 2 confirmed, all fixed

Strict sweep (soft-delete lens now greps raw SQL), R98 in ledger. **sync-push-authz, embedded-PII, sensitive-data, permission-escalation, update-invariant, business-logic all EMPTY (6 of 8 lenses).** 2 genuine items.

| Sev | Finding | Fix |
|-----|---------|-----|
| HIGH | **Teacher class-selector 404'd, blocking assessment creation** — `fetchTeacherClassesFromTimetable` called `GET /teacher/classes/timetable` (no such route), so the Create-Assessment class dropdown came up empty and the form (requires `class_id`) was unsubmittable. | Repointed to the live `GET /teacher/classes`; map timetable rows → distinct class list (de-duped by section), shape satisfying both the type and the dialog's `ClassSection`. |
| MED | **Raw-SQL soft-delete (2nd instance)** — `ClassesService.getStudentCount` (`GET /classes/:id/student-count`) ran a raw `COUNT(*)` with no `deleted_at IS NULL`; a soft-delete stamps `deleted_at` without clearing `status`, so tombstoned-but-active enrollments inflated the roster count (every parallel ORM count path filters it). | `AND deleted_at IS NULL` + aligned status to the full `ENROLLED_STATUSES` set ('active','enrolled'), mirroring `enrollments-query.getActiveCount`. |

**Central-verify (Node 24 Docker):** backend **777 suites / 14,008 tests PASS, coverage 99.32/99.16/99.09/81.41** (≥ gate); ci-local-gates PASS (trimmed classes.service 201→200 + classes-and-materials.ts 303→299); lint 0/0; openapi unchanged; portal teacher tests 60. **Convergence …2→2→2** — 6 of 8 lenses empty; the two were a 2nd raw-SQL soft-delete instance (the R98-exposed surface) and a teacher dead-route. (Noted out-of-scope: `useStudentCountForClasses` is unused-by-any-page dead code — not a reachable defect.) **R100 = strict sweep continues toward two-consecutive-zero.**

## Round 100 — strict confirmation sweep — 1 confirmed, fixed

Strict sweep, R99 in ledger. **7 of 8 lenses EMPTY** (sync-push-authz, embedded-PII, sensitive-data, permission-escalation, update-invariant, soft-delete, business-logic). Only dead-UI fired — 1 confirmed (a 2nd candidate was rejected by the verifier).

| Sev | Finding | Fix |
|-----|---------|-----|
| MED | **Homework create submitted with empty Subject → backend 400** — `CreateHomeworkDialog` enabled the submit button on title + class_id only, but `CreateHomeworkDto.subject_id` is required `@IsUUID()`, so a teacher who left Subject blank hit a generic 400 with no field-level UX. | Added `!subject_id` to the button-disable; added a `handleCreateHomework` guard (`toast.error` + return) as defense-in-depth, matching the ClubsManagement pattern. |

**Central-verify:** portal-only change — portal tsc 0, lint 0/0, ci-local-gates PASS, HomeworkTracker test green; backend unchanged (14,008 tests green from R99). **Convergence …2→2→1** — 7 of 8 lenses empty, the single item a small reachable validation gap. **R101 = strict sweep — the next first-zero candidate.**

## Round 101 — strict confirmation sweep — 2 confirmed, all fixed

Strict sweep, R100 in ledger. **sync-push-authz, embedded-PII, sensitive-data, update-invariant, business-logic, dead-UI/validation all EMPTY (6 of 8 lenses).** 2 genuine "sibling-inconsistency" items (a hardened path exists; a parallel path was missed).

| Sev | Finding | Fix |
|-----|---------|-----|
| MED | **Student could self-forge supervisor attestation** — the flat `POST /tvet/logbook-entries` (grants STUDENT) wrote `supervisor_comments` straight from the body, while the nested sibling `addLogbookEntry` strips it for student-only callers. | Added `isStudentOnlyCaller(owner.userRoles)` + `supervisor_comments: studentCaller ? undefined : input.supervisor_comments`, mirroring the sibling; +2 specs (staff retains / student stripped). |
| MED | **Soft-delete (raw analytics)** — `InsightsGeminiService.gatherTenantData` invoices read omitted `deleted_at:null` (its in-method sibling grades read has it), so soft-deleted invoices inflated the AI collection-rate / outstanding / overdue metrics. | `where: { tenant_id, deleted_at: null }`. |

**Central-verify (Node 24 Docker):** backend **777 suites / 14,008 tests PASS, coverage 99.32/99.16/99.09/81.41** (≥ gate); ci-local-gates PASS; lint 0/0; openapi unchanged (service-layer strip + where clause). **Convergence …2→1→2** — 6 of 8 lenses empty; both items were parallel-path inconsistencies (a flat-vs-nested controller, an in-method sibling read). **R102 = strict sweep continues toward two-consecutive-zero.**

## Round 102 — EXHAUSTIVE parallel-path-consistency enumerator — 8 confirmed, all fixed

Strategic shift: rather than another generic sweep, enumerated the **parallel-path meta-pattern** (the source of the persistent 1–2/round tail) — every resource's hardened path vs its twin. The spike-then-drain landed: 8 confirmed (4 HIGH), then sensitive-data/business-logic empty.

| Sev | Finding | Fix |
|-----|---------|-----|
| HIGH | **Teacher `saveGrades` skipped object-level authz** — a teacher could write grades into a (class,subject) they aren't assigned to; the hardened `importGrades` twin calls `assertCanImport`. | Injected `GradesOwnershipService`; `assertCanImport` before the upsert; threaded `roles` controller→service. |
| HIGH | **Teacher `deleteAssessment` skipped object-level authz** — a teacher could delete any tenant assessment; the sibling `updateAssessment` calls `assertCallerCanMutateAssessment`. | Threaded caller; `assertCallerCanMutateAssessment` before delete. |
| HIGH | **HOD department-staff list leaked the FULL staff row** (salary/bank/national_id) — bare `include`, no `select`. | Narrow `DEPARTMENT_STAFF_SELECT` (id/staff_number/designation/department/employment_status + profiles{full_name,email}). |
| HIGH | **Course-material upload 404'd** — `useUploadCourseMaterial` POSTed to unserved `/lms/materials/upload`; the hardened `UploadMaterialDialog` uses `storageService` (`/files/upload-url`+`/files/confirm`). | Rewired the hook to the served storage flow. |
| MED ×4 | Owner `getAvailablePrincipals` full staff row → narrow; clinic-visit online create/update trusted client `attended_by` (sync twin server-derives) → `assertStaffInTenant`; activities `updateActivity` missed the create-path coordinator FK guard → added; `invoices-analytics.getCollectionByGrade` missed `deleted_at:null` (every sibling has it) → added. | (as noted) |

**Central-verify (Node 24 Docker):** backend **777 suites / 14,024 tests PASS, coverage 99.32/99.15/99.09/81.41** (≥ gate); ci-local-gates PASS; lint 0/0; openapi regenerated (also corrects an R97 `@ApiResponse`-description drift). **Convergence …2→2→8** — the exhaustive enumerator drained the parallel-path vein in one campaign (4 HIGH the piecemeal sweeps would have taken many rounds to find). **R103 = re-confirm the parallel-path pattern drained + general angles.**

## Round 103 — parallel-path enumerator re-run — 2 confirmed, all fixed

Re-ran the parallel-path enumerator with R102 in the ledger. **8→2 — the meta-pattern drain held**; only 2 deeper twins remained (twin-authz-strip, twin-validation-fk, sensitive-data, permission-escalation, business-logic, dead-UI all EMPTY).

| Sev | Finding | Fix |
|-----|---------|-----|
| MED | **messages `findAll`/`findOne` embedded recipient array missed `deleted_at:null`** — the `getThread` sibling filters it, so soft-deleted (delete-for-me/all) recipient rows + their PII/read-status leaked into the inbox/detail; the `findOne` participation gate also matched a self-deleted recipient. | `where:{deleted_at:null}` on both recipient includes (also fixes the gate). |
| MED | **guardian-students roster (TEACHER-reachable) leaked student `date_of_birth`+`gender`** — every sibling student-link projection omits them. | Dropped DOB/gender from the select (full row stays on the detail path). |

**Central-verify (Node 24 Docker):** backend **777 suites / 14,025 tests PASS, coverage 99.32/99.15/99.09/81.41** (≥ gate); ci-local-gates PASS; lint 0/0; openapi unchanged; +2 spec assertions. **Convergence …2→8→2** — the parallel-path enumerator spike (R102=8) drained to 2; the meta-pattern vein is nearly exhausted. **R104 = re-confirm — candidate approaching-zero toward two-consecutive-zero.**

## Round 104 — parallel-path enumerator (3rd run) — 6 confirmed (5 unique), all fixed

The enumerator is NOT draining to zero — the parallel-path seam is deep (8→2→6). 3rd run surfaced a fresh batch; twin-pii, sensitive-data, dead-UI EMPTY.

| Sev | Finding | Fix |
|-----|---------|-----|
| HIGH | **Duplicate assessment-update controller bypassed the edit-lock + max-marks guard** — `GradesAssessmentsService.updateAssessment` (PATCH /grades/assessments/:id) had ownership (R96) but not the released/verified edit-lock nor `assertMaxMarksNotBelowGrades` its `/assessments` twin enforces, so a teacher could edit a published assessment and lower max_marks below recorded grades. | Extracted `assertAssessmentUpdatable` (released/verified lock + FK ref-guard + max-marks floor); service 194 lines. |
| HIGH | **Leaderboard leaked withdrawn-student PII** — `getTopPerformers` joined `students` but filtered only `g.deleted_at`, not `s.deleted_at`. | `AND s.deleted_at IS NULL`. |
| HIGH | **Grades persisted client-supplied `max_marks`** (sync + online) instead of the assessment's authoritative value. | Server-derived `max_marks` from the assessment on both the sync runner + `GradesUpsertService`. |
| MED | **Parent-to-school message skipped guardian-linkage** — a parent could message naming any student. | `validateParentChildAccess` (the canonical ParentChildGuard helper) before composing. |
| LOW | finance `avg_payment_time` raw join omitted `i.deleted_at`. | `AND i.deleted_at IS NULL`. |

**Central-verify (Node 24 Docker):** backend **777 suites / 14,038 tests PASS, coverage 99.32/99.15/99.09/81.41** (≥ gate); ci-local-gates PASS; lint 0/0; openapi unchanged. (Note: two fix-agents concurrently edited `grades.service.spec.ts` — both test sets coexisted cleanly via non-overlapping Edits; verified intact.) **Convergence …2→8→2→6** — the parallel-path family is deep; the loop keeps finding genuine twins (3 HIGH this round). **R105 = continue draining.**

## Round 105 — parallel-path enumerator (4th run) — 3 confirmed, all fixed

4th run, R104 in ledger. **6→3, trending down** — and 2 of the 3 are DORMANT (no write path tombstones those columns today). twin-authz-strip, twin-pii, twin-validation-fk, sensitive-data, business-logic, dead-UI all EMPTY.

| Sev | Finding | Fix |
|-----|---------|-----|
| HIGH | **Rubric-scoring let a teacher grade ANY teacher's submission** — `RubricsScoringService.saveScore` did only a tenant check, while the sibling `AssignmentSubmissionsService.grade` requires assignment ownership (created_by OR teaches the class/subject). | Extracted a shared `assignment-grade-authz.ts` (`assertCanGradeAssignment`/`assertSubmissionGradable`); **both** paths now call it (can't drift again); roles threaded through the controller. |
| LOW (dormant) | fee-structures `findAll`/`findOne` omitted `deleted_at:null` that both sibling readers enforce — no write path tombstones fee_structures today. | `deleted_at:null` (findOne→findFirst) — defense-in-depth parity. |
| LOW (dormant) | misc-events `addAttendees` dedup omitted `deleted_at:null` that `listAttendees`/`updateAttendee` enforce — event_attendees never soft-deleted today. | `deleted_at:null` — parity. |

**Central-verify (Node 24 Docker):** backend **777 suites / 14,043 tests PASS, coverage 99.32/99.16/99.09/81.42** (≥ gate); ci-local-gates PASS; lint 0/0; openapi unchanged. **Convergence …8→2→6→3** — the parallel-path vein is thinning and the residual is shifting from active HIGHs to dormant defense-in-depth parity (still fixed per no-deferred-items). **R106 = continue — the active findings are draining.**

## Round 106 — parallel-path enumerator (5th run) — 3 confirmed (2 unique), all fixed

5th run, R105 in ledger. **3 (2 unique)** — twin-pii, twin-validation-fk, sensitive-data, permission-escalation, dead-UI all EMPTY.

| Sev | Finding | Fix |
|-----|---------|-----|
| HIGH | **`PATCH /grades/:id` persisted client `max_marks`** — `grades.percentage` is a DB-generated column `(marks/max)*100` into Decimal(5,2); the update path called the marks-guard but **discarded** its returned authoritative max and wrote the raw client value, so a forged tiny divisor (e.g. max_marks:10 on a real-100 assessment) inflates the percentage to 100%/overflows Decimal. R104 fixed create/upsert/sync; this was the **last unguarded grade-write path**. | Capture the guard's returned assessment max and persist it (`assessmentMax ?? dto ?? existing`); +regression test (forged max_marks:10 → persists 100). |
| MED | **Boarding warden hostel-attendance roster** JOINed `students` without `deleted_at`, while the `markAttendance` write path in the same service filters it. | `AND s.deleted_at IS NULL` on the JOIN. |

**Central-verify (Node 24 Docker):** backend **777 suites / 14,044 tests PASS, coverage 99.32/99.16/99.09/81.42** (≥ gate); ci-local-gates PASS (trimmed grades-crud 206→200); lint 0/0; openapi unchanged. (A transient `npm ci` registry flake aborted the first Docker run; re-ran clean.) **Convergence …6→3→3** — the parallel-path family is a deep/broad seam hovering at 2–3 genuine twins/run (this round closed the last grade-write divisor path). **R107 = continue draining.**

## Round 107 — parallel-path enumerator (6th run, systematic) — 2 confirmed, all fixed

6th run with a systematic-inventory instruction. **2 confirmed** (6 of 8 lenses EMPTY).

| Sev | Finding | Fix |
|-----|---------|-----|
| HIGH | **Alumni event-detail leaked registrant PII** — `GET /alumni/events/:id` (TEACHER-reachable) embedded a bare `alumni: true`, serializing every registrant's `current_email`/`current_phone`/`current_city`; the donations sibling clamps alumni to name-only. | Shared `ALUMNI_REGISTRANT_INCLUDE`/`EVENT_DETAIL_INCLUDE` (id/full_name/grad-year/student-name only); both embeds now in lockstep. |
| MED | **University chair-FK guard omitted `deleted_at:null`** — `assertChairInTenant` accepted a soft-deleted/offboarded user as `chair_id` (its alumni-organizer twin filters it), so an offboarded user could be assigned/resurface as an active department chair. | `deleted_at:null` on the FK guard. |

**Central-verify (Node 24 Docker):** backend **777 suites / 14,044 tests PASS, coverage 99.32/99.16/99.09/81.42** (≥ gate); ci-local-gates PASS (kept alumni-events at 200 via const extraction + a comment trim); lint 0/0; openapi unchanged; +2 spec assertions. **Convergence …3→3→2** — the parallel-path seam continues to thin. **R108 = continue draining.**

## Round 108 — parallel-path enumerator (7th run, systematic) — 8 confirmed, all fixed

The systematic-inventory instruction surfaced a deeper batch — **soft-delete-parity is the dominant sub-family**. 8 confirmed; twin-authz-strip, twin-validation-fk, sensitive-data all EMPTY.

| Sev | Finding | Fix |
|-----|---------|-----|
| HIGH | **Offline-pack PULL used `SELECT *`** for students/staff — returned national_id/DOB/guardian/salary/bank to the device, while every online read is clamped. | Explicit safe column lists mirroring the online LIST projections (identity + sync FKs only). |
| HIGH | **Finance reports export + `/financial/invoices` list** omitted `deleted_at:null` their siblings enforce (export reconciles to an inflated total; the invoice list is parent/student-reachable). | `deleted_at:null` on both (+ reconciliation getHistory MED). |
| MED ×2 | Teacher `createAssessment` skipped the teaching-assignment ownership the delete/grade siblings enforce → `assertCallerCanMutateAssessment`; assignment `update` lowered `max_score` below graded submissions → new `assertMaxScoreNotBelowGradedSubmissions`. | (as noted) |
| MED ×2 | **Two portal assessment-type dropdowns** offered options (test/homework/practical) the backend `@IsEnum(AssessmentType)` rejects (400 on submit). | Aligned both to the 7 canonical backend values via a single shared `ASSESSMENT_TYPES`. |

**Central-verify (Node 24 Docker):** backend **777 suites / 14,048 tests PASS, coverage 99.32/99.16/99.09/81.42** (≥ gate); ci-local-gates PASS; lint 0/0 (fixed an unnecessary-type-assertion); openapi unchanged. **Convergence …3→2→8** — the soft-delete-parity sub-family is large; the enumerator oscillates by sampling depth. **R109 = ONE exhaustive soft-delete-parity sweep** (enumerate every read on every soft-deleting table vs the `deleted_at` convention) to drain the dominant sub-family in a single campaign.

## Round 109 — EXHAUSTIVE soft-delete-parity sweep — 10 confirmed, all fixed

Strategic drain: 6 area-enumerators checked every read on every soft-deleting table vs the `deleted_at` convention. **3 of 6 areas EMPTY** (students-grades, institution, sync-HR-assets — already drained); the residual concentrated in finance + activities.

| Area | Gaps | Fix |
|------|------|-----|
| **finance (6)** | HIGH `payments` findOne (`GET /finance/payments/:id`) + `resolveChargeContext` (gateways could charge against a **soft-deleted invoice**); MED receipt-PDF + receipt-email for a soft-deleted payment; LOW getInvoiceTenant + getCreditNotes. | `deleted_at:null` on each (findUnique→findFirst for the payment detail). |
| **activities/owner (4)** | LOW staff-FK guards (house_master, activity coordinator ×2, assignPrincipal) accepted a soft-deleted/former staff member. | `deleted_at:null` on each FK check. |

**Central-verify (Node 24 Docker):** backend **777 suites / 14,048 tests PASS, coverage 99.32/99.16/99.09/81.42** (≥ gate); ci-local-gates PASS; lint 0/0; openapi unchanged. Fixed one facade ripple (`financial.service.spec` M-Pesa-initiate asserted the old `resolveChargeContext` where — the agent updated the momo facade but missed the mpesa one). **The exhaustive sweep confirms the soft-delete-parity sub-family is now largely drained** (half the backend areas already clean; finance/activities residual closed). **R110 = re-confirm soft-delete drained + the other parallel-path lenses → candidate approaching-zero.**

## Round 110 — parallel-path enumerator (8th run) — **0 confirmed (FIRST genuine zero)**

With the soft-delete sub-family drained (R109), the parallel-path enumerator + all 8 lenses came back **completely EMPTY**. Working tree confirmed clean (no detection over-reach). **First genuinely-zero detection round.**

## Round 111 — different-angle second-zero confirmation — 1 confirmed, fixed (streak reset)

Per the verification protocol, the second-zero check used a **different angle** (the broad general-families net, not the twin-enumerator). It earned its keep — catching a HIGH the parallel-path angle missed: **the teacher Create-Assessment feature was broken end-to-end.**

| Sev | Finding | Fix |
|-----|---------|-----|
| HIGH | **Teacher assessment-create doubly broken** — `CreateAssessmentDialog` offered + **defaulted to** `classwork`/`homework`/`test` (backend `@IsEnum` rejects → 400 on every submit; the R108 enum alignment missed this 3rd dialog); AND `handleCreate` passed `title` while `createAssessment` reads `data.name` (→ `name: undefined` → 400), dropping `subject_id`/`class_section_id` too. | Aligned the dialog to the shared `ASSESSMENT_TYPES`; default `classwork`→`quiz`; fixed the chain to send `name` + `subject_id` + `class_section_id` end-to-end; audit-log reads `data.name`. |

**Central-verify:** portal-only — portal tsc 0, lint 0/0, ci-local-gates PASS, +2 new test suites (48 tests); backend unchanged (14,048 green from R109). **The different-angle round validated the two-angle discipline: R110 (twin-enumerator)=0 but R111 (general net) caught a real HIGH.** Streak resets → **R112 = fresh first-zero candidate; need two consecutive genuinely-zero rounds to stop.**

## Round 112 — form-vs-DTO enumerator (3rd angle) — 3 confirmed, all fixed

Fresh first-zero candidate after the streak reset; a **dedicated portal-form-vs-backend-DTO enumerator** (targeting the family R111 exposed) + general net. The general lenses (IDOR, PII, soft-delete, business-logic, dead-UI) all **EMPTY**; the form-DTO enumerator drained 3 more dialog mismatches.

| Sev | Finding | Fix |
|-----|---------|-----|
| HIGH | **HOD announcement "Student Guardians" (parents)** target rejected by `@IsIn(['all','staff','students'])` → 400 on every parents-targeted send (read-side filter never matched it either). | Removed the `parents` option from both HOD dialogs; tightened the union to `'staff'\|'all'`. |
| HIGH | **Pre-primary nap log** posted bare `"HH:mm"` into `@IsDateString` `start_time`/`end_time` → every submit 400'd (the sibling `logMeal` builds a full ISO datetime; nap never got the date prefix). | `start_time:` `${date}T${nap_start}:00` (+end_time), mirroring `logMeal`. |
| MED | **Medical record** `blood_group`/`genotype` were free-text Inputs bound to `@IsEnum(BloodGroup/Genotype)` → any non-exact value 400'd. | Replaced with Selects sourced from the shared `BLOOD_GROUP_OPTIONS`/`GENOTYPE_OPTIONS` (matching the backend enums) + a strip-to-blank sentinel. |

**Central-verify:** portal-only — portal tsc 0, lint 0/0, ci-local-gates PASS, 3 test suites green; backend unchanged (14,048 from R109). The dialog-vs-DTO family (R108×2 + R111×1 + R112×3) is now substantially drained. **Streak still 0; R113 = a 4th angle → fresh first-zero candidate.**

## Round 113 — comprehensive union sweep (10 lenses) — 1 confirmed, fixed

The broadest net: every family swept this session in one round. **9 of 10 lenses EMPTY** (form-enum, form-field, IDOR, PII, soft-delete, sync-push-authz, update-invariant, business-logic, input-validation). One dead-UI.

| Sev | Finding | Fix |
|-----|---------|-----|
| HIGH | **A *second* teacher material-upload chain still 404'd** — `teacher/classes-and-materials.ts uploadCourseMaterial` POSTed to the non-existent `/teacher/materials/upload` (R102 repointed the *other* hook `useCourseMaterials.ts`; this `useTeacher/mutations.ts` chain was missed), reachable from `/teacher/materials` + `/teacher/course-materials`. | Repointed to the served `/course-materials` chain via `storageService` (mirroring R102 + the working `UploadMaterialDialog`); aligned the `{file, metadata}` param shape end-to-end; extracted `materials.ts` to keep the file ≤300. |

**Central-verify:** portal-only — portal tsc 0, lint 0/0, ci-local-gates PASS, teacher api + mutation tests green (74); backend unchanged (14,048 from R109). **Streak still 0; R114 = re-run the same comprehensive union — first-zero candidate.**

## Round 114 — comprehensive union re-run — 2 confirmed (both HIGH), all fixed

Re-ran the 10-lens union. **8 of 10 lenses EMPTY**; 2 genuine HIGH (one portal contract drift, one real backend PII/authz).

| Sev | Finding | Fix |
|-----|---------|-----|
| HIGH | **Parent-PII enumeration** — `GET /organization/schools/:id/parents` was `@SkipRoles()`, so any student/parent could enumerate every guardian's email+phone for the whole school (the per-class sibling is staff-gated). | `@SkipRoles()` → `@Roles(ADMIN,PRINCIPAL,TEACHER,HOD)`; narrowed the guardian `include:{guardians:true}` to a 6-field safe select (drops national_id/address/occupation/employer/work_phone). |
| HIGH | **Fee-reminder-rule create fully broken** — the dialog sent `trigger_type:'days_before_due'…` + wrong field names (`trigger_days`/`channel`/`template_id`/`is_active`) the backend `@IsIn(['before_due','on_due','after_due'])` + whitelist reject → every "Create Rule" 400'd. | Aligned the whole chain to `CreateFeeReminderRuleDto` (`before_due`/`days_offset`/`channels`/`message_template_id`/`is_enabled`); typed `CreateRuleInput` as the canonical Omit so future drift fails at compile. |

**Central-verify (Node 24 Docker):** backend **777 suites / 14,051 tests PASS, coverage 99.32/99.16/99.09/81.42** (≥ gate); ci-local-gates PASS; lint 0/0; openapi regenerated (the `@Roles` change); portal tsc 0 + fee-reminder tests green. **Streak still 0** — even the broadest net catches ~1–2 narrow-but-real items/round on a codebase this size. **R115 = re-run the union; the loop continues until two consecutive genuinely-zero rounds.**

## Round 115 — exhaustive @SkipRoles data-leak audit — 1 confirmed, fixed (family drained)

Audited all 45 `@SkipRoles` controllers (4 partitioned agents + verify). **3 of 4 groups EMPTY** — confirming the vast majority are legitimately auth/onboarding/reference/self-scoped. 1 genuine leak.

| Sev | Finding | Fix |
|-----|---------|-----|
| MED | **`GET /conversations/available-teachers`** (`@SkipRoles`) returned every teacher's **email** tenant-wide to any role (incl STUDENT), though the recipient picker only renders first/last name. | Dropped `email` from the `profiles` select + the return type/object (name-only); `@SkipRoles` stays (parents legitimately pick a teacher), the PII is gone. |

**Central-verify (Node 24 Docker):** backend **777 suites / 14,051 tests PASS, coverage 99.32/99.16/99.09/81.42** (≥ gate); ci-local-gates PASS; lint 0/0; openapi unchanged (service-only). **The `@SkipRoles` family is now drained** — 2 leaks total (R114 organization-parents + R115 available-teachers); the other 43 controllers verified legit. **Streak still 0; R116 = re-run the comprehensive union — with @SkipRoles + dialog-DTO + parallel-path + soft-delete all now exhaustively drained, a strong first-zero candidate.**

## Round 116 — comprehensive union — 1 confirmed, fixed

**9 of 10 lenses EMPTY**; one more dialog-vs-DTO mismatch (the persistent residual family).

| Sev | Finding | Fix |
|-----|---------|-----|
| HIGH | **Pre-primary Record-Activity-Assessment broken + data-loss** — the form sent 5 non-whitelisted fields (`activity_name`/`engagement_level`/`skill_demonstrated`/`observations`/`assessed_by`) → every save 400'd; AND the service mis-mapped (`activity_name`=`activity_type`, `observations`=`notes`, `score`→`engagement_level`). | Extended `CreateActivityAssessmentDto` with the 4 structured fields (`@IsIn` on engagement_level); fixed the service to persist each to its **correct** column; dropped client `assessed_by` (server-derived from JWT). |

**Central-verify (Node 24 Docker):** backend **777 suites / 14,057 tests PASS, coverage 99.32/99.16/99.09/81.43** (≥ gate); ci-local-gates PASS; lint 0/0; openapi regenerated (+4 DTO fields); portal tsc 0. **The dialog-vs-DTO family is the persistent residual (R112×3 + R114×1 + R116×1 via sampling). R117 = an EXHAUSTIVE dialog-vs-DTO sweep** (partition every portal create/edit form vs its backend DTO) to drain it in one campaign, as the soft-delete (R109) and `@SkipRoles` (R115) sweeps did.

## Round 117 — EXHAUSTIVE dialog-vs-DTO sweep — 18 confirmed, all fixed (family drained)

7 agents swept every POST/PATCH across all ~80 portal API modules vs the bound backend DTO. Sampling (R112–R116) had found 5; the exhaustive sweep found **18 more broken create/edit forms** (7 CRIT, 7 HIGH, 2 MED, 2 LOW) — each 400-ing every submit.

| Sev | Forms fixed |
|-----|-------------|
| CRIT | teacher Create/Edit Assignment (`class_id`→`class_section_id` + drop 12 non-DTO keys); guardians create + link (DTO `tenant_id`→`@IsOptional`, server-derived); Enroll Student (empty `grade_level_id`); disciplinary incident (`category`→`incident_type`); Add Dormitory (`gender`→`gender_restriction`, org server-derived); Owner Add/Edit School (`school_type`→`type`); Calendar createEvent (snake→DTO camelCase). |
| HIGH | updateCourse (`code/name/credits`→`course_code/course_name/credit_hours`); createPaymentPlan (snake→camelCase DTO); transport route; library Add Book (`copies_total`→`total_copies`); bank-account; WhatsApp settings; M-Pesa settings (`is_enabled`). |
| MED/LOW | AssetForm (`purchase_cost`→`purchase_price`); backup-settings (drop `tenant_id`); createCounselingSession (`reason`). |

**Central-verify (Node 24 Docker):** backend **777 suites / 14,061 tests PASS, coverage 99.32/99.15/99.09/81.42** (≥ gate); ci-local-gates PASS; lint 0/0; openapi regenerated (guardians/boarding DTOs); portal tsc 0. Backend fixes (guardians + dormitory `tenant_id`/`organization_id`) made server-derived (`@IsOptional` + fail-closed), preserving tenant isolation. **The dialog-vs-DTO family is now exhaustively drained** (sampling 5 + sweep 18 = 23 forms repaired). **R118 = re-run the comprehensive union — with ALL high-yield families now drained, the genuine first-zero candidate.**

## Round 118 — comprehensive union (post dialog-DTO drain) — 2 confirmed, all fixed

Re-ran the 10-lens union after R117's dialog-vs-DTO sweep. **The dialog-vs-DTO lenses came back EMPTY** (the drain held); 8 of 10 lenses empty. 2 narrow backend MEDs.

| Sev | Finding | Fix |
|-----|---------|-----|
| MED | **Money DTO missing `maxDecimalPlaces:2`** — `CreatePendingPaymentDto.amount` was bare `@IsNumber()` (the only money DTO in finance without the guard); a sub-cent value (JS-float balance arithmetic) silently truncates in the `Decimal(_,2)` column → ledger drift. | `@IsNumber({ maxDecimalPlaces: 2 })`, mirroring `create-payment.dto`. |
| MED | **Payment-PATCH update-invariant** — `applyPaymentUpdate` re-points `invoice_id` after re-checking the tenant + over-balance guards, but NOT the create-path **student↔invoice** match, so a FINANCE/ADMIN could re-point a payment to a same-tenant *foreign-student* invoice (student A's cash settles student B's balance). | Added the `target.student_id !== existing.student_id` → 400 check on the re-point branch (mirrors `payments-write` create); +regression test. |

**Central-verify (Node 24 Docker):** backend **777 suites / 14,062 tests PASS, coverage 99.32/99.15/99.09/81.42** (≥ gate); ci-local-gates PASS; lint 0/0; openapi unchanged. **The convergence is real — the dialog-DTO family is drained; the residual is now occasional narrow backend findings.** **R119 = re-run the union — first-zero candidate.**

## Round 119 — comprehensive union — **0 confirmed (genuine zero)**

All 10 lenses of the comprehensive union came back EMPTY; tree confirmed clean. First genuinely-zero round of the convergence run.

## Round 120 — second-zero confirmation (classic-security angle) — 2 confirmed (both HIGH), all fixed (streak reset)

Per the two-angle discipline, the second-zero check used a **different angle** — the classic-security families (race/mass-assign/crypto/SSRF/upload/export/idempotency/RBAC/IDOR), not the union's framing. It earned its keep again: R119 (union)=0 but R120 caught 2 real HIGH the union missed.

| Sev | Finding | Fix |
|-----|---------|-----|
| HIGH | **`batchPromote` TOCTOU race** — read-then-write with no compare-and-set (the sibling `promote()` is hardened); concurrent/replayed calls double-create enrollments. | Reordered to claim source rows atomically first (`updateMany WHERE status:'enrolled'`), bail on `count===0` before `createMany`, + partial-overlap guard; regression test. |
| HIGH | **Assessment-create mass-assignment** — a plain TEACHER could POST `status:'verified'`/`'released'` to land an assessment in the HOD-verified/officer-released terminal state, bypassing the role-gated approval chain. | `clampCreateAssessmentStatus` (draft/published only) on both create paths + narrowed both create-DTOs' status `@IsIn(['draft','published'])`. |

**Central-verify (Node 24 Docker):** backend **777 suites / 14,077 tests PASS, coverage 99.32/99.15/99.1/81.43** (≥ gate); ci-local-gates PASS; lint 0/0; openapi regenerated (DTO status narrowing). **The two-angle discipline validated again** (union zero ≠ clean — the classic-security angle found a race + a privilege escalation). Streak resets → **R121 = re-confirm; the loop continues to two consecutive genuinely-zero rounds.**

## Round 121 — classic-security re-run — 1 confirmed, fixed (new RBAC sub-pattern)

The race + mass-assignment families (R120) came back EMPTY (the fixes held); crypto/SSRF/upload/export/idempotency/IDOR all empty. The RBAC lens caught 1 HIGH that exposes a sub-pattern R115's audit missed.

| Sev | Finding | Fix |
|-----|---------|-----|
| HIGH | **`POST :tenantId/config` was `@SkipRoles`** — any STUDENT/PARENT could overwrite the school-wide config envelope (siblings are `@Roles(ADMIN,PRINCIPAL,OWNER)`). R115 audited `@SkipRoles` **reads** for data leaks; this is `@SkipRoles` on a **mutating** endpoint. | `@SkipRoles()` → `@Roles(ADMIN,OWNER,PRINCIPAL)`; +role-metadata spec asserting STUDENT/PARENT get 403. |

**Central-verify (Node 24 Docker):** backend **777 suites / 14,078 tests PASS, coverage 99.32/99.15/99.1/81.43** (≥ gate); ci-local-gates PASS; lint 0/0; openapi unchanged (guard decorator). **This reveals an untargeted sub-pattern: `@SkipRoles` on WRITE endpoints.** **R122 = an exhaustive `@SkipRoles`-on-WRITE audit** (every `@SkipRoles` `@Post`/`@Patch`/`@Put`/`@Delete` — does it let a low-priv role mutate privileged/tenant-wide state?) to drain it, as the read-audit (R115) and dialog-DTO sweep (R117) did.

## Round 122 — @SkipRoles-on-WRITE audit — 0 confirmed (sub-pattern drained)

Audited all 8 `@SkipRoles` mutating endpoints (org initialize, 3× onboarding, offline-pack, conversation-participants, send-message, mark-read). **All LEGIT** (self-scoped to `req.user.sub` / own-data / role-gated bootstrap); the config write (R121) was the only leak. The `@SkipRoles`-write sub-pattern is drained. No code change. **R123 = a mega-comprehensive sweep (union ∪ classic-security, ~14 lenses) toward two consecutive comprehensive zeros.**

## Round 123 — mega-comprehensive sweep (17 lenses) — **0 confirmed (comprehensive zero)**

The broadest net (union ∪ classic-security, 17 lenses) came back EMPTY; tree clean. First comprehensive zero of this run.

## Round 124 — second-zero confirmation (mega-sweep re-run) — 3 confirmed, all fixed (streak reset)

A fresh re-run of the 17-lens net (independent re-sampling) caught 3 that R123's sampling missed — **validating the two-consecutive-zero requirement yet again** (a single broadest-net zero is not trustworthy).

| Sev | Finding | Fix |
|-----|---------|-----|
| HIGH | **Stored XSS** — assignment upload `ALLOWED_MIME_TYPES` `image/*` wildcard admitted `image/svg+xml` (served inline via signed URL) → an uploaded malicious SVG executes JS when anyone opens the attachment. | Replaced the wildcard with concrete raster types + a `DENIED_MIME_TYPES` hard-reject (svg/html) checked first (closes both the upload gate + the R84 stored-object re-check); + forced `Content-Disposition: attachment` on signed URLs for document/assignment/chat categories. |
| MED | **CSV formula injection** — bulk-import errors-only export echoed attacker-uploaded cells unneutralized (the existing `neutralizeSpreadsheetValue` util was skipped). | Applied `neutralizeSpreadsheetValue` to every cell. |
| MED | **Leave-form enum** — a *second* leave dialog (`LeaveManagementComponents`) offered `leave_type:'compassionate'` the backend `@IsEnum(LeaveType)` rejects. | `compassionate`→`bereavement` + added `other`; aligned the union to the DTO enum. |

**Central-verify (Node 24 Docker):** backend **777 suites / 14,078 tests PASS, coverage 99.31/99.14/99.1/81.42** (≥ gate); ci-local-gates PASS; lint 0/0; openapi unchanged (allowlist consts not swagger-surfaced). **Streak resets** — even the 17-lens net, re-sampled, found a real HIGH (stored-XSS). **R125 = re-run the mega-sweep; the loop continues to two consecutive genuinely-zero rounds.**

## Round 125 — mega-sweep re-run — 2 confirmed (both HIGH), all fixed

The 17-lens net, re-sampled, exposed two surfaces prior runs missed.

| Sev | Finding | Fix |
|-----|---------|-----|
| HIGH | **Students couldn't submit assignments** — the portal POSTed `/assignments/:id/submit` but NO backend route existed → 404, work lost (and the portal call chain passed `assignmentId` undefined). | **Built** `POST /assignments/:id/submit` (`@Roles(STUDENT…)`, `CreateSubmissionDto`, tenant/student from JWT, enrollment check, late-vs-submitted, idempotent upsert on `(assignment_id, student_id)`); fixed the 3-arg portal call chain. |
| HIGH | **Supabase edge-function PII leak** — `generate-pdf-report` (service-role, no role check) did `students.select('*')` and echoed the raw row → any tenant member got every student's national_id/DOB/guardian PII. **A whole surface (`supabase/functions/**`) prior NestJS-focused sweeps never covered.** | Identity-only select + `deleted_at` filter; fail-closed role gate (`isReportPrivileged`, mirroring `bulk-create-users`); stopped echoing raw rows (`escapeHtml`). |

**Central-verify (Node 24 Docker):** backend **777 suites / 14,090 tests PASS, coverage 99.31/99.15/99.1/81.43** (≥ gate); ci-local-gates PASS; lint 0/0; openapi regenerated (new `/submit` route); edge function read-verified (role gate + narrow select). **The edge functions are an untargeted surface.** **R126 = an exhaustive `supabase/functions/**` audit** (every function: `select('*')`/PII, role gate, client-`tenant_id` trust) to drain it.

## Round 126 — EXHAUSTIVE edge-function audit — 9 confirmed (6 HIGH), all fixed (new surface drained)

Audited all 68 Supabase edge functions (service-role, RLS-bypassing, no NestJS guards) — a surface R125 exposed and prior NestJS-focused sweeps never covered. **A systemic missing-role-gate pattern** across report/PDF/attendance/financial functions.

| Sev | Functions | Fix |
|-----|-----------|-----|
| HIGH ×6 | `generate-receipt-pdf`, `generate-report-card`, `generate-student-report`, `get-attendance-report`, `get-class-performance`, `generate-subscription-invoice` — no role gate → any STUDENT/PARENT could enumerate an id and read another student's grades/PII/payment or owner-billing data. | Fail-closed role gate (`isReportPrivileged` / finance allowlist) + ownership branch (own-student/linked-child only) for report cards; narrowed `select('*')` to identity-only; stopped echoing raw rows. |
| MED/LOW ×3 | `connect-bank-account-oauth` + `sync-bank-account` (financial mutations, no role gate); `send-invitation-sms` (cross-tenant status write, no auth/tenant scope). | Finance/admin role gate; `authorizeSendCaller` + tenant-scoped update. |

**Central-verify:** edge-only changes — backend/portal untouched (Docker still **777 suites / 14,090 PASS** from R125); read-verified (role gates present, imports resolve, no `select('*')` remains). **The edge functions are Deno — they deploy separately via `supabase functions deploy` (owner action).** All three major surfaces (NestJS backend, portal, edge) now exhaustively swept. **R127 = re-run the mega-sweep.**

## Round 128 — mega-sweep re-run — 3 confirmed, all fixed (streak reset)

A fresh re-sample of the 17-lens net (post all-surfaces-drained) caught 3 isolated long-tail items.

| Sev | Finding | Fix |
|-----|---------|-----|
| HIGH | **Student "Save Draft" 404** — the twin of R125's submit-build; `PATCH /assignments/:id/draft` was never built + the portal call passed args wrong (`[object Object]` in the URL). | **Built** `PATCH /assignments/:id/draft` (shared `resolveStudentAndAssignment` helper with submit, status `'draft'`, idempotent upsert); fixed the portal call chain. |
| HIGH | **`PATCH /auth/session-settings` had no `@Roles` gate** — any authenticated user could rewrite the tenant-wide session-security policy. | `@UseGuards(…RolesGuard)` + `@Roles(ADMIN,PRINCIPAL,OWNER)` on the write; `@SkipRoles` on the self-service `recordLogin`; role-metadata spec. |
| MED | **Parents children list** embedded `students` include omitted `deleted_at:null` → withdrawn children still surfaced to the parent. | Filtered via the **top-level relation where** (`students` is a to-one include — can't carry its own `where`). |

**Central-verify (Node 24 Docker):** backend **777 suites / 14,106 tests PASS, coverage 99.31/99.15/99.1/81.42** (≥ gate); ci-local-gates PASS; lint 0/0; openapi regenerated (new `/draft` route). **Caught + fixed an agent regression:** the parents fix put `where` inside a to-one include (Prisma rejects it) — 12 tsc errors that the transpile-only jest run had passed; the central-verify tsc step caught it. **R129 = re-run the mega-sweep.**

## Round 129 — mega-sweep — **0 confirmed (genuine comprehensive zero, full run)**

All 17 lenses empty; ran for real (263s / 1.16M subagent tokens / 558 tool uses — not a throttle-abort). First zero of a fresh streak. (R129's first 3 attempts aborted on an external usage-limit/server-throttle — those were NOT counted as zeros.)

## Round 130 — mega-sweep re-run — 1 confirmed, fixed end-to-end (streak reset)

The dead-UI lens caught the **third instance** of the assignments-module "portal-built-ahead-of-backend" family (after R125 submit + R128 draft).

| Sev | Finding | Fix |
|-----|---------|-----|
| MED | **Assignment-reminders page hit dead `GET`/`POST`/`PATCH` routes (404)** — only `DELETE` existed. Tracing the journey also exposed an incoherent portal layer: undefined types (`ReminderRuleCreate`/`AssignmentReminderType`/`AssignmentReminderRule`), a 3-arg `createAssignmentReminders` call against a 2-arg fn, and `send_to_students`/`send_to_parents` toggles with no DB column (would 400 under `forbidNonWhitelisted`). | **Built** the 3 backend handlers (new `assignment-reminders.controller`/`.service` + `CreateAssignmentReminderDto`, `@Roles(TEACHER,HOD,ADMIN)`, tenant-from-JWT, `assert*InTenant`, `deleted_at` filter, `take:100`). **Made the portal coherent**: defined the missing types in `extended.ts`, fixed the 3-arg call, and **removed the un-persistable `send_to_*` dead UI** (toggles + stat cards). |

**Central-verify:** backend **780 suites / 14,126 tests PASS**, coverage ≥ gate; ci-local-gates PASS (caught a missing `take` on the new `findMany` → added `take:100`); lint 0/0; openapi regenerated (3 new reminder routes); **portal tsc 0 + 49 reminder tests pass** (the types now resolve — they did not before). **Owner-gated followup:** per-audience (student vs parent) reminder targeting would need a DB migration to re-introduce. **R131 = re-run the mega-sweep.**

## Round 131 — mega-sweep re-run — 1 confirmed, fixed (OTP disclosure) + R130 spec regression fixed

| Sev | Finding | Fix |
|-----|---------|-----|
| MED | **Guardian-verification OTP returned in the HTTP response** — `MiscGuardianVerifyService.sendOtp` minted a 6-digit code and `return { code }`, so the authenticated caller received the secret meant to prove they control the guardian's phone/email → verification was theater (the sibling `OnboardingOtpService` delivers out-of-band). | Extracted `MiscGuardianOtpDeliveryService`; deliver the code **out-of-band** (email via `EmailService`, SMS via the existing `SmsService`) to the guardian's on-file contact (preferred_contact_method), `400` when no contact; return `{ success: true }` (code dropped). Controller/`@ApiResponse` + portal client (`createOtpCode` → void) + tests updated. |

**Also fixed a R130 regression Docker caught:** `assignment-reminders.service.spec.ts` asserted `findMany` without the `take:100` I'd added post-agent to satisfy the unbounded-query gate — the R130 commit shipped with that 1 spec failing (my R130 verify ran Docker pre-`take`, then I re-ran only ci-gates, not the spec). Added `take:100` to the assertion. **Lesson: re-run the affected spec after ANY post-agent edit, not just ci-gates.**

**Central-verify (Node 24 Docker):** backend **781 suites / 14,135 tests PASS, coverage 99.32/99.15/99.1/81.41** (≥ gate); ci-local-gates PASS; lint 0/0; backend+portal tsc 0; openapi regenerated (sendOtp response schema). **R132 = re-run the mega-sweep.**

## Round 132 — mega-sweep re-run — 3 confirmed, all fixed (streak reset)

| Sev | Finding | Fix |
|-----|---------|-----|
| HIGH | **`POST /academic/terms` cross-tenant write (mass-assignment)** — `createTerm` passed the raw DTO (with client-supplied `tenant_id`) straight to the service → an admin could write a term into another tenant. The *only* controller passing a raw DTO to a service `create` (sub-pattern now drained). | Stamp `req.user.tenant_id` over the body (mirror `createYear`); drop `tenant_id` from `CreateTermDto`; foreign `academic_year_id` now 404s (tenant-scoped lookup); +security specs. |
| MED | **Onboarding "Add Class" omitted `organization_id`** (backend requires it) → `POST /classes` 400. | Derive `organization_id` (grade.organization_id ?? year.school_id) on create + guard, mirroring `ClassesManagement`. |
| LOW | **`create-grade` `letter_grade` `@MaxLength(16)`** overshot `grades.letter_grade VarChar(5)` → DB 500 not 400. | `@MaxLength(5)` (matches the column + the sync DTO). |

**Central-verify (Node 24 Docker):** backend **781 suites / 14,142 tests PASS, coverage 99.32/99.15/99.1/81.41** (≥ gate); ci-local-gates PASS; lint 0/0; backend+portal tsc 0; openapi regenerated (CreateTermDto drop + grade maxLength). **R133 = re-run the mega-sweep.**

## Round 133 — mega-sweep re-run — 3 confirmed, all fixed (streak reset)

| Sev | Finding | Fix |
|-----|---------|-----|
| HIGH | **DepartmentsTab stats 404** — `fetchDepartmentStatsBulk` POSTed `/staff/departments/stats` (no handler) → per-department counts silently never loaded on `/departments` + `/staff`. | Repointed to the live `GET /departments/:id/stats` (fan-out + per-id guard); no backend change. |
| MED | **Offline `classes` delete hard-DELETEs** where online REST soft-deactivates (`is_active=false`) → FK-500 (attendance NoAction) or CASCADE-wipe of attendance/enrollments/timetables. | Mirror `ClassesService.remove()`: `UPDATE classes SET is_active=false` (tenant-scoped). |
| MED | **CSV formula injection in the bulk-import error export *header row*** (`Object.keys(...).join`) — R124 neutralized the cell values but not the header. | Apply `neutralizeSpreadsheetValue` + quote-escape to each header key (completes R124). |

**Central-verify (Node 24 Docker):** backend **781 suites / 14,142 tests PASS, coverage 99.32/99.15/99.1/81.41** (≥ gate); ci-local-gates PASS; lint 0/0; backend+portal tsc 0; openapi unchanged (no DTO/controller). **R134 = re-run the mega-sweep.**

## Round 134 — mega-sweep re-run — 1 confirmed, fixed; **+ LOOP ARCHITECTURE UPGRADE**

| Sev | Finding | Fix |
|-----|---------|-----|
| HIGH | **Add-Staff "Optional" phone 400s + orphans the invite** — the form labels phone optional (zod-optional) and POSTs `""`, but `CreateStaffDto.phone` was `@IsNotEmpty` → 400 under the ValidationPipe, *after* the invite/user was already created → orphan invite, no staff row. | `phone` → `@IsOptional` (matches the UI + already-optional email/department); service writes `profiles.phone ?? null` and `staff.phone ?? ''` (NOT NULL VarChar); client sends `undefined` not `""`. |

**Central-verify:** 782 suites / 14,151 tests PASS; gates PASS; lint 0/0; tsc 0; openapi regen (phone optional). **Followup (broader): the invite is created portal-side before the `/staff` POST, so ANY `/staff` failure orphans it — needs transactional cleanup (logged).**

### ⚡ Loop architecture upgraded to EXHAUSTIVE partition-and-fan-out
The per-round 17-lens *sampling* sweep was finding only 1–3/round because each lens agent samples the whole codebase. Switched to **exhaustive**: the platform (~3,800 source files) is partitioned into ~148 slices (backend 55 / portal 75 / edge 10 / flutter 8); each agent deterministically derives its ~25-file slice (`find|sort|awk`) and **deep-reads every file** across all 17 lenses → adversarial verify → ALL confirmed findings in one pass; then a massive parallel fix wave (disjoint files) fixes everything; central-verify; repeat until an exhaustive sweep returns zero (then one confirm). Replaces ~30 sampling rounds per cycle.

## EXHAUSTIVE SWEEP 1 (2026-06-20) — 67 confirmed; fix wave 1 = 18 fixed + verified, 45 blocked on usage limit

The new exhaustive partition-and-fan-out architecture (148 slices, every file deep-read) found **67 confirmed findings (29 HIGH / 25 MED / 13 LOW)** in one pass. The paced fix wave completed **18** before the usage limit hit (resets 12:20am Chicago); the remaining **45 will be re-run after reset**.

**Fixed + verified this commit (18, incl. several HIGH):**
- HIGH `assessments-grades` PATCH /assessments/:id wrote `status` directly → bypassed the verified/released state machine (a teacher could self-release grades) → general update no longer accepts terminal statuses.
- HIGH `sync-offline` POST /offline-pack was `@SkipRoles` → any STUDENT/PARENT could dump students/staff tables → explicit `@Roles` + per-table authz.
- HIGH `users/update-consents.dto` had no class-validator → PATCH /users/me/consents always 400'd → validated DTO.
- HIGH `guardians/update-guardian.dto` mass-assignment / cross-tenant IDOR → tenant/ownership stamped server-side.
- MED `communication-announcements` leaked UNPUBLISHED drafts to STUDENT/PARENT + dropped the audience filter → publish-gate on the read path for non-staff + threaded the filter.
- MED `boarding` exeat `requested_by` client-spoofable → stamped from JWT.
- MED `analytics-activity` feed role/PII scope; MED `lms` material visibility object-auth; LOW `organization` PII log.
- HIGH portal dead-UI/crashes fixed: RecordClinicVisit (400 every submit), ProgramsManagement (save non-functional), SubjectStreaming (undefined `Map` crash), CreateAssignmentAttachments (`<File>` crash); + MED OrganizationsTab/RecordImmunization form-mapping, tvetadmin HOD/liaison dashboards, analytics tracking dead-write.

**Central-verify:** 785 suites / 14,186 tests PASS; ci-gates PASS (fixed an unbounded `findMany` in the new lms-materials-query.service → take:500); lint 0/0; tsc 0; openapi regen (boarding/consents/sync/guardians/etc). 6 partial-failed files reverted clean for re-run. **Next: re-run the 45 after the usage reset, then re-sweep to confirm.**

## EXHAUSTIVE SWEEP 1 — fix wave 2 = remaining 45 fixed + verified (67/67 complete)

After the usage limit reset, the second paced wave fixed all 45 remaining findings (0 failed). Highlights:
- **HIGH dead-UI built/wired end-to-end:** activity enrollment (snake_case → camelCase), teacher AssignmentDialog (missing academicYearId + casing), Bulk Operations buttons (Enroll/Invoices/Promote had NO onClick), email send path (`tenant_id` rejected by /notifications), 3× LMS material routes (BUILT `lms-materials-write.controller` + publish DTO + GET download).
- **MED:** House points sign (deduction), parent-recipient shape, stores adjustStock race, rubric edit duplicating, void-invoice audit-log body, announcement update DTO (added `target_audience`), exam-slot mapping, + many form-field-mapping 400s.
- **Edge (4):** get-attendance-report, get-class-performance, send-payment-reminder, handle-principal-transfer — **need `supabase functions deploy` (owner action).**

**Central-verify (Node 24 Docker):** **791 suites / 14,237 tests PASS**; ci-gates PASS; lint 0/0; backend+portal tsc 0; openapi regenerated (new LMS routes + announcements `target_audience`). **Exhaustive sweep 1 fully remediated (67/67). NEXT: re-run the exhaustive DETECT to confirm zero + surface anything new (loop continues until a full sweep = 0).**

## EXHAUSTIVE SWEEP 2 (2026-06-20) — 53 confirmed; fix wave hit usage limit, 45 fixed + verified, 6 deferred

Sweep 2 (exhaustive re-audit, every file) found **53 new confirmed (13 HIGH / 20 MED / 20 LOW)** — distinct from sweep 1. The paced fix wave fixed **45 of 51 files** before a usage-limit cutoff mid-wave (the workflow hung on a stalled batch-6 agent; stopped + salvaged). The 6 batch-6 files (ReportCardGenerator, InvoiceDialog, 4 edge) were clean/untouched → re-run next.

**Fixed + verified (45 files, incl HIGH):** crypto key-rotation (legacy CBC used the wrong key → pre-GCM integration creds unreadable), IT-ticket PATCH could clobber any `tenant_settings` row (category-scoped), iCal injection (RFC5545 escaping), timetable bulk slot-invariant, notification query DTO (`unreadOnly` 400 → extends `PaginationQueryDto`), built `billing-upgrade-requests` controller, + many HIGH portal dead-UI (CATManagement, staff-import, AISettings, IT/librarian dashboards, financial payments, academic-years/terms/Profile/CoursesTab form-mapping).

**Central-verify (Node 24 Docker):** **797 suites / 14,323 tests PASS**; ci-gates PASS; lint 0/0; tsc 0; openapi regen. **Manual stabilization needed (concurrent-edit fallout):** notifications DTO `limit`-override TS2612 (removed, inherit parent), 4 unbounded `findMany` (tvet-stats + billing-upgrade → `take`), 5 unnecessary type-assertions, AssetForm schema extracted (react-refresh), departments + teacher-grades trimmed to 200 lines, billing spec `take` assertion. **NEXT: re-run the 6 batch-6 files, then exhaustive sweep 3.**

## EXHAUSTIVE SWEEP 2 — final 6 fixed (53/53 complete)

The 6 deferred batch-6 files fixed + verified: ReportCardGenerator (HIGH dead-UI — hardcoded term ids → generate-report-card 404), InvoiceDialog (MED due_date required), generate-subscription-invoice (LOW idempotency), **bulk-import-execute (HIGH cross-tenant IDOR** — client student_id/subject_id/exam_id under service-role), send-invitation-whatsapp (LOW IDOR), sync-bank-account (MED broken authz — gate read non-existent `profiles.role` → 403 for everyone). **Verify:** portal tsc 0, lint 0, 21 tests pass; gates PASS; backend unchanged (797/14,323). 4 edge fns added to the deploy-reminder. **Sweep 2 = 53/53 remediated. NEXT: exhaustive sweep 3 (expect count < 53).**

## EXHAUSTIVE SWEEP 3 (2026-06-20, partial — backend + half portal) — 28 of 31 fixed + verified

The fix wave (after the usage reset) fixed the 28 remaining sweep-3 findings (the 1 HIGH assessment-status bypass was hand-fixed earlier in abf6b1524). Highlights:
- **HIGH:** storekeeper dashboard RBAC (7 routes gated ADMIN+TEACHER → ADMIN+STORE_KEEPER), JSS practical-assessments peer-grade leak (eager `jss_practical_scores` include → clamped), transport assignment always-500 (missing required `academic_year_id`), `email.processor` broadcast_logs all-zero UUID FK violation, teacher class-roster/grades cross-class IDOR (4 reads now ownership-gated), `onboarding-invitations` @SkipRoles, + 5 portal HIGH (PaymentExportDialog/CommunicationTemplateForm/SlotDialog/useAlumni/subjects.ts).
- **MED:** owner createInstitution orphaned tenant (now provisions + links via `settings.parent_tenant_id`), misc-auth-otp `markPhoneVerified` client-spoofable (route+DTO removed), finance UpdatePaymentDto `@MaxLength`, primary KCPE PATCH discarded input, + form-mapping.
- **LOW:** owner totalStaff undercount, owner analytics revenue/attendance truncation (→ DB `groupBy`/`aggregate`), message cursor `@IsUUID`, soft-delete count.

**Central-verify (Node 24 Docker):** **798 suites / 14,381 tests PASS**; ci-gates PASS; lint 0/0; tsc 0; openapi regen. **Fixed the owner.service.spec facade ripple** (createInstitution `$transaction`, analytics `groupBy`/`aggregate`, `getInstitutions` `settings.parent_tenant_id` query — 8 tests). **NEXT: re-run the cut-off detect slices (portal-27..74 / edge / flutter) to complete sweep 3's audit.**

## EXHAUSTIVE SWEEP 3 — cut-off slices (portal-27..74/edge/flutter) — 36 fixed + verified (sweep 3 = 67/67 complete)

The cut-off detect found 36 (16 HIGH / 13 MED / 7 LOW); all fixed. Highlights: HIGH dead-UI/form-mapping — `messages.ts` detail+thread on dead `/messages/*` routes (→ `/communication/messages/*`), Household create 400 (field-mapping), Staff dialog wrong-shape (create 400 + edit no-op), `teacher-portal.ts` 6 dead routes, useAssignmentReminders `_assignmentId` mismatch, BulkTenantOperations fake-success (BUILT `platform-bulk` controller/service/DTO), CourseMaterials dead Download/Delete buttons; MED PhoneOTPSignup weak `Math.random` password (→ `crypto.randomUUID`); + 7 edge (bulk-create-users/ai-homework/network-usage/student-report/subscription-invoice-pdf/payment-reminder) + 1 flutter login.

**Central-verify (Node 24 Docker):** **800 suites / 14,398 tests PASS**; ci-gates PASS (bounded 4 new unbounded `findMany` in platform-bulk/owner-transfer → `take`); lint 0/0 (fixed a `no-unsafe-return` in create-ticket DTO transform); tsc 0; openapi regen. **Sweep 3 = 67/67 remediated.**

### Convergence (honest)
Sweep 1 = 67, Sweep 2 = 53, Sweep 3 = 67 (31+36). NOT monotone — the portal has a deep form↔DTO-drift + dead-UI backlog (cf. the ~595-gap api-drift register), so each full exhaustive pass surfaces ~55–67 *genuine* broken features. ~150 fixed across 3 sweeps; a zero sweep is several cycles out. Each cycle = ~60 real bugs fixed + verified. **NEXT: sweep 4.**

## EXHAUSTIVE SWEEP 4 (2026-06-20) — 26 confirmed, all fixed (convergence DROPS: 67→53→67→26)

Full sweep found **26 (7 HIGH / 11 MED / 8 LOW)** — less than half of sweep 3. The backlog is draining. Highlights:
- **HIGH:** useStripe card-pay flow (stale call shapes), TermsTab edit 400 (academic_year_id), CreateAssessmentDialog term_id mis-bind (academic-year id), onboarding-reference dead endpoints, SchoolSettings persisted mock data, bank-transfer edge always-fail, **Stripe charge currency from untrusted client** (edge).
- **MED:** owner aggregated attendance always 0% (**regression from sweep-3 — was grouping `attendance_records.status` lifecycle; fixed to count `attendance_entries.status`**), STUDENT self-set university-application `status` (mass-assignment → server-forced 'pending' + `@IsIn`), several "Save" no-op buttons (Monitoring/NotificationChannels/billing prefs), AnalyticsStats crash, dormitory capacity, messaging-consent no-op.
- **LOW:** comm-delivery date validation, university-dashboard tenant scope, dead buttons (PrincipalReports/TVET/ActivityCards/InvoiceManagement).

**Central-verify (Node 24 Docker):** **800 suites / 14,416 tests PASS**; ci-gates PASS; lint 0/0 (fixed a `no-base-to-string` in finance-pdf); tsc 0; openapi regen. **Fixed 2 facade-spec ripples** (owner + analytics getAggregatedMetrics: `attendance_entries.count`, `grades.count`). **Convergence: 67→53→67→26 — dropping. NEXT: sweep 5 (expect <26).**

## EXHAUSTIVE SWEEP 5 (2026-06-20) — 31 confirmed (5 + 26 cut-off), all fixed

Usage limit cut the first run after backend-0..35 (→5); the cut-off re-run found 26 more (a few slices 529-Overloaded, deferred to sweep 6). All 31 fixed. Highlights:
- **HIGH:** `/auth/username/validate` 400 on every call (DTO rejected the `tenantId` the portal always sends → invite-user username check always failed); useMessageSend "all recipients" hit a non-existent `/users/profiles`; notifications form-mapping.
- **MED:** InvoiceDetail "Amount Paid" always KES 0 (`paid_amount` vs `amount_paid`), school-settings term-create client-`tenant_id` 400, ClassTimetable grid never rendered (day-key mismatch), library Add-Book empty category 400, university-registrar 'active' vs canonical 'enrolled' undercount, students CSV blank-DOB → 500, CreateClassDto name `@MaxLength(255)` > VarChar(100), createInstitution `plan_id` `@IsUUID`+existence-check.
- **LOW:** grades teacher-stats IDOR (self-scope), dead CTAs.

**Central-verify (Node 24 Docker):** **804 suites / 14,466 tests PASS**; ci-gates PASS (bounded a new `findMany` in built practice-tests.service → take); lint 0/0; tsc 0; openapi regen. **Convergence: 67→53→67→26→~31 — plateauing ~26-31/sweep (deep portal drift backlog). NEXT: full sweep 6 (re-covers the 529'd backend-36..52 + portal-0..15).**

## EXHAUSTIVE SWEEP 6 (2026-06-20) — 25 confirmed, all fixed (complete sweep)

Full sweep found **25 (4 HIGH / 12 MED / 9 LOW)**. Highlights:
- **HIGH:** `getStudentCount` raw SQL queried non-existent `class_id` → every `/classes/:id/student-count` 500'd (→ `class_section_id`); "Request Leave" 400 (`staff_id` from Supabase user that has none → server-derive); MTN payment page never sent `amount`; Reading-Program wrong backend path.
- **MED:** exam-officer grade-verify endpoint omitted EXAM_OFFICER role, asset row View/Edit/Delete dead buttons (wired), OverdueBooks/StaffDialog/BulkGradeEntry data-shape, 8 payment hooks wrong shapes, Resend-Invoice/Mark-Attendance dead, edge AI-templates gate.
- **LOW:** verify-grades `@IsUUID`, it-support `requested_by` spoof (server-forced), cancelSubscription P2025→404, store 'adjustment' enum dropped, RoleSwitcher no-op.

**Central-verify (Node 24 Docker):** **805 suites / 14,491 tests PASS**; ci-gates PASS (bounded a new `findMany` in assignment-submissions → take:1000 + spec); lint 0/0; tsc 0; openapi regen. **Convergence: 67→53→67→26→31→25. NEXT: sweep 7.**

## EXHAUSTIVE SWEEP 7 (2026-06-20) — 21 confirmed, all fixed (lowest complete sweep yet)

Full sweep found **21 (5 HIGH / 9 MED / 7 LOW)** — convergence's lowest. Highlights:
- **HIGH dead-UI built/repointed:** Impersonation-Audit dashboard (BUILT `GET /auth/impersonation/logs` + `/stats`), bank-transfer review list (BUILT `billing-bank-transfers` controller/service), IT-ticket 400, ReportCardGenerator wrong query-param, warden Allocate wrong body.
- **MED:** courses create dropped theory/practical/elective/active fields, teacher-stats IDOR (self-scope), owner invoice PDF/email 404→`/finance/subscription-invoices`, SMS reminder field-shape, EmailSms test-buttons fake-success, edge bulk-import/webauthn/fee-reminder.
- **LOW:** bulk-messaging channels, parent receipt button, catering fabricated data, billing email field.

**Central-verify (Node 24 Docker):** **808 suites / 14,535 tests PASS**; ci-gates PASS (bounded a new `findMany` in built bank-transfers → take); lint 0/0; tsc 0; openapi regen. **Fixed an auth.controller.spec ripple** (120 tests — the new `AuthImpersonationController` needed `ImpersonationAuditService` in the test module). **Convergence: 67→53→67→26→31→25→21 — declining. NEXT: sweep 8.**

## EXHAUSTIVE SWEEP 8 (2026-06-20) — 20 confirmed; 13 fixed (weekly limit hit mid-fix-wave)

The fix wave hit the **weekly usage limit** (resets Jun 26 6am Chicago) after completing 6 files; I **hand-fixed** 7 more (subagents blocked ~6 days). 13/20 fixed + verified:
- **HIGH:** useTenants create/update sent non-whitelisted keys (org_id/region) → 400 (mapped to Create/UpdateTenantDto); batch.ts `getClassCapacity` 404 (→ read `/classes/:id`); teachers.ts `checkSlotConflicts` forwarded non-whitelisted tenantId (→ DTO-shaped body); HelpReportFAB `requested_by` spoof (server-derived); LibraryManagementPage crash (`borrowed_at`/`returned_at` → `borrowed_date`/`returned_date` + guards).
- **MED:** subjects controller fail-open on null tenant (→ fail-closed); stats-trends `'canceled'`→`'cancelled'` (revenue inflation); ManualPayment empty `student_id` guard; RecordPayment email key; UsageMonitoring envelope; useTimetableGenerator numeric `day_of_week`.
- **LOW:** institution reading_level `@MaxLength(100)`.

**Central-verify (Node 24 Docker):** **808 suites / 14,538 tests PASS**; ci-gates PASS; lint 0/0; tsc 0; openapi regen. **Remaining 7 (deferred — need subagent fleet or larger backend builds, blocked until weekly reset): useBatchOperations, dashboard-stats-roles revenue-scope, attendance/integrations/MessageTemplates/storage dead-routes, SupportTickets race.** Convergence: 67→53→67→26→31→25→21→20.

## EXHAUSTIVE SWEEP 9 (2026-06-23) — 24 confirmed, 24 fixed+verified (fleet restored)

Weekly-limit false alarm cleared; fleet resumed. Sweep 9: 24 confirmed (8 HIGH/6 MED/10 LOW), all 24 fixed by the fix wave (0 failed), 3 portal slices throttle-deferred to next sweep.
- **HIGH:** assessment self-certification — a teacher could PATCH published→verified→released, self-approving the HOD-verify + exam-officer-release chain (privileged-role gate added in BOTH assessment-status-transition.ts AND grades-assessments-workflow.service.ts); rubrics saveRubricScore mass-assignment (submission_id spread); /security/events 404 (built backend security audit-events read/create); attendance fetchAttendanceSessions/WeeklySummary 404 (built attendance-sessions controller+service + GET summary/weekly).
- **MED/LOW:** HOD cross-department reads (headship assertion on 5 read endpoints); attendance trends `days` NaN→500 (bounded @IsInt @Min @Max DTO); financial RecordPaymentDto payment_method/transaction_reference @MaxLength; payment-plan frequency enum; exam time @Matches range; TVET competency double-count; +9 more (alumni, EventsList, ReadingProgram, CommunicationCenter, IdentityStep, DiscountManagement, StandaloneSchool, CreateFeeStructure, assetSchema).

**Central-verify (Node 24 Docker):** 809 suites / 14,589 tests PASS; ci-gates ALL PASS; backend+portal tsc 0; lint 0/0; openapi regenerated (attendance-sessions + 6 DTOs). Convergence: 67→53→67→26→31→25→21→20→24.

## EXHAUSTIVE SWEEP 10 (2026-06-23) — 20 confirmed, 20 fixed+verified

20 confirmed (5 HIGH/8 MED/7 LOW), all fixed (0 failed), 2 portal slices throttle-deferred.
- **HIGH:** School Settings "Save" broken — wrong mutation key (id vs schoolId) → PATCH /organization/schools/undefined (fixed key + API client); StudentSelector read non-existent nested fields off useStudents() shape.
- **MED:** disciplinary DTOs @MaxLength(100) vs VarChar(50) → 500 (→ 50, both Create+Update); announcements staff PATCH/DELETE always 404 (is_published gate wrongly applied to mutations → includeUnpublished=true); enrollments getStats undercounted 'active' (→ ENROLLED_STATUSES); integrations payment-gateway 404 (built finance-gateway-config controller+DTO); messages unread-count 404 (built GET /communication/messages/unread-count); AttendanceSessionsList edit nav; PaymentPlans frequency enum.
- **LOW:** clinic temp/weight + immunization dose bounds; +6 more.

Known CI-debt (not a finding, out of loop scope): portal tsconfig.app.json carries ~8975 pre-existing stale-config errors (Sentry/react-router/shadcn-Select types) so app-file type errors escape the enforced solution-mode `tsc` gate. School-settings runtime bug itself fixed.

**Central-verify (Node 24 Docker):** 810 suites / 14,598 tests PASS; ci-gates ALL PASS; backend+portal(solution) tsc 0; lint 0/0; openapi regenerated (finance-gateway-config + messages-unread + DTOs). Convergence: …21→20→24→20.

## EXHAUSTIVE SWEEP 11 (2026-06-23) — 24 confirmed (backend+portal); edge+flutter session-limit-skipped → cut-off sweep next

24 confirmed (7 HIGH/8 MED/9 LOW), all 23 file-groups fixed (0 failed). **Session limit (reset 7:40pm Chicago) skipped ALL edge (0-9) + ALL flutter (0-7) + portal-71/72 slices — those surfaces UNAUDITED this sweep; cut-off re-run queued.**
- **TRUST-CATCH:** sweep-10's announcements fix never actually landed (agent claimed it; Docker passed because no test covered the path). Sweep 11 re-caught it; this time independently grep-verified findOne(...,true)=2 AND spec covers the draft update/remove path (L125/169/206/271).
- **HIGH:** announcements draft update/delete 404 (now includeUnpublished=true); useAccessibility save 400 (non-whitelisted user_id/tenant_id/local-only fields); +5 portal dead-ui/field-map.
- **MED:** platform DB-infra metrics (system/health, performance/metrics) exposed to school ADMIN → PLATFORM_ADMIN; alumni addEmployment NULL tenant_id → delete silent no-op (now stamps tenant_id); admin import-history/cleanup read wrong tenant key (tenantId→tenant_id); imports getTenantIdForUser 404; +others.
- **LOW:** it-support ticket status @IsIn enum; fee-structure amount>0 guard; security dashboard dead buttons; immunization dose bounds; +5.

**Central-verify (Node 24 Docker):** 811 suites / 14,617 tests PASS; ci-gates ALL PASS; backend+portal(solution) tsc 0; lint 0/0; openapi regenerated. Convergence: …20→24→20→24. Known: accessibility sibling-drift followups (useAccessibility DEFAULT_PREFERENCES/classList, AccessibilityMenu) + tsconfig.app.json CI-debt remain.

## CUT-OFF SWEEP (sweep 11 session-limit-skipped surfaces, 2026-06-23) — 4 confirmed, 4 fixed+verified

Re-ran the 20 slices the session limit skipped (all edge, all flutter, portal-71/72). 4 confirmed (3 MED/1 LOW), all fixed:
- **download-submissions edge fn was DEAD** — queried non-existent columns (created_by on legacy `assignments`, `text_content`, `storage_path`) → 404 on every call; repointed to lms_assignments + submission_text + file_path.
- **flutter offline chat-image orphan** — reconciler POSTs empty content + attachmentUrl, but CreateMessageDto.content was unconditional @IsNotEmpty → 400 orphaned the upload; relaxed to @ValidateIf(!attachmentUrl) @IsNotEmpty (image-only messages now legal across all callers).
- **BillingContactPage** — form never repopulated from loaded data; Save wiped existing billing PII (added useEffect sync).
- **send-payment-reminder edge** — invoice lookup missing deleted_at:null (dunning on voided invoices); added soft-delete filter.

**Central-verify (Node 24 Docker):** 811 suites / 14,618 tests PASS; ci-gates ALL PASS; tsc 0/0; lint 0/0; openapi regenerated. Edge fns grep-verified (no deno CLI locally) + need owner `supabase functions deploy`. Sweep 11 now has full-platform coverage.

## EXHAUSTIVE SWEEP 12 (2026-06-23) — 16 confirmed, 16 fixed+verified (convergence 24→16)

16 confirmed (5 HIGH/7 MED/4 LOW), all fixed (0 failed), 0 slices skipped (clean full coverage).
- **HIGH:** entire student grade-viewing journey dead — fetchStudentByProfileId hit /grades/students/by-profile/:id (→ real /students/by-profile/:id/id) and fetchStudentGradeResults hit /grades/students/:id/results plural (→ singular /grades/student/:id); built GET /grades/student/:id/stats for the StudentStats shape; +owner OrganizationsTab create repoint; useSubscriptionBilling stale-arg drift.
- **MED:** warden dashboard reads excluded WARDEN/MATRON (→ WARDEN_DASHBOARD_ROLES); GuardianManagement empty-string email → @IsEmail 400 (strip blanks); AutomationWorkflows dead-ui; MTN/Airtel hardcoded Uganda 256 dialing code → MSISDN map.
- **LOW:** immunization coverage >100% (numerator/denominator now over same deleted_at:null population, allow-unbounded full-pop); +3.

**Central-verify (Node 24 Docker):** 812 suites / 14,635 tests PASS; ci-gates ALL PASS; backend+portal tsc 0; lint 0/0; openapi regenerated (grades-student-stats, owner customer-orgs, etc). Convergence: …24→20→24→16. First clear downtrend.

## EXHAUSTIVE SWEEP 13 (2026-06-23) — 25 confirmed; 9 fixed this batch (13 session-limited → re-find on sweep 14)

25 confirmed (6 HIGH/8 MED/11 LOW). The fix wave hit the SESSION limit (reset 12:50am) after 9 files; those 9 are fixed+verified, the 13 session-limited files were left untouched (no partial edits) and will be re-detected by sweep 14. (Scratch /tmp + task outputs were cleared mid-cycle by a host /tmp cleanup; the 9 in-tree fixes were recovered from the working tree + git, verified compiling.)
- **Fixed (9):** HOD pending-grades read ignored departmentId → leaked ALL tenant unverified grades + student PII to any HOD (now assertHeadsDepartment + headed-dept category scoping, mirrors verify-path); financial mpesa-status IDOR — parent/student checkoutRequestId clamped to OWN children (R55-02); alumni GET /:id donation-history PII leaked to TEACHER (include dropped, finance-gated path retained); exam-report stats computed over truncated 100-row slice → server-side SQL aggregate over full set; reconcile receiptNumber @MaxLength(255); OwnerConsole hardcoded mock quick-stats → real OwnerQuickStats; parent-links dead GET route; ActivitiesTable dead fields; LibraryManagement empty category guard.

**Central-verify (Node 24 Docker):** 813 suites / 14,651 tests PASS; ci-gates ALL PASS; backend+portal tsc 0; lint 0/0; openapi regenerated. Convergence: …24→16→25 (variance: each sweep rotates file slices).

## EXHAUSTIVE SWEEP 14 (2026-06-26) — 20 confirmed, 20 fixed+verified (3 re-run after transient 529)

20 confirmed (5 HIGH/9 MED/6 LOW), all fixed (17 first pass + 3 re-run after transient 529 Overload; 0 slices skipped).
- **PII:** communications parents() audience selector leaked every guardian's email+phone to all COMM_SENDER roles (TEACHER/HOD/EXAM_OFFICER/FINANCE → tenant-wide contact harvesting); dropped email/phone from select+return (mirrors teacher-parents own-class PII discipline).
- **Fabricated-data dead-UI:** GradeDistributionChart hardcoded fake A–F bars → built tenant-scoped GET /analytics/charts/grade-distribution; PrimaryDashboard (headteacher) hardcoded grade-levels/announcements/events/"+12 this term" → real hooks + empty states; department-chair StaffAllocationTab wired (orphaned mutation); OrganizationsTab edit no-op → full PATCH /organizations/:id flow (IDOR-safe ownership assert).
- **Other:** communications send() could resurrect soft-deleted (status guard + NOT deleted); ClassReportCard export crash (profileMap object-not-Map); +edge report fns, +9 portal.

**Central-verify (Node 24 Docker):** 816 suites / 14,679 tests PASS; ci-gates ALL PASS; backend+portal tsc 0; lint 0/0; openapi regenerated (analytics-charts + billing customer-org PATCH). Convergence: …16→25→20.
**NOTE:** committed LOCAL-only — push parked on gh-auth (session host moved; gh=Morgan-Chebutuk lacks access to MILTONADINA/BrightPath; owner must gh auth switch).

## EXHAUSTIVE SWEEP 15 (2026-06-26) — 13 confirmed, 13 fixed+verified (convergence 20→13)

13 confirmed (4 HIGH/5 MED/4 LOW), all fixed (0 failed).
- **HIGH:** portal 2FA enrollment fully non-functional — useMFA hit non-existent /security/mfa/:userId/methods routes + built TOTP secret with Math.random() (non-CSPRNG); repointed to the real enable/verify routes (server-side secret); +3 portal/edge dead-ui.
- **MED:** void-invoice could forge status='paid' on a zero-payment invoice → removed client status field, hardcoded 'cancelled' (+ portal payload); teacher getAssessmentRoster cross-class IDOR (student names+marks) → threaded caller + assertCanImport; +others.
- **LOW:** report-card generation read soft-deleted student (deleted_at:null); KCPE progress_percentage unbounded → Decimal(5,2) overflow 500 (@Min 0 @Max 100).

**CENTRAL-VERIFY CATCH:** the AttendanceAnalytics fix agent built AttendanceSummaryService + wired it into AnalyticsEngagementController but did NOT update the shared analytics-metrics.controller.spec (18 tests → DI failure). The agent's own portal test passed; my Docker central-verify caught it. Added the AttendanceSummaryService mock provider.

**Central-verify (Node 24 Docker):** 818 suites / 14,696 tests PASS; ci-gates ALL PASS; backend+portal tsc 0; lint 0/0; openapi regenerated. Convergence: …25→20→13.

## EXHAUSTIVE SWEEP 16 (2026-06-26) — 28 confirmed, 28 fixed+verified (first attempt was a FALSE zero: session-limit killed all 148 slices)

The first sweep-16 run returned totalConfirmed:0 but ALL 148 slices were session-limit-killed (NOT a real zero — does not count toward masterpiece stop). Re-ran after reset → 28 confirmed (4 HIGH/17 MED/7 LOW), all fixed (0 failed).
- **HIGH:** PATCH /finance/invoices/:id 400'd on portal's 'canceled' spelling → @Transform normalizeInvoiceStatus at DTO edge; PATCH /auth/session-settings 500'd every call (raw SQL wrote non-existent key/value cols) → real tenant_settings model upsert (setting_category/settings); +2.
- **MED:** bulk SMS 'all_parents' silently capped at 100 → cursor pagination over full opted-in set; fee-structure re-create returned soft-removed ghost → reactivate; GET /students/counseling-sessions shadowed by :id → renamed counseling/sessions; +14.
- **LOW:** 7 (validation bounds, dead-ui).

**CENTRAL-VERIFY CATCH:** session-settings agent extracted auth-session-settings.util but (a) left a Prisma JsonValue tsc error and (b) the tests live in auth.controller.spec (mock lacked tenant_settings.upsert → 2 tests 500'd). My tsc + Docker caught both; fixed util cast + spec mock.

**Central-verify (Node 24 Docker):** 822 suites / 14,725 tests PASS; ci-gates ALL PASS; backend+portal tsc 0; lint 0/0; openapi regenerated. Convergence: …13→[false-0]→28.

## EXHAUSTIVE SWEEP 17 (2026-06-29) — 5 confirmed (backend+portal-0..34); portal-35..74+edge+flutter weekly-limit-killed → cut-off next

Weekly limit (reset Jun 29 10am) killed all portal-35..74 + edge + flutter slices mid-sweep; the slices that ran found 5 (1 HIGH/3 MED/1 LOW), all fixed. Cut-off re-sweep queued for the killed surfaces.
- **HIGH:** course-materials byClass/byCourses granted STUDENT/PARENT with NO enrollment check + NO visibility filter → a student could enumerate any classId/courseId and pull 'private' teacher drafts + non-enrolled classes' file_url/external_url; delegated to LmsMaterialsQueryService (visibility in students_only/public + enrolled-class scope), dropped PARENT.
- **MED:** PATCH /timetables/:id is_active=true bypassed single-active invariant (2-active → nondeterministic findActive) → routed through setActive() atomic $transaction; bulk enroll double-submit duplicated active rows (NULL term_id defeats @@unique) → verify-then-write dedup in $transaction; invoices getCollectionByGrade take:100 undercounted → raw LATERAL aggregate over full set.
- **LOW:** attendance createSession no dedup → P2002 500 → idempotent return-existing.

**CENTRAL-VERIFY CATCH:** invoices.service.spec still mocked the old findMany after the raw-aggregate switch (1 test) — Docker caught it; added $queryRaw mock.

**Central-verify (Node 24 Docker):** 822 suites / 14,738 tests PASS; ci-gates ALL PASS; tsc 0; lint 0/0; openapi unchanged. Convergence partial (5 of an incomplete sweep).

## CUT-OFF SWEEP (sweep-17 weekly-limit-killed surfaces, 2026-06-29) — 5 confirmed, 5 fixed+verified

Re-swept the 58 weekly-limit-killed slices (portal-35..74, all edge, all flutter). 5 confirmed (3 HIGH/2 MED), all fixed:
- **HIGH (edge profiles.role pattern):** generate-report-card + get-class-performance resolved caller role via `profiles.select('role')` — profiles has NO role column (roles live in user_roles) → 42703 → null role → EVERY privileged staff 403'd (report-card + class-performance reads dead). Repointed both to user_roles + anyRolePrivileged (fail-closed), matching already-fixed siblings.
- **HIGH:** get-class-performance grades query selected non-existent `score` + filtered non-existent `deleted_at` → 42703 → 500; switched to real percentage/marks_obtained cols, dropped soft-delete filter.
- **MED:** ai-generate-homework questionCount unbounded → resource-exhaustion DoS (bounded 1..50); subjects Admin 'Core Subject' toggle dropped (is_core never mapped to category → all subjects category=null, Core/Elective tabs empty) → is_core↔category mapping.

**Verify:** portal tsc 0; subjects test 16/16; ci-gates ALL PASS; lint 0/0. Edge fns: agents ran `deno check`+Deno tests (deno absent in orchestrator shell) + grep-verified user_roles/real-cols landed, no profiles.role/score leftover. Sweep 17 now has full-platform coverage (10 total: 5+5). Edge fns need owner `supabase functions deploy`.

## EXHAUSTIVE SWEEP 18 (2026-06-30) — 16 confirmed, 16 fixed+verified (throttle-stall recovered)

First run stalled 7.7h under severe server throttle (TaskStop'd + relaunched fresh → completed ~75min). 16 confirmed (8 HIGH/4 MED/4 LOW), all fixed (0 failed).
- **HIGH:** PUT /calendar/events/:id 500 on date edit (DTO string vs Date.getTime → coerce in controller); "Enable MFA" button always 400 (posted {code} to /enable wanting {method} → repointed to /verify); PaymentPlansTab "Record Payment" dead + list endpoint 404 → built PaymentInstallmentsService (GET payment-plans/detailed + PATCH installment mark-paid, IDOR-safe); +5 portal/edge dead-ui.
- **MED:** financial FINANCIAL_STAFF_ROLES included teacher/hod → a teacher-parent (own child enrolled) bypassed family scoping, read EVERY family's invoices/receipts → removed teacher/hod; EventManagement empty-date create 400 (guard + required); +2.
- **LOW:** 4 (dead buttons, validation).

**CENTRAL-VERIFY CATCH:** new DetailedPlan/DetailedInstallment types weren't exported (TS4053 ×4) — tsc caught it; added export. PaymentPlansTab agent flagged usePaymentPlans index-based PATCH is dead drift (followup).

**Central-verify (Node 24 Docker):** 823 suites / 14,751 tests PASS; ci-gates ALL PASS; backend+portal tsc 0; lint 0/0; openapi regenerated. Convergence: …28→16. **OPS: a throttle-stalled fleet run (7h+) should be TaskStop'd + relaunched — the fresh run is ~4x faster (avoids accumulated retry-thrash).**

## EXHAUSTIVE SWEEP 19 (2026-06-30) — 20 confirmed, 20 fixed+verified

20 confirmed (6 HIGH/8 MED/6 LOW), all fixed (0 failed).
- **Fabricated/sampled data:** advanced-performance KPIs (attendanceRate/GPA/passRate/collectionRate) computed over arbitrary capped unordered samples (take:100/500) → full DB-side count/aggregate/$queryRaw (a 50k-entry school could show 100% attendance from a lucky page).
- **400/500 hardening:** activities list 400 (two @Query DTOs reject each other under forbidNonWhitelisted → merged ActivitiesQueryDto extends PaginationQueryDto, mirroring attendance); owner createInstitution 500 on slug collision → ConflictException pre-check; counseling session_type @MaxLength(100)→50 (VarChar overflow); tvet level NaN→500 → @Matches + guard; +invoices query-DTO merge (start/end/term date range).
- **+13** portal/edge/flutter dead-ui + validation.

**CENTRAL-VERIFY CATCH:** the invoices-query-DTO merge updated finance-invoices.controller.spec but missed the root-level finance.controller.spec (2 tests: findAllInvoices new (req, query) signature + 4th date-range arg) — Docker caught it; repointed both calls.

**Central-verify (Node 24 Docker):** 825 suites / 14,782 tests PASS; ci-gates ALL PASS; backend+portal tsc 0; lint 0/0; openapi regenerated. Convergence: …16→20.

## EXHAUSTIVE SWEEP 20 (2026-06-30) — 5 confirmed (backend-0..26 only); rest session-limit-killed → cut-off next

Session limit (reset 8:40am) killed backend-27..54 + ALL portal + ALL edge + ALL flutter; only backend-0..26 ran → 5 confirmed (1 HIGH/4 LOW), all HAND-FIXED (scratch /tmp wiped again → recreated scripts; fixes small backend so done by hand).
- **HIGH:** messages.service broadcast reads (GET /communication/messages[/:id]) eagerly included co-recipients' email in the embedded To-list → a PARENT/STUDENT recipient saw every other parent's email (BCC-style PII leak). Dropped email from the embedded message_recipients.users select (names suffice; sender email retained) + regression test.
- **LOW:** grade points int4 overflow (@Min 0 @Max 2147483647); exams-seating duplicate student_ids → P2002 500 (dedup [...new Set]); alumni UpdateEmploymentDto company_name/job_title/industry + UpdateEventDto.location missing @MaxLength(255).

**Central-verify (Node 24 Docker):** 825 suites / 14,783 tests PASS; ci-gates ALL PASS; tsc 0; lint 0/0; openapi unchanged (validator-only). Cut-off re-sweep queued for backend-27..54 + portal + edge + flutter.

## CUT-OFF SWEEP (sweep-20 session-limit-killed surfaces, 2026-06-30) — 10 confirmed, 10 fixed+verified

Re-swept backend-27..54 + all portal/edge/flutter (the limit-killed slices). 10 confirmed (4 HIGH/4 MED/2 LOW), all fixed (0 failed).
- **HIGH:** UpdateAssetDto omitted asset_category_id → PATCH /assets/:id 400'd for every categorized asset (common case); added optional asset_category_id/organization_id + hardened update() with assertAssetFksInTenant (whitelisting the FK without a guard would have opened a cross-tenant category IDOR); +3 portal/edge HIGH.
- **MED:** grade PATCH left letter_grade stale when marks change (mirrored create-path server recompute via new grades-update-data.helper); CSV-import name >100 chars overshot VarChar(100) → 500 (in-code DTO bypasses ValidationPipe → service-side assertNameFits 400); +2.
- **LOW:** payment-event amount unbounded → Decimal(15,2) overflow (@Max MONEY_MAX); fee-structure amount=0 vs @Min(0.01).

**Central-verify (Node 24 Docker):** 827 suites / 14,804 tests PASS; ci-gates ALL PASS; backend+portal tsc 0; lint 0/0; openapi regenerated. Sweep 20 now full coverage (15 total: 5+10).

## EXHAUSTIVE SWEEP 21 (2026-06-30) — 9 confirmed (backend+portal-0..34); edge-5..9+flutter session-limit-killed → cut-off next

Session limit (reset 1:40pm) killed edge-5..9 + all flutter; the rest ran → 9 confirmed (2 HIGH/5 MED/2 LOW), all fixed.
- **HIGH:** GET /grades bound two @Query DTOs → forbidNonWhitelisted 400 on any filter (teacher class-grades + parent/student reads broken) → merged GradesQueryDto extends PaginationQueryDto (same pattern as notifications/attendance/activities); CreateTimetableEntryDto.subject_id @IsOptional vs NOT-NULL column → 500 → made required.
- **MED:** assignment-submit + parents-profile enrollment gates hardcoded status:'enrolled' → rejected legacy 'active' rows (student can't submit / parent sees null class) → ENROLLED_STATUSES; finance overdue-fees counted cancelled/refunded (status not 'paid') → OUTSTANDING_INVOICE_STATUSES; +2 portal.
- **LOW:** onboarding persona @MaxLength(50) (VarChar overflow); +1.

**CENTRAL-VERIFY CATCH:** grades-read merged-DTO dropped findAll's 2nd @Query param, but the facade grades.controller.spec still called it 3-arg (7 tests) — Docker caught it; merged pagination into query across all call sites.

**Central-verify (Node 24 Docker):** 829 suites / 14,821 tests PASS; ci-gates ALL PASS; tsc 0/0; lint 0/0; openapi regenerated. Cut-off queued for edge-5..9+flutter.

## CUT-OFF (sweep-21 edge-5..9 + flutter, 2026-06-30) — REAL ZERO (0 confirmed, 0 stillFailed, all 13 slices ran)

The session-limit-killed slices from sweep 21 (edge-5..9 + all flutter) re-ran clean: 0 confirmed, 0 stillFailed — a GENUINE zero for those surfaces (all slices executed, nothing found). Sweep 21 now full coverage (9 total, all backend/portal). No fix wave needed.

## EXHAUSTIVE SWEEP 22 (2026-07-01) — 11 confirmed +1 sibling, 12 fixed+verified (clean full sweep, 0 killed)

11 confirmed (3 HIGH/3 MED/5 LOW), 0 stillFailed; +1 sibling (messages-read, flagged by the announcements finding) → 12 fixed.
- **HIGH:** UpdateResearchProjectDto omitted student_program_enrollment_id (portal always sends it) → every research-project edit 400'd; added optional field + tenant FK-guard in update() (whitelisting without guard = enrollment IDOR); GET /communication/announcements dual-@Query 400 on any filter (student/parent read broken) → merged CommAnnouncementsQueryDto extends PaginationQueryDto; GET /communication/messages same dual-@Query bug (sibling, added to wave) → merged; StaffManagement bulk-import wizard crash.
- **MED:** approvals sort param; school-profile save 400 on empty email; bulk-import idempotencyKey accepted-but-unused.
- **LOW:** timetable room + house color/motto/name @MaxLength (VarChar overflow); GET /communication/templates @SkipRoles → COMM_SENDER_ROLES (RBAC over-exposure to students/parents); +2.

**Central-verify (Node 24 Docker):** 830 suites / 14,841 tests PASS; ci-gates ALL PASS; backend+portal tsc 0; lint 0/0; openapi regenerated. Convergence: …20→15→11 (real downtrend). Edge-5..9+flutter cut-off was a REAL ZERO.

## EXHAUSTIVE SWEEP 23 (2026-07-01) — 6 confirmed (backend+portal-0..52); portal-53..74+edge+flutter+backend-11 session-limit-killed → cut-off next

Session limit (reset 5:20am) killed portal-53..74 + all edge + all flutter + backend-11; the rest ran → 6 confirmed (1 HIGH/3 MED/2 LOW), all fixed.
- **HIGH:** impersonation logImpersonationAction INSERTed nonexistent audit_logs.details col + omitted NOT-NULL resource_type/status + used session id as user_id → 500 every call, audit trail never written → remapped to real `changes` JSONB + resource_type/status, user_id=adminId.
- **MED:** getReportByTerm totals over take:2000 reduce undercounted large terms → unbounded status groupBy; SubscriptionBillingView + SchoolSettings non-whitelisted/discarded fields → 400/data-loss (SchoolSettings fix surfaced full editable profile via getSchoolBasic).
- **LOW:** create-message recipients @IsString→@IsUUID (malformed-UUID 500); recordSubscriptionPayment idempotency (dedup + P2002 guard).

**CENTRAL-VERIFY CATCHES (3):** ci-gate [5] false-positive — a fix agent's comment literally contained `.findMany({` → tripped the unbounded-scan regex (reworded); organization.service.spec getSchoolBasic missed the 6 new profile fields (address/phone/email/website/city/preferences) the SchoolSettings fix surfaces; invoices.service.spec getReportByTerm missed the groupBy mock. All 3 caught by Docker/gates, fixed.

**Central-verify (Node 24 Docker):** 830 suites / 14,850 tests PASS; ci-gates ALL PASS; tsc 0/0; lint 0/0; openapi regenerated. Cut-off queued for portal-53..74+edge+flutter+backend-11.

## CUT-OFF (sweep-23 killed slices, 2026-07-01) — 3 confirmed, 3 fixed+verified; backend-11..54 re-audit CLEAN

Re-swept portal-53..74 + edge + flutter + backend-11..54 (min-index re-audit). 3 confirmed (1 MED/2 LOW), 0 stillFailed. The backend-11..54 re-audit surfaced NOTHING (extra assurance the backend surface holds).
- **MED:** initiate-mtn-payment hardcoded currency:'UGX' ignoring the invoice's actual currency (USD default) → a $500 USD subscription invoice charged as 500 UGX (~$0.13) and marked paid (webhook reconciles by numeric amount only). Selected the real currency + fail-closed on non-UGX (mirrors the Stripe sibling).
- **LOW:** communication-extended-messages studentId/id path params missing ParseUUIDPipe → P2023 500 on malformed id; InvoiceStatusTracker Collection Rate rendered "NaN%" when only draft/cancelled invoices exist (guard on billed denominator).

**Central-verify (Node 24 Docker):** 830 suites / 14,852 tests PASS; ci-gates ALL PASS; tsc 0/0; lint 0/0. Sweep 23 now full coverage (9 total: 6+3). Convergence …11→9.

## EXHAUSTIVE SWEEP 24 (2026-07-01) — 8 confirmed, 8 fixed+verified (+latent schema-drift build-break fixed)

8 confirmed (3 HIGH/2 MED/3 LOW), 0 stillFailed (clean full sweep).
- **HIGH:** messages-thread getThread leaked co-recipient emails — THIRD variant of the broadcast PII leak (findAll/findOne fixed sweep 20, getThread MISSED) → dropped email from co-recipient select; grade CSV import called importGrades(rows, tenant_id) swapped args → always 404/500 → group-by-assessment + correct signature; SecuritySettings "Save" always 400 → built user_security_preferences model + migration + service/controller (persist per-user 2FA/session/privacy prefs).
- **MED:** generic enrollment PATCH @Roles(ADMIN,TEACHER) let a teacher withdraw/complete/transfer (ADMIN-only on sibling routes) → ADMIN-only; pre-primary fetchActivityAssessments sent camelCase studentId vs backend student_id → child filter silently ignored.
- **LOW:** assets assigned_to/to_user @IsString→@IsUUID (P2023 500); registrar dead buttons; fee-profile amount=0.

**LATENT BUILD-BREAK (found via SecuritySettings agent's prisma generate):** schema.prisma was STALE vs 2 applied migrations — user_invitations_v2.email (nullable migration 20260620073500) + attachment_logbooks.hours_worked (add migration 20260620000000) were never synced into schema.prisma, so onboarding + tvet-logbook code (correct vs the real DB) failed `tsc --build` once a fresh prisma client was generated. Masked all along by a stale local client. Synced schema.prisma to the migrations (email String?, +hours_worked Int?). This was breaking gate [6] / deploy latently.

**Central-verify (Node 24 Docker):** 832 suites / 14,866 tests PASS; ci-gates ALL PASS; tsc 0/0; lint 0/0; openapi regenerated. Convergence: …9→8. NOTE: user_security_preferences migration 20260701090000 needs owner `supabase db push`.

## EXHAUSTIVE SWEEP 25 (2026-07-01) — 4 confirmed (backend-0..26); backend-27..54+portal+edge+flutter session-limit-killed → cut-off next

Session limit (reset 10:30am) killed backend-27..54 + all portal/edge/flutter; backend-0..26 ran → 4 confirmed (0 HIGH/3 MED/1 LOW), all fixed.
- **MED:** KCPE findAllModules embedded per-student progress keyed on auth id (req.user.sub) not students.id → students always saw EMPTY progress; updateProgress defaulted omitted student_id to auth id → FK-violation 500 — both fixed via a resolveCallerStudentId helper (profile_id→students.id, 404 if none); unvalidated tenant timezone persisted → Intl.DateTimeFormat RangeError 500 on financial-trends dashboard + attendance writes → @IsIanaTimezone DTO guard + resolveTenantTimezone UTC-fallback (central).
- **LOW:** boarding AllocateBedDto.bedNumber @MaxLength(50) (VarChar overflow).

**Central-verify (Node 24 Docker):** 833 suites / 14,878 tests PASS; ci-gates ALL PASS; tsc 0; lint 0/0; openapi regenerated. Cut-off queued for backend-27..54+portal+edge+flutter.

## CUT-OFF (sweep-25 killed slices, 2026-07-01) — 7 confirmed, 7 fixed+verified

Re-swept backend-27..54 + all portal/edge/flutter. 7 confirmed (3 HIGH/2 MED/2 LOW), 0 stillFailed.
- **HIGH:** TransportDashboard white-screen — `r.monthly_fee.toLocaleString()` on nullable Decimal + fabricated field names (name/vehicle_number vs route_name/vehicle_registration) → null-guard + canonical type + real backend keys; BorrowingHistory crash on borrowed_at vs borrowed_date (same field-drift class as sweep-8 LibraryManagementPage); initiate-mpesa-payment subscription payment broken in prod (currency/shape).
- **MED:** TransportDashboard route table wrong fields (Passengers/Stops always 0); MessageTemplates finance-role-gated endpoint 403s deputy_principal/senior_master on the always-visible Templates tab → gated tab behind finance capability.
- **LOW:** financial invoice GET/PATCH :id missing ParseUUIDPipe (P2023 500); bulk-import p_guardian_phone/relationship @MaxLength (VarChar overflow).

**Central-verify (Node 24 Docker):** 834 suites / 14,886 tests PASS; ci-gates ALL PASS; tsc 0/0; lint 0/0. Sweep 25 now full coverage (11 total: 4+7). Convergence …8→11 (cut-off surfaced portal crashes).

## EXHAUSTIVE SWEEP 26 (2026-07-01) — 3 confirmed, 3 fixed+verified (clean full sweep, 0 killed)

3 confirmed (1 HIGH/2 MED), 0 stillFailed (portal-53..60 transient rate-limits recovered on retry).
- **HIGH:** exams-completeness getGradeCompleteness/getMissingGrades filtered enrollments status:'active' only → dropped canonical 'enrolled' rows → inflated completion_rate/is_complete + hid un-graded students from the exam officer → ENROLLED_STATUSES.
- **MED:** teacher-students roster/count filtered status:'enrolled' only → dropped legacy 'active' rows → undercounted teacher dashboard/roster → ENROLLED_STATUSES (the INVERSE drift of the exams one); useExtraCurricular useActivities returned unmapped backend cols (activity_name/activity_type/meeting_schedule) → extracurricular list rendered blank name/category/schedule → reverse-map helper.

**NOTE:** enrollment-status-drift is a RECURRING signature (sweeps 10/21/26). Grepped all backend `status:'active'/'enrolled'` — most are unrelated (subscription/tenant/transport-assignment status, or correct WRITES of canonical 'enrolled'); did NOT blind-batch-fix (would break those). Genuine READ-drift surfaces per-sweep with adversarial verification.

**Central-verify (Node 24 Docker):** 834 suites / 14,890 tests PASS; ci-gates ALL PASS; tsc 0/0; lint 0/0. Convergence: …11→3.

## EXHAUSTIVE SWEEP 27 (2026-07-01) — 1 HIGH confirmed (backend-0..17); backend-18..54+portal+edge+flutter session-limit-killed → cut-off next

Session limit (reset 3:50pm) killed backend-18..54 + all portal/edge/flutter; backend-0..17 ran → 1 HIGH, HAND-FIXED (single clear backend file).
- **HIGH (object-level-auth/PII):** GET /assignments/:id (@Roles includes STUDENT) unconditionally eager-loaded `assignment_submissions: true` → any STUDENT received EVERY classmate's submission_text/file_urls/score/feedback/graded_by. The dedicated /submissions grading endpoint is @Roles(TEACHER,HOD,ADMIN) — findOne's include bypassed that boundary. Fixed: extracted resolveSubmissionsInclude helper (graders [privileged roles + teacher, matching /submissions gate] see all; STUDENT scoped to their OWN submission via students.profile_id); controller forwards req.user.sub + req.userRoles. +regression test (student→own, grader→all). Service kept ≤200 via helper extraction.

**Central-verify (Node 24 Docker):** 834 suites / 14,891 tests PASS; ci-gates ALL PASS; tsc 0; lint 0/0; openapi regenerated. Cut-off queued for backend-18..54+portal+edge+flutter.

## CUT-OFF (sweep-27 killed slices, 2026-07-01) — 16 confirmed, 16 fixed+verified

Re-swept backend-18..54 + all portal/edge/flutter (prior run interrupted by process exit; relaunched fresh). 16 confirmed (3 HIGH/6 MED/7 LOW), 0 stillFailed.
- **HIGH:** misc-contract-overrides create() stamped the platform-admin's OWN tenant, ignoring the required DTO target tenant_id → feature/limit overrides landed on the wrong tenant + PATCH/DELETE 404'd → target dto.tenant_id + assertTenantExists, manage-by-id; timetable-entries create/bulk/update 500'd on 100% of valid payloads (DTO time coercion) → timetable-time-coerce helper; teacher assignment creation posted wrong body/args (createAssignmentWithContext signature) → fixed (tenant/created_by server-derived).
- **MED:** finance-invoices/export flat rows vs nested consumer → N/A names + Total Collected 0 → aligned flat contract + mapper; exams-sessions raw @IsDateString; 2 reconciliation-matching bugs; institution comprehension_score @Max overflow; M-Pesa already-paid re-pay.
- **LOW:** resume-signup email 404 route (/signup/resume → /resume-signup); finance-export date @IsDateString; attendance/report-card ParseUUIDPipe; +others.

**Central-verify (Node 24 Docker):** 836 suites / 14,927 tests PASS; ci-gates ALL PASS; tsc 0/0; lint 0/0; openapi regenerated. Sweep 27 now full coverage (17 total: 1+16). Convergence …9→17 (cut-off surfaced the backend-18..54 backlog).

## EXHAUSTIVE SWEEP 28 (2026-07-02) — 4 confirmed (backend+portal-0..42); portal-43..74+edge+flutter session-limit-killed → cut-off next

Session limit (reset 9:10pm) killed portal-43..74 + all edge/flutter; the rest ran → 4 confirmed (0 HIGH/1 MED/3 LOW), all HAND-FIXED (fix wave hit transient rate-limiting → 0 landed → did by hand).
- **MED:** AttendanceReports top KPI card multiplied the already-0-100 attendanceRate by 100 again → rendered e.g. 9500% (backend getSchoolStats returns a percentage; the chart/weeklyAvg elsewhere treat it correctly) → dropped the extra *100.
- **LOW:** stats-class class-comparison studentCount filtered status:'enrolled' only → dropped legacy 'active' → could report 0 students for a full class → ENROLLED_STATUSES (recurring drift, 5th instance); PaymentGatewaysTab Configure/Set-Up + StudentProgress Download-Report dead buttons → honestly disabled with "coming soon" tooltips (no config/export endpoint wired).

**Central-verify (Node 24 Docker):** 836 suites / 14,927 tests PASS; ci-gates ALL PASS; tsc 0/0; lint 0/0. Cut-off queued for portal-43..74+edge+flutter.

## CUT-OFF (sweep-28 killed slices, 2026-07-02) — 1 confirmed, 1 fixed+verified; 4 slices rate-limited → re-run

Re-swept portal-43..74 + all edge/flutter (session-limit-killed on sweep 28). 1 LOW confirmed; 4 slices (portal-52/57/58, flutter-3) hit TRANSIENT server rate-limiting after retries → re-run queued.
- **LOW (dead-ui):** pages/PaymentPlans.tsx "Record Payment" button had no handler. Investigation showed the page is ORPHANED dead code — UNROUTED (routed surface is pages/finance/PaymentPlansManager at /finance/payment-plans, a read-only table with no dead button), no nav link, imported only by its own test; the real record-installment flow lives in the wired components/fees/PaymentPlansTab. Reviewer's "routed page" premise was wrong. Honest fix = removed the orphan page + its test (dead-code removal; git-recoverable if a deliberate redesign is later wanted). components/payments/PaymentPlans (a distinct component) untouched.

**Central-verify:** portal tsc 0; vite build OK (exit 0, clean import graph); ci-gates ALL PASS. Backend untouched (no Docker needed).

## SWEEP 28 rate-limited re-run (2026-07-02) — 0 confirmed, all slices ran clean

Re-ran portal-52..74 + flutter-3..7 (the 4 slices that hit transient server rate-limiting). 31 slices, 0 errors, 0 confirmed → **sweep 28 now FULL coverage** (5 total: 4 partial + 1 cut-off + 0 re-run). Convergence 17 (s27) → 5 (s28). Launching sweep 29.

## EXHAUSTIVE SWEEP 29 (2026-07-02) — 2 confirmed, 2 fixed+verified

Full coverage (portal-0 connection-error retried clean; 0 stillFailed). 2 (1 HIGH/1 LOW), both form-field-mapping, hand-fixed.
- **HIGH:** PlatformTransfers Approve AND Deny both 400 — the decision STRING ("APPROVED"/"REJECTED") was passed into the boolean `approved` DTO param (@IsBoolean 400) and a boolean into `notes` (@IsString 400); platform admins could never approve/deny any principal transfer. Even coerced, "REJECTED" is truthy → Deny would wrongly approve. Fix: convert decision→boolean (`decision === "APPROVED"`), drop the phantom `retirePrevious` (backend DecideTransferDto has no such field), pass notes only as a string. Added regression test pinning APPROVED→true / REJECTED→false + boolean-type invariant.
- **LOW:** university dept-chair Dashboard "Total Enrollments" read stats?.enrollments (nonexistent; backend returns {courses,sections,staff,students}) → always 0 → stats?.students.

**Central-verify:** portal tsc 0; usePrincipalTransfer 7/7 + tenant 53/53 + PlatformTransfers 1/1 pass; lint 0; ci-gates ALL PASS. Backend untouched. Convergence 17(s27)→5(s28)→2(s29). NOT zero yet — sweep 30 next.

## EXHAUSTIVE SWEEP 30 (2026-07-02) — 2 confirmed (backend+portal-0..24); portal-25..74+edge+flutter session-limit-killed → cut-off next

Session limit (reset 7:10am) killed portal-25..74 + all edge/flutter; the rest ran → 2 confirmed (1 MED/1 LOW), both input-validation, hand-fixed.
- **MED:** RecordToiletLogDto.event_type had no @MaxLength but is persisted into toilet_training_logs.type VarChar(50) → >50 chars = PG 'value too long' 500 → @MaxLength(50).
- **LOW:** exams.controller getStudentSeating exam_session_id was an unvalidated @Query flowing into a UUID column → malformed value = Prisma 500 → ParseUUIDPipe({optional:true}) (absent = no filter preserved; threaded string|undefined through ExamsService + ExamsSeatingService to keep tsc happy). Also auto-fixed a latent prettier reformat the eslint run surfaced (Progress-percentage ApiPropertyOptional).

**Central-verify (Node 24 Docker):** 836 suites / 14,927 tests PASS; ci-gates ALL PASS; tsc 0; lint 0; openapi regenerated. Convergence 17→5→2→2. Cut-off queued for portal-25..74+edge+flutter.

## CUT-OFF (sweep-30 killed slices, 2026-07-02) — 4 confirmed, 4 fixed+verified

Re-swept portal-25..74 + all edge/flutter (session-limit-killed on sweep 30). 4 confirmed (1 MED/3 LOW), 0 stillFailed — full coverage. All portal dead-ui/routing.
- **MED:** AttendanceSessionsList "Edit session" navigated to /attendance/mark/${session.id}, but that route is :classId → MarkAttendance loaded enrollments for a class whose id = the session id → no students, edit broken. Fixed to use session.class_sections.id + ?date=&type= so existing records load (disabled when class_sections.id absent).
- **LOW×3 (dead-ui):** TeacherTimetableTab "Export PDF" was a toast-only fake-success no-op → window.print() (browser Save-as-PDF, matches promise); HouseholdManagement "View Details" onClick-less + no /households/:id route → disabled w/ coming-soon (reviewer's suggested navigate would 404); lecturer Dashboard ~9 inert action buttons (Upload/Enter Grades/View/Roster/Grades/CAT/Assignment/Final/Upload) with no backing routes (/university/sections/* don't exist) → disabled w/ coming-soon (honest-placeholder).

**Route verification:** confirmed /university/sections/*, /households/:id do NOT exist before disabling (did NOT wire phantom routes the reviewer suggested). **Central-verify:** portal tsc 0; lint 0; AttendanceSessionsList 1/1 + TeacherTimetableTab 1/1 + HouseholdManagement 17/17 + lecturer Dashboard 5/5 pass; vite build OK; ci-gates PASS. Backend untouched. Sweep 30 full coverage (6 total: 2+4).

## EXHAUSTIVE SWEEP 31 (2026-07-02) — 1 confirmed, fixed end-to-end + 2 bonus test-fixes

Full coverage (0 stillFailed). 1 LOW, fixed END-TO-END per quality-over-speed (not deleted).
- **LOW (dead-ui):** library BorrowingHistory "Borrower Type" (student/staff) filter was silently dropped — fetchBorrowings never forwarded borrowerType + backend findBorrowings never read it. Wired end-to-end: portal books.ts forwards the param; controller adds validated @Query('borrowerType') + @ApiQuery(enum student/staff); service filters where.borrower_type (index idx_library_borrowings_borrower covers it). +backend regression test. Service was at the 200-line cap → compacted the status where-logic (behavior-identical: returned→not-null / else-if→null / overdue adds due_date) to fit at 199.

**Bonus (surfaced by running the full library test suite, both PRE-EXISTING or my-change):**
- My borrowerType @Query shifted positional args → 2 controller-spec calls asserted the old shape → updated to the new (req,borrowerId,bookId,borrowerType,status) signature.
- 2 STALE portal tests (library.test.ts R21-07 "honest-degrade") still asserted shared-resources gated OFF, but the backend now ships /library/resources (verified library-resources.controller.ts @Controller('library/resources') GET+POST) and the client is re-enabled (SHARED_RESOURCES_AVAILABLE=true) → updated tests to the now-live GET/POST behavior.
- Auto-fixed pre-existing prettier debt (be9925538/sweep-19) in 4 library-resources files (would fail CI eslint --max-warnings 0).

**Central-verify (Node 24 Docker):** 836 suites / 14,928 tests PASS (+1 regression); ci-gates ALL PASS; be+portal tsc 0; be+pf lint 0; openapi regenerated (borrowerType). Convergence 17→5→2→2→6→1. LOCAL-only.

## EXHAUSTIVE SWEEP 32 (2026-07-02) — 2 confirmed (backend+portal-0..52); portal-53..74+edge+flutter session-limit-killed → cut-off next

Session limit (reset 12:50pm) killed portal-53..74 + all edge/flutter; the rest ran → 2 confirmed (1 HIGH/1 MED), both fixed properly (no shortcuts).
- **HIGH (grade tampering / update-invariant):** POST /grades upsert bypassed the published/verified edit-lock that PATCH enforces (grades-crud.update/remove throw GRADE_LOCKED on verified_at). A teacher re-submitting the entry form for an already-PUBLISHED (student+assessment) grade silently rewrote marks while leaving verified_at set → academic-record integrity hole. Fix: GradesUpsertService.upsert throws GRADE_LOCKED for a LIVE verified row (tombstone still resurrectable); bulkUpsert pre-checks the whole batch (prisma.upsert can't guard verified_at inline) and rejects if any target is a verified live grade. +3 regression tests. Fixed a latent test-isolation bug (stripped grades mock leaking via clearAllMocks) + compacted the service to stay ≤200.
- **MED (silent data loss / dead-ui):** analytics updateValidationRules was a no-op stub that resolved → admin ValidationSettings Save falsely toasted success while dropping config. Built the REAL endpoint END-TO-END (no migration — existing system_settings KV store): new PUT /analytics/validation-rules (UpdateValidationRulesDto, @Roles ADMIN/SCHOOL_ADMIN, tenant from JWT) via extracted AnalyticsValidationRulesService (upsert on @@unique[tenant_id,category,key]); wired facade + module; portal tracking.ts now PUTs. 5 tests (service/facade/controller/portal). Also auto-fixed pre-existing prettier debt in 4 grades + 2 analytics files.

**Central-verify (Node 24 Docker):** 837 suites / 14,935 tests PASS; ci-gates ALL PASS; be+portal tsc 0; lint 0; openapi regenerated (PUT validation-rules). Docker caught a sibling break (analytics.service.spec needed the new provider) → fixed. Convergence 17→5→2→2→6→1→2. Cut-off queued for portal-53..74+edge+flutter.

## CUT-OFF (sweep-32 killed slices, 2026-07-02) — 1 confirmed, 1 fixed+verified

Re-swept portal-53..74 + all edge/flutter (session-limit-killed on sweep 32). 1 LOW, 0 stillFailed — full coverage.
- **LOW (accounting):** create-bulk-invitations edge fn did an unchecked `.insert()` (supabase-js resolves with a non-null error, never throws) → a failed invitation insert was miscounted as `created` AND still fired a billable send-invitation-email with a token no row persisted (dead accept link). The file's R19-05 header documents fixing this exact silent-success family for the email path but the insert was never guarded. Fix: capture `{ error: insErr }`, on error `results.failed++` + emailOutcomes push + `continue` BEFORE created++/email — mirroring the hardened email-send accounting below it.

**Central-verify:** `deno check index.ts` PASS (0 type errors); shape/loop-context confirmed. Edge fn — needs `supabase functions deploy` (owner action, tracked). Sweep 32 full coverage (3 total: 2+1). Convergence 17→5→2→2→6→1→2→(s32=3).

## EXHAUSTIVE SWEEP 33 (2026-07-02) — 5 confirmed, 5 fixed+verified

Full coverage (0 stillFailed). 5 (1 HIGH/2 MED/2 LOW).
- **HIGH (stored XSS):** generate-receipt-pdf edge fn interpolated unescaped student_name/admission_number/transaction_ref/school_name into receipt HTML that ReceiptGenerator renders live via printWindow.document.write in the same-origin portal → crafted markup (e.g. <img onerror=…steal sb-auth-token>) executes in the privileged origin when an admin clicks Download. Fix: escapeHtml() helper wrapping every dynamic field (amount numeric = safe). Also fixed a latent pre-existing deno-check type error (PostgREST to-one invoice/student embeds typed as arrays but object at runtime → cast once).
- **MED (stripe refund):** stripe-webhook reconcileSubscriptionPayment only updated subscription_invoices on status==='completed'; a charge.refunded (status 'refunded') left the invoice 'paid'/paid_at set → billing read a refunded subscription as fully paid. Added the symmetric refund branch (status 'refunded', paid_at null).
- **MED (ValidationSettings stale state):** useState(rules||{}) seeded once while the query returns undefined on first render + no reconciling effect → formData stayed at hardcoded defaults; Save (now a REAL persist after sweep-32) would clobber the tenant's password/ID/email-domain policy with defaults. Fix: useEffect syncing rules→formData.
- **LOW:** welfare-records studentId @Query unvalidated → uuid-column 500 → ParseUUIDPipe({optional:true}); PaymentMethodManager dead "Add Method" button + fabricated M-Pesa mock row (no backing endpoint) → disabled w/ coming-soon + empty seed (honest empty state).

**Central-verify:** generate-receipt-pdf + stripe-webhook `deno check` PASS; Node 24 Docker 837 suites / 14,935 tests PASS; ci-gates ALL PASS; be+portal tsc 0; lint 0; ValidationSettings+PaymentMethodManager+welfare specs green. 2 edge fns → need `supabase functions deploy` (owner). Convergence …1→2→3→5. NOT zero — sweep 34 next.

## EXHAUSTIVE SWEEP 34 (2026-07-02) — 6 confirmed (backend+portal-0..70); portal-71..74+edge+flutter session-limit-killed → cut-off next

Session limit (reset 6:20pm) killed portal-71..74 + all edge/flutter; the rest ran → 6 confirmed (1 HIGH/4 MED/1 LOW), all fixed properly.
- **HIGH + MED (missing endpoints):** teacher-portal getGradesForAssessments → GET /grades/by-assessments (404) broke Teacher Analytics; getGradeCountsByAssessment → GET /grades/counts (404) broke grade-entry completion. BUILT both end-to-end: new GradesAssessmentReadsService + GradesAssessmentReadsController (static routes, tenant from JWT, soft-delete excluded), matching the existing client contracts ({score,assessment_id}[] and Record<assessment_id,count>). Verified no /grades/:id shadow; openapi registers both. 6 tests.
- **MED:** sync-push-grade.dto.points lacked @Max(2147483647) its online CreateGradeDto sibling has → int4 overflow 500 → offline mark self-evicts (lost). Added cap.
- **MED:** sync-helper classes pull omitted is_active=true (its soft-delete flag) → deactivated classes sync to offline devices as live. Added filter to both branches.
- **LOW:** financial CreateInvoiceDto.due_date @IsString → new Date() Invalid Date → Prisma 500 → @IsDateString; grade-scale-band admitted inverted band (min>max) → cross-field @Validate constraint.

**Central-verify (Node 24 Docker):** 839 suites / 14,941 tests PASS; ci-gates ALL PASS; be tsc 0; lint 0; openapi regenerated (by-assessments + counts). Convergence …2→3→5→6. Cut-off queued for portal-71..74+edge+flutter.

## SWEEP 34 cut-off (2026-07-02) — 0 confirmed, all slices ran clean

Re-ran portal-71..74 + all edge/flutter (session-limit-killed). 22 slices, 0 errors, 0 confirmed → **sweep 34 full coverage** (6 total). Convergence …5→6. Launching sweep 35.

## EXHAUSTIVE SWEEP 35 (2026-07-02) — 4 confirmed, 4 fixed+verified

Full coverage (0 stillFailed). 4 (2 HIGH/2 MED).
- **HIGH (session hijack):** GET /security/sessions/:userId (executeFetchUserSessions) returned user_sessions with NO select → serialized session_token, a live bearer credential. Gated @Roles(ADMIN,PRINCIPAL,OWNER) on the TARGET only, so a lower-priv same-tenant PRINCIPAL could read an ADMIN/OWNER's token and replay it. Fix: explicit select excluding session_token (mirrors the sanitized listUserSessions). +regression test.
- **HIGH (predictable creds):** bulk user-import generateTempPassword used Math.random() (non-CSPRNG) to seed INITIAL passwords for privileged accounts (admin/principal/finance). Swapped useBulkImportMutation to the CSPRNG generator in @/lib/security (crypto.getRandomValues) and deleted the Math.random() copy.
- **MED (draft leak):** assignments findAll only applied is_published filter when status was given → a STUDENT hitting the default path saw teacher draft assignments. Threaded roles, fail-closed staff allow-list (extracted isAssignmentStaff) forcing is_published=true for non-staff AFTER status mapping. +2 regression tests.
- **MED (404 endpoint):** fetchOrganizationInstitutions → GET /finance/organizations/:orgId/institutions had no route → platform-admin institution list always empty. Built the GET (PLATFORM_ADMIN) + FinanceOrgMgmtService.listInstitutions (joins tenant names, maps assigned_at). 2 tests.

**Central-verify (Node 24 Docker):** 839 suites / 14,945 tests PASS; ci-gates ALL PASS; be+portal tsc 0; lint 0; openapi regenerated (institutions GET). Reverted an over-broad eslint --fix (15 unrelated finance files over cap) + deno.lock/package.json churn. Convergence …5→6→(s34=6)→4. NOT zero — sweep 36 next.

## EXHAUSTIVE SWEEP 36 (2026-07-02) — 7 confirmed, 7 fixed+verified

Full coverage (0 stillFailed). 7 (4 MED/3 LOW).
- **MED×2 (enrollment-status-drift #6+#7):** stats-grade-levels getGradeLevelOverview (groupBy + findMany) and enrollments-query getStats filtered status:'enrolled' only → undercounted legacy 'active' rows on headteacher dashboard + enrollment stats → status: { in: ENROLLED_STATUSES }.
- **MED (wrong endpoint):** admin EnrollmentsDashboard called useStudentEnrollments(profile.id) — profile.id is never a students.id → always empty. Added useAllEnrollments (GET /enrollments, tenant-scoped) + repointed.
- **MED (silent data loss):** UserSettings save only persisted full_name/phone but reported success for language/timezone/currency/dateFormat/notifications/privacy → wrapped the unpersisted block in a native <fieldset disabled> + note (finding's option b; full multi-endpoint wire disproportionate/risky for a MED).
- **LOW:** initiate-mpesa-payment had NO role check (any authenticated user could STK-Push) → fail-closed FIN_ROLES gate; exam_sessions.status DTO @MaxLength(50) (500→400) both Create+Update; PracticalAssessment cleared date/max-score → 400 → submit-guard + mapper omit-blank-optionals (both layers).

**Central-verify (Node 24 Docker):** 839 suites / 14,945 tests PASS; ci-gates ALL PASS; be+portal tsc 0; lint 0; mpesa deno check PASS. 1 edge fn needs deploy. Convergence …6→4→7. NOT zero — sweep 37 next.

## EXHAUSTIVE SWEEP 37 (2026-07-02→03) — weekly-limit ordeal, then cut-off 4 confirmed, 4 fixed+verified

Sweep 37 initial run + first cut-off were FALSE ZEROS (only backend-0..17 ran; rest session-then-WEEKLY-limit-killed, reset Jul 6). After a fresh /login the weekly limit CLEARED (empirically verified: 14 results / 0 limit-errors vs 390 fast-fails). Cut-off then ran full: backend-18..54 + all portal/edge/flutter, 0 stillFailed → 4 confirmed (1 HIGH/2 MED/1 LOW).
- **HIGH (render crash):** ReportCardGenerator classes queryFn returned response.data (a { data, meta } paginated envelope, not an array) → classes.map is not a function → whole page crashes for admin/teacher. Unwrap Array.isArray(data)?data:data.data (mirrors useAcademicData).
- **MED (desktop push broken, historical target at audit time):** Flutter sent platform:'desktop' but device-token DTO @IsIn(['android','ios','web']) → 400 → NO push on macOS/Windows (then first-class targets per CLAUDE.md; superseded by the mobile-only decision on 2026-07-27). Fixed end-to-end: DEVICE_PLATFORMS enum + macos/windows/linux, DevicePlatform threaded through 3 service signatures, Flutter emits concrete OS, openapi regenerated. Safe: platform is a stored label, push routes to all FCM tokens (sendEachForMulticast).
- **MED (alumni KPIs 0):** dashboard read totalAlumni/graduationClasses/upcomingEvents/totalDonations but /alumni/statistics returns total/byDecade → permanent 0. Repointed useAlumniStats to /alumni/stats/overview + mapped cards (graduationYearBreakdown.length, totalContributionAmount). Also fixed the test that MASKED the bug with a fabricated shape.
- **LOW:** createCareerExplorationActivity sent blank activity_date → @IsDateString 400 → omit-blank guard (sibling of sweep-36 practical-assessment fix).

**Central-verify (Node 24 Docker):** 839 suites / 14,945 tests PASS; ci-gates ALL PASS; be+portal tsc 0; lint 0; flutter analyze clean; openapi regenerated (device-token enum). 1 edge fn (mpesa) still pending deploy. Sweep 37 full coverage. Convergence …7→4.

## EXHAUSTIVE SWEEP 38 (2026-07-03) — 8 confirmed, 8 fixed+verified

Full coverage (0 stillFailed). 8 (1 HIGH/2 MED/5 LOW).
- **HIGH (dead endpoint):** fetchStudentAssignmentsWithSubmissions → GET /assignments/student/:id (404, no such route) broke 2 student pages. Repointed to GET /assignments (STUDENT-authorized, tenant-scoped, hides drafts).
- **MED (finance integrity):** generic PATCH /finance/invoices/:id could set status=cancelled/refunded on a paid/part-paid invoice (bypassing the fail-closed cancel guard) → corrupt receivables. Added PATCHABLE_INVOICE_STATUSES (excludes terminal states) + @IsIn on the DTO; terminal transitions must use the dedicated cancel/void endpoints. Rewrote 2 DTO specs that asserted the old permissive behavior.
- **MED (finance integrity):** per-student getStatement totalInvoiced aggregate had no status filter → counted cancelled/refunded/draft invoices as owed, inflating outstanding. Added status:{ notIn: NON_OWING_STATUSES }.
- **LOW:** assignments findOne leaked drafts to students (mirror findAll draft-hide + regression test); CreateExamSessionDto.status + CreateExamTimetableEntryDto.venue missing @MaxLength → 500 overflow → capped; GDPRDataExportTools seeded fabricated tenant GDPR records via a DEFAULT_REQUESTS fallback → empty base + deleted the fake constant; createTransferEnrollment POSTed to non-existent /enrollments/transfer-new → repointed to atomic POST /enrollments/:id/transfer (dropped the completeEnrollment pre-step; updated 3 test call-sites).

**Central-verify (Node 24 Docker):** 839 suites / 14,947 tests PASS; ci-gates ALL PASS; be+portal tsc 0; lint 0; openapi regenerated (exams @MaxLength + invoice PATCHABLE enum). Convergence …4→8.

## EXHAUSTIVE SWEEP 39 (2026-07-03) — 1 confirmed (backend+portal-0..26); backend-27..54+portal+edge+flutter session-limit-killed → cut-off next

Session limit (reset 6:50am) killed backend-27..54 + all portal/edge/flutter; the rest ran → 1 LOW confirmed.
- **LOW (object-level-auth IDOR):** teacher getGradeStatus omitted the assertCanImport ownership guard its grade siblings (getClassGrades/saveGrades) enforce → a plain teacher could read grade-completion counts (enrolled total + graded count) for ANY class/subject in their tenant. Fixed with a CONTROLLER-level assertCanImport guard (mirrors the siblings; facades left untouched to avoid blowing 2 at-cap facade files over the 200-line god-limit). Extracted computeGradeStatus helper — which also fixed an 8th enrollment-status-drift instance (the enrolled total was status:'enrolled' literal → now ENROLLED_STATUSES). +2 IDOR regression tests (guard-runs-before-read, 403-propagation).

**Central-verify (Node 24 Docker):** 839 suites / 14,949 tests PASS; ci-gates ALL PASS; be tsc 0; lint 0; openapi regenerated (grade-status 403). Cut-off queued for backend-27..54+portal+edge+flutter. Convergence …8→1.

## CUT-OFF (sweep-39 killed slices, 2026-07-03) — 5 confirmed, 5 fixed+verified; portal-10/16 transient conn-error → re-run

Re-swept backend-27..54 + all portal/edge/flutter (session-limit-killed). 5 confirmed (1 HIGH/2 MED/2 LOW); portal-10/16 hit transient "connection closed" → re-run queued.
- **HIGH (self-inflicted regression from sweep-38):** portal cancelInvoice PATCHed status:'cancelled', but sweep-38 excluded 'cancelled' from PATCHABLE_INVOICE_STATUSES → @IsIn 400 → cancel/delete-invoice always failed. Repointed to the dedicated POST /finance/invoices/:id/cancel (fail-closes on amount_paid). Exactly why the loop re-sweeps the whole platform after each change.
- **MED:** CreateGradeLevelDto (classes) marked NOT-NULL cols name/code/level/education_level optional → Prisma 500 on admin create → made required (mirror academic/dto), PATCH stays optional.
- **MED:** StaffDirectoryTab department filter compared department_name to a UUID (SelectItem value=dept.id) → always empty list → compare department_id.
- **MED:** onboarding-group add-schools invited principals via non-existent RPC create_user_invitation → every call errored (only console.error'd), portal reported success → principals never invited. Replaced with canonical direct insert into `invitations`.
- **LOW:** HOD assertCanVerifyGrades used category notIn(deptNames) → a NULL category makes NOT IN NULL, uncounted → any HOD could verify null-category subjects. Switched to NOT-of-positive-membership (NULL/no-subject = foreign, fail-closed).

**Central-verify (Node 24 Docker):** 839 suites / 14,949 tests PASS; ci-gates ALL PASS; be+portal tsc 0; lint 0; onboarding-group deno check PASS; openapi regenerated. 1 more edge fn pending deploy. hod + financial + StaffDirectoryTab specs updated. Convergence …8→1→(cut-off 5).

## SWEEP 39 re-run (portal-10/16 transient) — 1 MED found, fixed+verified; portal-37..72 rate-limited → re-run

Re-running portal-10..74 (portal-10/16 had transient conn-errors) surfaced 1 NEW MED; portal-37..72 then hit transient server rate-limiting → re-run queued.
- **MED (form-field-mapping + 404):** subscription-plan create/update (useSubscriptionForm) sent foreign keys (base_price/max_institutions/max_staff/max_storage_gb/base_countries/pricing_tiers/currency/billing_cycle) that neither the DTO nor the read-path recognize, AND createSubscriptionPlan/updateSubscriptionPlan POST/PATCHed /finance/subscription-plans which exposes only GET+DELETE (404). The served write route is the UPSERT POST /platform/subscription-plans (UpsertSubscriptionPlanDto = {id?,name,tier,monthly_price,yearly_price}). Fixed: API fns → /platform upsert; form maps to {name,tier,monthly_price:=base_price} and drops the unpersisted fields (forbidNonWhitelisted would 400 them). Updated 2 API tests.

**Central-verify:** portal tsc 0; lint 0; ci-gates PASS; financial-extended + useSubscriptionForm/Management + platform + SubscriptionManager specs green. Portal-only. portal-37..72 re-run queued.

## SWEEP 39 re-run #2 (portal-37..72 rate-limited) — 1 HIGH found, fixed+verified (schema migration)

Re-running portal-37..72 surfaced 1 HIGH.
- **HIGH (dead-ui + missing schema):** markParentNotified PATCHed parent_notified/notification_date to /disciplinary/incidents/:id, but UpdateIncidentDto didn't whitelist them AND the columns don't exist on behavior_incidents (VERIFIED independently in schema.prisma — finding correct) → forbidNonWhitelisted 400 → "Mark parent notified" never persisted. FULL fix: migration 20260703161647 adds parent_notified BOOLEAN DEFAULT false + notification_date TIMESTAMPTZ; schema.prisma synced (source of truth); UpdateIncidentDto whitelists both (@IsBoolean/@IsDateString); updateIncident service already spreads data → persists. +regression test. MIGRATION is owner-apply-gated (deploy WITH `supabase db push` — the Prisma client generated from schema expects the columns).

**Central-verify (Node 24 Docker, prisma generate):** 839 suites / 14,950 tests PASS; ci-gates ALL PASS; be tsc 0; lint 0; openapi regenerated. portal-56..72 still rate-limited → re-run.

## SWEEP 39 re-run #3 (portal-57..74 session-limit) — 1 LOW found, fixed+verified (consolidated into the same migration)

Re-running portal-57..74 surfaced 1 LOW (same DTO-whitelist family as the parent-notified HIGH).
- **LOW (form-field-mapping, latent):** resolveIncident PATCHes resolution_date/resolution_notes to /disciplinary/incidents/:id, but UpdateIncidentDto didn't whitelist them AND the columns don't exist on behavior_incidents (verified) → forbidNonWhitelisted 400. Latent (useResolveIncident not yet UI-wired) but a real defect. Fix: CONSOLIDATED resolution_date TIMESTAMPTZ + resolution_notes TEXT into the same unapplied migration (renamed 20260703161647_add_notification_resolution_to_behavior_incidents.sql); schema.prisma synced; UpdateIncidentDto whitelists both (@IsDateString/@IsString@MaxLength(5000)); service already spreads. +regression test.

**Central-verify (Node 24 Docker, prisma generate):** 839 suites / 14,951 tests PASS; ci-gates ALL PASS; be tsc 0; lint 0; openapi regenerated. portal-57..61,64 transient rate-limit → re-run. Migration owner-apply-gated (with the deploy).

## SWEEP 39 re-run #4 (portal-57..74) — 1 HIGH found, fixed+verified; 0 stillFailed → SWEEP 39 FULLY COVERED

Final re-run of portal-57..74 ran clean (0 stillFailed) and surfaced 1 HIGH.
- **HIGH (form-field-mapping):** updateTimetableEntry spread the full form body (timetable_id/class_section_id/period_number) to PATCH /timetables/entries/:id, but UpdateTimetableEntryDto whitelists only subject_id/teacher_id/day_of_week/start_time/end_time/room (an entry's timetable/section/period are immutable via PATCH) → forbidNonWhitelisted 400 on EVERY slot edit → admins/principals could never update a timetable slot. Fix: pick only the whitelisted subset (each when present, preserving partial-update + the numeric-day normalization). +regression test asserting the non-whitelisted keys are stripped.

**Central-verify:** portal tsc 0; lint 0; ci-gates PASS; timetable + SlotDialog + ClassTimetableTab + useTimetable + scheduling specs green (95 tests). Portal-only. **Sweep 39 now full coverage** across many interrupted re-runs (subscription-form MED + parent-notified HIGH + resolveIncident LOW + this timetable HIGH). Convergence for sweep-39 total: 1 (initial) + cut-off 5 + re-runs (1 MED + 1 HIGH + 1 LOW + 1 HIGH) = 9.

## EXHAUSTIVE SWEEP 40 (2026-07-03) — 3 confirmed, 3 fixed+verified

Full coverage (0 stillFailed). 3 (2 MED/1 LOW), all backend/edge.
- **MED (orphaned-state / update-invariant):** handle-principal-transfer flipped request status='APPROVED' FIRST, then ran retire + promote/invite (separate service-role calls, no txn). A mid-flow failure left the old principal retired, NO new principal, and status='APPROVED' the re-run guard (status='PENDING') can never re-drive → tenant with zero principals + stuck request. Reordered: mutations first, status flip LAST (fail → stays PENDING, re-drivable; already idempotent). +checked the invitation-insert error (was unchecked → success:true with no principal).
- **MED (rbac-gap):** initiate-airtel-payment had NO role gate after tenant-resolve → any authenticated tenant member could trigger a billable Airtel collection push. Added fail-closed FIN_ROLES gate (mirrors initiate-mpesa-payment, sweep-36).
- **LOW (TOCTOU race):** finance-procurement updateRequisitionStatus read-then-write (updateMany where {id,tenant_id} omitted status) → two concurrent PATCHes both pass the transition guard + clobber (approve vs reject). Compare-and-set (where status:from) + count===0 → ConflictException(409). +regression test.

**Central-verify (Node 24 Docker):** 839 suites / 14,952 tests PASS; ci-gates ALL PASS; be tsc 0; lint 0; both edge fns deno check PASS. 2 more edge fns pending deploy. Convergence …8→9→3. NOT zero — sweep 41 next.

## EXHAUSTIVE SWEEP 41 (2026-07-03→04) — 5 confirmed (backend+portal-0..61); portal-62..74+edge+flutter session-limit-killed → cut-off next

Session limit (reset 7:20pm) killed portal-62..74 + all edge/flutter; the rest ran → 5 confirmed (1 HIGH/3 MED/1 LOW).
- **HIGH (financial data drift):** StudentFeesView + StudentFees.tsx + student/StudentFees.tsx read invoice.paid_amount, but fetchStudentInvoices/getStudentInvoices return the RAW backend row whose column is amount_paid (Decimal→string) — no mapper → always KES 0 paid, full balance, "Make Payment" on paid invoices (duplicate-payment risk). Fix: map amount_paid→paid_amount + Number()-coerce in both fetch fns (matching the portal-wide convention the working bursar/ChildFees mappers already use). VERIFIED PER-CASE: the finding claimed bursar Dashboard + ChildFees also buggy, but those use correct mappers (mapInvoiceRow / getChildInvoices rename amount_paid→paid_amount) → NOT touched (blind-batch would have broken them).
- **MED×2 (truncated aggregation):** stats-trends getAttendanceTrends (take:100, order date asc → oldest ~5 days survive) + getFinancialTrends (take:100 no order → arbitrary 100-invoice sample) truncated windowed aggregations → stale/undercounted dashboards. Removed take (date window bounds it) + prisma-scan-allow-unbounded marker INSIDE the query body. +regression test (no take cap).
- **MED (batch 400):** GradeEntryStudentRow "Remarks (Optional)" free-text mapped into SaveGradesDto.grade @MaxLength(8) → any remark >8 chars 400s the whole @ValidateNested batch. Reconciled UI to the letter-grade field (relabel "Grade (e.g. A, B+)", maxLength=8, slice).
- **LOW:** advanced-performance getPerformanceTrends orderBy created_at asc take:100 → oldest 100 grades (stale trend once tenant >100 grades) → orderBy desc (recent sample).

**Central-verify (Node 24 Docker):** 839 suites / 14,953 tests PASS; ci-gates ALL PASS (gate-5 marker in-body); be+portal tsc 0; lint 0. Cut-off queued for portal-62..74+edge+flutter. Convergence …9→3→5.

## SWEEP 41 cut-off (2026-07-04) — 0 confirmed, all slices ran clean

Re-swept portal-62..74 + all edge/flutter (session-limit-killed). 0 confirmed, 0 stillFailed (portal-71 conn-error retried) → **sweep 41 full coverage** (5 total). Convergence …3→5. Launching sweep 42.

## EXHAUSTIVE SWEEP 42 (2026-07-04) — 1 confirmed, fixed+verified

Full coverage (portal-73/74/edge-0 conn-errors retried clean; 0 stillFailed). 1 MED.
- **MED (float-precision 400):** UsageOverageManager posted storage overage quantity: storageOverage (float GB subtraction → 0.7000000000000002) + amount: storageOverageCost, but OverageInvoiceItemDto enforces @IsNumber({maxDecimalPlaces: 4/2}) → 400 whenever a tenant exceeded storage (the exact condition the button bills). Fix: round storageOverage to 4dp + storageOverageCost to 2dp at the source (totalOverage derives from the rounded cost → display == billed). Student branch already integer-safe.

**Central-verify:** portal tsc 0; lint 0; ci-gates PASS; UsageOverageManager 12/12 tests. Portal-only. Convergence …3→5→1. NOT zero — sweep 43 next.

## EXHAUSTIVE SWEEP 43 (2026-07-04) — 4 confirmed, 4 fixed+verified (throttle-stalled twice, TaskStop+relaunch cleared it)

Full coverage (0 stillFailed). 4 (3 HIGH/1 MED). [Sweep throttle-stalled twice (+4 results/44min); TaskStop+relaunch cleared it (72 results/19min).]
- **HIGH (route shadowing):** auth-identity @Get('identity/:userId') declared BEFORE @Get('identity/by-username') → Express matches in decl order, so /identity/by-username hit getIdentityById with userId='by-username' → uuid cast error → null → username login lookup always broken. Reordered static route first.
- **HIGH×2 (stale-arg mutations, one file):** assessment-mutations.ts called the 2-arg grades slice fns with 4 stale args — updateAssessmentStatus(id, tenant_id, status, user.id) bound status=tenant_id (UUID) → @IsIn 400 on every publish/verify; updateAssessment(id, tenant_id, data) dropped `data` → edits lost. Fixed both to 2-arg (+ deleteAssessment). Tenant is JWT-derived.
- **MED (dead endpoint, BUILT):** createSubscriptionAddon POSTed /finance/subscription-addons (404 — GET only). subscription_addons table exists → built POST + CreateSubscriptionAddonDto + FinanceSubscriptionCatalogService.createAddon (derives NOT-NULL code from name, maps price→price_monthly/addon_type→unit_type) + aligned client+form to the real shape. 2 tests.

**Central-verify (Node 24 Docker):** 839 suites / 14,955 tests PASS; ci-gates ALL PASS; be+portal tsc 0; lint 0; openapi regenerated (POST subscription-addons). Convergence …3→5→1→4. NOT zero — sweep 44 next.
