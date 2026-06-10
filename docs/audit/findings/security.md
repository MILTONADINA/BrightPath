# BrightPath — Phase 2 Source-Level Security Findings

> Auditor: security-auditor (OWASP Top 10 2021 / ASVS)
> Date: 2026-06-10
> Scope: `backend/src/**`, `apps/portal/src/**`, `apps/flutter/lib/**`, `supabase/functions/**`
> Mode: READ-ONLY. No source files modified. Nothing marked resolved (verification-gatekeeper re-verifies).
> Ground facts honored: Supabase JWTs; RolesGuard is fail-closed; `@SkipRoles` = auth-only and must tenant-scope any non-self id; `tenant_id` derived from `profiles` via the caller's `sub`, never from the body.

---

## Summary

A deep, evidence-first sweep across all nine priority checks. The platform's core
authZ posture is strong: the `RolesGuard` is genuinely fail-closed, tenant context
is derived strictly from the verified JWT (with an unconditional spoof-detection
check on any client-supplied `tenant_id`), all raw SQL is parameterized, Helmet +
an explicit CORS allowlist are in place, the global `ValidationPipe` runs
`whitelist + forbidNonWhitelisted + transform`, and the JWT strategy enforces
expiry/audience/issuer and fails closed on profile lookup.

**One genuine cross-tenant IDOR was found** in the legacy `communication/messages`
read/thread/mark-read cluster (SEC-1) — those handlers scope only by `tenant_id`,
not by sender/recipient participation, so any authenticated tenant member can read
another user's private message or thread by enumerating a UUID. The parallel,
newer `messages/conversations` cluster does this correctly (`verifyParticipant`),
which makes the legacy gap stand out.

The remaining findings are LOW / hardening / defense-in-depth.

### Finding counts by severity
- CRITICAL: 0
- HIGH: 1  (SEC-1)
- MEDIUM: 1 (SEC-2)
- LOW: 4    (SEC-3, SEC-4, SEC-5, SEC-6)

---

## Findings

