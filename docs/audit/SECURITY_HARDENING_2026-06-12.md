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

## Owner-only follow-ups (external)

- `supabase functions deploy` the 9 touched edge functions (code fixed; deploy is
  the owner's action). Their tenant/amount hardening takes effect on deploy.
- Backend redeploy picks up the controller/guard/throttler/CORS changes.
- Portal redeploy picks up the session-flush/role-guard changes.
- (Optional) wire `clearRolesCache(userId)` into any future client-side role-mutation flow for instant invalidation.