| id | severity | owasp_or_asvs | file:line | root_cause | proposed_fix |
|----|----------|---------------|-----------|------------|--------------|
| SEC-1 | HIGH | A01:2021 Broken Access Control (IDOR) / ASVS 4.2.1 | `backend/src/communication/messages.service.ts:97` (`findOne`); `backend/src/communication/messages-thread.service.ts:71` (`getThread`); `backend/src/communication/messages-thread.service.ts:11` (`markAsRead`) | The `@SkipRoles` `communication/messages` controller passes only `(id, tenantId)` to read/thread, and `(id, userId, tenantId)` to mark-read but the lookup `where` is `{ id, tenant_id }` with **no sender/recipient participation filter**. Any authenticated member of a tenant can read another user's private message body + thread + recipient list, or flip read-state, by enumerating the message UUID. | Resolve participation server-side: in `findOne`/`getThread`, require the caller (`req.user.sub`) to be `sender_id` OR present in `message_recipients` for that message (the controller already has `req.user.sub` available — see `messages.controller.ts:54/61/110`). Mirror the established `messages/messages-read.service.ts` `verifyParticipant(...)` pattern used by the real-time cluster. Return 403/404 on non-participants. |
| SEC-2 | MEDIUM | A03:2021 Injection (filter injection) / ASVS 5.3.x | `backend/src/search/search.controller.ts:42,49,55` | The Meilisearch filter is built by raw string interpolation: `filter: \`tenant_id = ${tenantId}\``. `tenantId` is currently sourced from the verified JWT (not user input), so it is not exploitable today — but it is an un-escaped filter-string primitive. If `tenantId` is ever empty/undefined the filter degrades, and the pattern invites future filter-injection if any caller-supplied value is added. | Build the filter with Meilisearch's parameterized/array filter form and guard against an empty `tenantId` (reject or return empty when `!tenantId`) instead of emitting `tenant_id = undefined`. Defense-in-depth: never string-interpolate identifiers into a search filter. |
| SEC-3 | LOW | A05:2021 Security Misconfiguration / ASVS 13.x (CORS) | `backend/src/serverless.ts:46` (`resolveCorsOrigin` localhost regex) | The serverless (production) CORS resolver allows any `http://localhost:<port>` / `127.0.0.1:<port>` origin via `^http:\/\/(localhost|127\.0\.0\.1):\d+$`, and the handler sets `Access-Control-Allow-Credentials: true`. This is intended for dev but is matched on the prod entry too, so a page served from a victim's localhost could be CORS-allowed against prod. Impact is bounded because auth is Bearer-token (no ambient cookie credential to ride), so this is defense-in-depth rather than an exploitable CSWSH. | Gate the localhost branch behind `process.env.NODE_ENV !== 'production'` so production only echoes the env allowlist + the scoped `*.vercel.app` regex. |
| SEC-4 | LOW | A05:2021 Security Misconfiguration / ASVS 14.3 (secrets hygiene) | `backend/.env.development` (tracked); keys `REDIS_PASSWORD`, `MEILISEARCH_API_KEY` carry non-empty values | `backend/.env.development` is committed (`git ls-files` confirms) and contains non-empty `REDIS_PASSWORD` and `MEILISEARCH_API_KEY` values (`REDIS_HOST=localhost`, so these read as local-dev creds, not prod). Root `.env` and `apps/portal/.env.production` only carry the public Supabase anon key (safe). No `sk_live_`/`AKIA`/`BEGIN PRIVATE KEY`/hardcoded JWT literals were found anywhere in source. | Confirm the two dev values are throwaway local creds; if so, replace with empty placeholders and untrack the file (`git rm --cached backend/.env.development`); if any value was ever used against a shared/remote service, rotate it. Keep `.env*.local` (already gitignored) for real local secrets. |
| SEC-5 | LOW | A07:2021 Identification & Authentication Failures / ASVS 3.x (JWT) | `backend/src/auth/supabase.strategy.ts:35-46` | Issuer validation is applied conditionally: `...(issuer ? { issuer } : {})`. If `SUPABASE_URL` / `VITE_SUPABASE_URL` is unset in an environment, the `iss` claim is **not** validated, so a token from a different Supabase project (sharing the same JWT secret, e.g. a misconfigured staging/prod split) would be accepted. Audience (`authenticated`) and expiry are always enforced; this is hardening. **GUARDED ZONE (`backend/src/auth/**`) — observation only, no rewrite proposed.** | Owner decision: require `SUPABASE_URL` at boot (fail fast like the existing `SUPABASE_JWT_SECRET` guard) so `issuer` is always enforced in any deployed environment. |
| SEC-6 | LOW | A04:2021 Insecure Design (input validation by delegation) / ASVS 5.1.x | `backend/src/sync/sync-record.controller.ts:70,88`; `backend/src/finance/finance-gateway-settings.controller.ts:89` | Three mutation bodies are typed `@Body() Record<string, unknown>` instead of a DTO class, so the global `ValidationPipe` does not whitelist them at the controller boundary. Both are intentional and documented: sync-record delegates to per-table whitelist DTOs via `validateSyncDto(...)` inside `SyncUpsertService` (verified — `sync-upsert.service.ts:49-61` validates against `SyncPushAttendanceDto`/`SyncPushGradeDto`/etc.), and the finance `configure` body is an opaque encrypted gateway config. Risk is low because validation happens one layer down. | Keep the delegated validation, but add a thin envelope DTO (e.g. `{ [allowed top-level keys] }`) or an explicit assertion comment + test so the "loose body" contract can't silently regress to no validation. No change needed if the per-table whitelist tests already cover every `ALLOWED_SYNC_TABLES` entry. |

---

## Clean checks (verified, found CLEAN — negative results are evidence)

### C1 — @SkipRoles IDOR sweep (the priority check)
Enumerated every `@SkipRoles` site (`grep -rn '@SkipRoles' backend/src` → 70 occurrences / 40 files) and traced each handler that receives a non-self id:

- **Tenant-scoped correctly (CLEAN):**
  - `organization-config.controller.ts` `:tenantId/config` → service validates `tenantId === resolvedTenant`, else returns `{config:{}}` (`organization-config.service.ts:118-137`).
  - `organization.controller.ts` `schools/:id/basic` → `getSchoolBasic(user.tenant_id, id)` scopes by caller tenant; 404 otherwise.
  - `organization-detail.controller.ts` `schools/:schoolId/parents` → `findFirst({ id: schoolId, tenant_id })` then students/guardians scoped by tenant (`organization-detail.service.ts:117-163`).
  - `users-admin.controller.ts` `:id/roles`, `:id/max-level` → `UsersRolesService.scopedWhere` returns own rows for self, `{ user_id, tenant_id: callerTenant }` for others — guessed UUIDs cannot read another tenant's roles (`users-roles.service.ts:41-49`).
  - `notification.controller.ts` mark/delete `:id` → `notification-records.service.ts:49-56,101-108` filter `{ id, recipient_id: userId, tenant_id }` (self + tenant).
  - `staff/leave/leave.controller.ts` cancel `:id` → `cancel(id, tenantId, staffId)` filters `{ id, tenant_id, staff_id }` (`leave-requests.service.ts:136-139`).
  - `messages/messages-conversations.controller.ts` `conversations/:id` → passes `req.user.sub`; service calls `verifyParticipant` (`messages-read.service.ts:109`).
  - `billing-plans.controller.ts` `plans/:planId/tier` → returns only a tier-name string (no tenant data).
  - `security-onprem.controller.ts` `session/current` → `sub(req)` (self only).
- **Cross-tenant by design, but PLATFORM_ADMIN-only or explicitly checked (CLEAN):** `entitlements.controller.ts:52` (`tenant/:tenantId` rejects `req.user.tenant_id !== tenantId`), `finance-org-mgmt.controller.ts` (`:orgId` scoped to caller tenant in service), `finance-platform-writes.controller.ts` / `platform-tenants.controller.ts` `:tenantId/*` (`@Roles(PLATFORM_ADMIN)`).
- **The one exception → SEC-1** (`communication/messages` cluster).

### C2 — RBAC coverage / dead routes (A01)
`RolesGuard` is genuinely fail-closed: no `@Roles` and not `@Public`/`@SkipRoles` → `ForbiddenException` (`roles.guard.ts:62-83`). Spot-checked guard-count vs verb-count on the controllers a naive scanner flagged — all matched (`academic-courses` 5/5, `ai` 6/6, `admin` 2/2, `activities` 5/5). The only controller with HTTP verbs and zero guards is `app.controller.ts` (`GET /`, `POST /contact`) — it has **no** `@UseGuards` and is intentionally public (root welcome + rate-limited public contact form with a validated `ContactDto`). No over-broad role lists found on destructive finance routes (`sync-record.controller.ts:48` was explicitly tightened from `@SkipRoles` to `@Roles(...SYNC_WRITE_ROLES)` — comment at line 45-47). **CLEAN.**

### C3 — tenant_id sourced from request (A01)
`grep` for `(body|dto|data|params|query).(tenant_id|tenantId)` and `@Query('tenant')` / `@Param('tenant')` / `@Body() ...Tenant`. Service-layer `data.tenant_id` reads are internal DTOs already stamped by the controller from the JWT; the grades write path explicitly **overwrites** any body `tenant_id` with the caller's resolved tenant and verifies student ownership (`grades-tenant-guard.ts:36-54` — the canonical pattern). `@Param('tenantId')` routes are all PLATFORM_ADMIN or self-checked (see C1). The `RolesGuard` reads any client-supplied `tenant_id` for **spoof-detection only** and never derives the effective tenant from it (`roles.guard.ts:104-119`). **CLEAN.**

### C4 — Raw SQL (A03)
`grep -rE 'queryRaw|executeRaw|queryRawUnsafe|executeRawUnsafe' backend/src` → **zero** `*Unsafe` calls. Every hit is a tagged-template (`$queryRaw\`...${param}\``) or `Prisma.sql\`...\`` with interpolated params (verified `cache/postgres-throttler.storage.ts:59`, `cache/rate-limit.service.ts:38`, `finance/finance-analytics.service.ts`, `offline/offline-packs.service.ts`, `sync/sync-helper.service.ts`). `LIMIT ${...}` cases use a pre-clamped numeric (`platform-audit-jobs.service.ts:15,23,87` → `Math.min(Math.max(1, Number(limit)||N), 500)`). **CLEAN.**

### C5 — Input validation / DTO coverage (A04)
392 `@Body()` parameters; only 3 are not a DTO class — all documented/delegated (→ SEC-6). Global `ValidationPipe({ whitelist:true, forbidNonWhitelisted:true, transform:true })` strips unknown fields and rejects extras platform-wide (`app-setup.ts:111-127`). **CLEAN aside from SEC-6.**

### C6 — Secrets (A05)
`grep` for `sk_live_`, `AKIA…`, `BEGIN … PRIVATE KEY`, `eyJ…\.…` JWT literals across `backend/src`, `apps/portal/src`, `apps/flutter/lib`, `supabase/functions` (excluding tests/docs/mocks) → **zero** real credential literals (only the word `service_role` inside two edge-function comments). `.gitignore` covers `.env.local`, `.env.*.local`, `backend/.env*`, `.env.*.production` (`.gitignore:29-41`). Tracked env files reviewed → root `.env` + `apps/portal/.env.production` carry only the public anon key (safe); `backend/.env.development` carries dev-shaped values → SEC-4. **CLEAN except SEC-4.**

### C7 — Headers / CORS (A05)
Helmet enabled with HSTS (1yr, includeSubDomains, preload), `frameguard: deny`, `noSniff`, `hidePoweredBy`, COOP same-origin (`app-setup.ts:42-56`); `Cache-Control: no-store` on all API responses. CORS is an **explicit allowlist** — production echoes only `FRONTEND_URL` + `MARKETING_URL` (`app-setup.ts:80-108`); serverless mirrors this with a scoped `*.vercel.app` regex (`serverless.ts:29-46`). No `origin: *`. Minor localhost-in-prod nuance → SEC-3. **CLEAN aside from SEC-3.**

### C8 — Edge Functions SSRF
Enumerated every `fetch(` in `supabase/functions/**`. All outbound URLs are hardcoded provider hosts (Resend, SendGrid, Africa's Talking, Flutterwave) or a binary `production?:sandbox` constant gated by a server env var (`MPESA_ENVIRONMENT`/airtel/mtn `environment`), or `Deno.env.get('INFOBIP_BASE_URL')`. **No request-derived fetch URL.** **CLEAN.**

### C9 — Auth flow (GUARDED ZONE — read-only observations)
`supabase.strategy.ts`: `ignoreExpiration:false` (expiry enforced), HS256 with `SUPABASE_JWT_SECRET` (boot-time throw if missing), `audience:'authenticated'`, anon role rejected (`validate` line 68), locked-account check + 30-min auto-unlock, and **fail-closed** on profile-lookup failure (won't authenticate with `tenant_id=null`). `supabase.guard.ts`: `@Public` routes still validate a present Authorization header (no silent accept of a bad token as anonymous). `auth-dev.controller.ts` self-assign-role is hard-disabled outside `development`/`test` and blocks `platform_admin`/`super_admin`/`vendor` escalation. Only observation: conditional issuer enforcement → SEC-5 (hardening, owner-approved). **No control weakened; no rewrite proposed.**

---

## Notes for verification-gatekeeper
- SEC-1 is the only finding with real cross-tenant data-exposure impact; recommend a Phase-7 IDOR probe (`L4`) seeding two users in the same tenant and reading user-A's `communication/messages` `:id` / `:id/thread` as user-B.
- SEC-5 sits in the guarded `backend/src/auth/**` zone — no edit proposed beyond the owner-decision note, per charter.
- Nothing here is marked resolved.
