# Backend / Database Audit Findings — Phase 3 (backend-db-auditor)

> Audit date: 2026-06-10 · Branch: `main` @ 71bd7b4c · Scope: `backend/src/**`, `backend/prisma/schema.prisma` (read-only), `backend/openapi.json`
> Method: evidence-first — every claim carries the command that produced it and its decisive output. No source files were modified; no SQL was run against any database.

---

## Findings

### BDB-1 — Negative payment amounts accepted on `POST /api/v1/financial/payments` (ledger corruption)

- **id:** BDB-1
- **severity:** HIGH
- **file:line:** `backend/src/financial/financial.controller.ts:31` (DTO), `backend/src/financial/financial-payments.service.ts:19–89` (write path)
- **evidence_command:** `grep -nB2 -A4 "class RecordPaymentDto" backend/src/financial/financial.controller.ts` and Read of `financial-payments.service.ts`
- **evidence_output:**
  ```ts
  // financial.controller.ts:29-35 — no @Min, no @Max, no maxDecimalPlaces
  export class RecordPaymentDto {
    @IsNotEmpty() @IsUUID() invoice_id!: string;
    @IsNotEmpty() @IsNumber() amount!: number;
    ...
  }
  // financial-payments.service.ts:19  — sign never checked
  const amount = Math.round(Number(data.amount) * 100) / 100;
  // :52 — overpay guard only fires when amount > outstanding; negative passes
  if (total > 0 && amount > outstanding && outstanding >= 0) { throw ... }
  // :59-73 — payment row created with status 'completed'
  // :86 — invoice balance DECREMENTED by the negative value
  amount_paid: { increment: amount },
  ```
- **root_cause:** The legacy `financial` module defines its DTOs inline and skipped the bounds that the sibling `finance` module applies (`finance/dto/create-payment.dto.ts:41-42` has `@Min(1)`/`@Max(10000000)`). Neither the DTO nor the service checks `amount > 0`, and the only service-side guard (`amount > outstanding`) is unidirectional. An authenticated `admin`/`bursar` (or compromised token) can POST `{"amount": -50000}` and (a) create a `completed` payment row with a negative amount and (b) atomically decrement `invoices.amount_paid`, silently un-paying invoices and corrupting collection stats.
- **proposed_fix:** Add `@Min(0.01)` + `@Max(10_000_000)` + `@IsNumber({ maxDecimalPlaces: 2 })` to `RecordPaymentDto.amount`; add a defense-in-depth `if (!(amount > 0)) throw new BadRequestException(...)` at the top of `FinancialPaymentsService.recordPayment` (mirror of finance module). Add a regression spec asserting 400 for `amount <= 0`.

---

### BDB-2 — Money DTOs across the legacy `financial` module (and finance invoice items) lack numeric bounds

- **id:** BDB-2
- **severity:** MEDIUM
- **file:line:**
  - `backend/src/financial/financial.controller.ts:40` — `InitiateMpesaPaymentDto.amount` (no `@Min`; `Number.isInteger(-50)` passes the whole-number guard at `financial-mpesa.service.ts:89`; simulation path persists a negative pending payment at `:100-114`)
  - `backend/src/financial/financial-invoices.controller.ts:29` — `CreateInvoiceDto.amount` (negative invoices)
  - `backend/src/financial/financial-invoices.controller.ts:37` — `UpdateInvoiceDto.paid_amount` (direct unbounded write to `amount_paid`)
  - `backend/src/financial/financial-fee-structures.controller.ts:35,44` — fee structure `amount`
  - `backend/src/finance/dto/create-invoice.dto.ts:24-25,93-94,101-102` — `InvoiceItemDto.amount`, `discount_amount`, `total_amount` (persisted unchecked at `backend/src/finance/invoices.service.ts:54-61`)
  - `backend/src/finance/dto/create-fee-structure.dto.ts:26-27` — `amount`
- **evidence_command:** `grep -rnB3 -A1 "amount" backend/src/finance/dto/*.ts | grep -E "Min|Max|IsNumber"` (contrast set) + Read of each listed file
- **evidence_output:** `create-payment.dto.ts:41 @Min(1)` / `create-refund.dto.ts:30 @Min(0.01)` / `reconcile-payment.dto.ts:15 @Min(0)` / `gateway-payment.dto.ts:25,37,50 @Min(1)` — vs. zero `@Min/@Max/maxDecimalPlaces` on every site listed above.
- **root_cause:** Bounds were added to the newer `finance` module DTOs (Batch hardening) but never back-filled to the older `financial` module's inline DTOs or to invoice line items. Note `backend/src/financial/financial-fees.service.ts:69-83` does validate `quantity`/`unit_price >= 0` server-side for *that* path — proving the gap is per-module inconsistency, not a deliberate boundary policy.
- **proposed_fix:** Apply `@IsNumber({ maxDecimalPlaces: 2 })` + `@Min(0)` (or `@Min(0.01)` where zero is meaningless) + sane `@Max` to every listed field; consolidate the inline `financial` module DTOs into `dto/` files so the convention is auditable.

---

### BDB-3 — Hard delete of grades despite `deleted_at` existing on the model

- **id:** BDB-3
- **severity:** MEDIUM
- **file:line:** `backend/src/grades/grades-crud.service.ts:187`
- **evidence_command:** `grep -rnE "\.grades\.(delete|deleteMany)\(" backend/src --include='*.ts' | grep -v spec` + `grep -n deleted_at backend/prisma/schema.prisma` (grades model line 2296)
- **evidence_output:**
  ```ts
  // grades-crud.service.ts:187 — unverified grades are HARD deleted
  return this.prisma.grades.deleteMany({ where: { id, tenant_id: tenantId } });
  // schema.prisma:2296 (model grades, line 2268): deleted_at DateTime? @db.Timestamptz(6)
  ```
- **root_cause:** The model carries a soft-delete column but the remove path bypasses it. The verified-grade lock (`GRADE_LOCKED` guard at :181-186) protects published grades, yet unverified academic records still vanish without trace — no audit trail of what was deleted, by whom, or recovery path.
- **proposed_fix:** Replace `deleteMany` with `updateMany({ ..., data: { deleted_at: new Date() } })`, exclude `deleted_at != null` from all grade read paths (mirror `students-core.service.ts:128`), and write an audit log entry on removal.

---

### BDB-4 — Hard delete of student_enrollments despite `deleted_at` existing

- **id:** BDB-4
- **severity:** MEDIUM
- **file:line:** `backend/src/enrollments/enrollments-mutations.service.ts:59`
- **evidence_command:** `grep -rnE "\.student_enrollments\.(delete|deleteMany)\(" backend/src --include='*.ts' | grep -v spec`
- **evidence_output:**
  ```ts
  // enrollments-mutations.service.ts:57-62
  async delete(tenantId: string, id: string) {
    await this.querySvc.verifyEnrollmentOwnership(id, tenantId);
    return this.prisma.student_enrollments.deleteMany({ where: { id, tenant_id: tenantId } });
  }
  // schema.prisma:4357 (model student_enrollments, line 4334): deleted_at DateTime?
  ```
- **root_cause:** A soft path already exists (`withdraw()` at :64-74 sets `status: 'withdrawn'` with reason + timestamp), but the generic `delete()` endpoint erases the enrollment row — historical class membership, promotion lineage, and fee-assignment provenance are lost.
- **proposed_fix:** Convert `delete()` to set `deleted_at` (and filter it from queries), or remove the endpoint entirely in favor of `withdraw()` if no client depends on it.

---

### BDB-5 — Hard delete of clinic visits (medical records) with no soft-delete column

- **id:** BDB-5
- **severity:** LOW
- **file:line:** `backend/src/clinic-visits/clinic-visits.service.ts:141`; schema model `clinic_visits` (schema.prisma:~3090s block — no `deleted_at`)
- **evidence_command:** Read of `clinic-visits.service.ts:140-143` + schema model index extraction
- **evidence_output:** `await this.prisma.clinic_visits.delete({ where: { id } });` — and the `clinic_visits` model has no `deleted_at` column.
- **root_cause:** Outside the strict financial/academic checklist, but point-of-care medical records are deleted irrecoverably; most health-record regimes expect retention. Also note the `delete` is by bare `id` after a separate `ensureExists` tenant check (TOCTOU-narrow but tenant-safe in practice).
- **proposed_fix:** Migration to add `deleted_at` to `clinic_visits`; switch to soft delete; include `tenant_id` in the delete `where` for belt-and-braces.

---

### BDB-6 — N+1: per-conversation unread-count query in conversation list (hot mobile path)

- **id:** BDB-6
- **severity:** MEDIUM
- **file:line:** `backend/src/messages/messages-read.service.ts:57-72`
- **evidence_command:** custom loop-scan (python AST-lite over `backend/src`, see Verification appendix) → `messages-read.service.ts:64:count [loop at line 58]`
- **evidence_output:**
  ```ts
  return Promise.all(conversations.map(async (conv) => {
    ...
    const unreadCount = await this.prisma.conversation_messages.count({
      where: { conversation_id: conv.id, tenant_id: tenantId, is_deleted: false,
               sender_id: { not: userId }, ...(lastReadAt ? { created_at: { gt: lastReadAt } } : {}) },
    });
  ```
- **root_cause:** `listConversations` is bounded to 100 participations (`:29 take: 100`), so one list call can issue up to 100 additional `count` queries. This is the messaging home screen — the highest-frequency native-app endpoint — and `conversation_messages` has only single-column indexes (`conversation_id`, `tenant_id`; schema model `conversation_messages`), so each count is also a filter-heavy scan.
- **proposed_fix:** Replace the per-conversation counts with one `groupBy`: `conversation_messages.groupBy({ by: ['conversation_id'], where: { conversation_id: { in: ids }, tenant_id, is_deleted: false, sender_id: { not: userId } }, _count: ... })` joined in memory against each participant's `last_read_at` (or a raw query with a `JOIN` on `conversation_participants.last_read_at`). Add `@@index([conversation_id, created_at])` (see BDB-11).

---

### BDB-7 — N+1: two queries per school in `getSchoolsWithPrincipals` (up to ~200 queries/request)

- **id:** BDB-7
- **severity:** MEDIUM
- **file:line:** `backend/src/owner/owner-dashboard.service.ts:128-149`
- **evidence_command:** loop-scan → `owner-dashboard.service.ts:130:findFirst, :143:findUnique [loop at line 129]`
- **evidence_output:** `schools.findMany({ take: 100 })` then per-school `user_roles.findFirst({ role: 'principal', organization_id })` followed by `profiles.findUnique({ id: principalRole.user_id })` inside `Promise.all(schools.map(async ...))`.
- **root_cause:** Principal lookup was written row-at-a-time; with the 100-school cap this is up to 201 queries for one owner-dashboard widget.
- **proposed_fix:** Batch: one `user_roles.findMany({ where: { tenant_id, role: 'principal', organization_id: { in: orgIds } } })`, then one `profiles.findMany({ where: { id: { in: userIds } } })`, then stitch in memory. 3 queries total.

---

### BDB-8 — Per-item `create` loop in template seeding (should be `createMany`)

- **id:** BDB-8
- **severity:** LOW
- **file:line:** `backend/src/communication/communication-templates.service.ts:28-42`
- **evidence_command:** loop-scan → `communication-templates.service.ts:41:create [loop at line 28]`
- **evidence_output:** `for (const t of toCreate) { ... await this.prisma.communication_templates.create({ data }); }`
- **root_cause:** Sequential inserts bounded only by request payload size; one round-trip per template.
- **proposed_fix:** `createMany({ data: toCreate.map(...), skipDuplicates: true })` — also removes the read-then-write dedup race on `template_name`.

---

### BDB-9 — Money arithmetic uses rounded JS floats rather than Decimal (consistent but non-ideal pattern)

- **id:** BDB-9
- **severity:** LOW
- **file:line:** Representative write-path sites: `backend/src/finance/payments-write.service.ts:43-48,137-143`, `backend/src/financial/financial-payments.service.ts:19,46-49,76-79`, `backend/src/finance/reconciliation-credit.service.ts:60,93,115-117`, `backend/src/finance/refunds-workflow.service.ts:142-155`, `backend/src/financial/financial-mpesa-status.service.ts:150-156`, `backend/src/finance/reconciliation-matching.service.ts:155-160`
- **evidence_command:** `grep -rnE "Number\((dto\.|.*?)(amount|price|fee|balance|total|salary|cost|paid|discount)" backend/src --include='*.ts' | grep -v spec` (≈115 hits) and `grep -n parseFloat backend/src -r` (1 hit, non-money: `backup.service.ts:93` byte formatting)
- **evidence_output:** Every money mutation converts `Decimal → Number` then applies `Math.round(x * 100) / 100` before each comparison/persist (e.g. `payments-write.service.ts:139: Math.round(((Number(invoice.amount_paid) || 0) + paymentAmount) * 100) / 100`). DB columns are all `Decimal` (zero `Float` in schema — see clean checks), and Prisma serializes the rounded float to its shortest decimal string, so stored values are exact to the cent.
- **root_cause:** The codebase standardized on a cent-rounding float pattern instead of `Prisma.Decimal`/integer-cents arithmetic. Error is bounded (each operation re-rounds to 2dp before persisting; epsilon matching at `reconciliation-engine.service.ts:61` uses `< 0.01`), so this is not exploitable — but it is below industry standard for a finance ledger and every new code path must remember to re-apply the rounding idiom manually.
- **proposed_fix:** Introduce a `money.ts` utility built on `Prisma.Decimal` (`.add/.sub/.gt`) or integer cents; migrate write paths first (payments, refunds, credit notes, reconciliation); ban `Number(` on `amount`-like identifiers in write services via a semgrep rule in `.claude/semgrep/`.

---

### BDB-10 — `openapi.json` stale: security-ops routes (native security-guard surface) missing from the contract

- **id:** BDB-10
- **severity:** MEDIUM
- **file:line:** `backend/openapi.json` (last regen commit 660751c2, 2026-06-08) vs `backend/src/security-ops/security-ops.controller.ts` (added eaecbb35, 2026-06-10)
- **evidence_command:** route-inventory diff (python, Verification appendix) + `git log -1 --date=short -- backend/openapi.json backend/src/security-ops/`
- **evidence_output:**
  ```
  spec operations: 1134; spec paths: 895; decorators found: 1155
  operations missing from spec: 8 across 4 controllers
    security-ops.controller.ts (5): GET/POST /api/v1/security-ops/rounds, GET .../rounds/today, GET/POST .../incidents
    payment-cleanup-cron.controller.ts (1), job-queue.controller.ts (1), subscription-cron.controller.ts (1) — all @ApiExcludeController (deliberate)
  openapi.json: 660751c2 2026-06-08 · security-ops controller added: eaecbb35 2026-06-10
  ```
- **root_cause:** This fully resolves the "1,154 decorators vs 895 paths" lead: 895 is unique *paths*; the spec actually contains **1,134 operations** vs 1,155 decorators. 13 of the residual 21 are HEAD/duplicate-path artifacts of the counter; the only true gaps are 5 security-ops operations (spec not regenerated after PR #158) and 3 internal cron routes excluded on purpose. Because `packages/dart-sdk` is generated from this spec (CLAUDE.md rule 10) and security rounds are a **native-app** surface shipped in #158, the Flutter client contract is missing its own endpoints.
- **proposed_fix:** Run `cd backend && npm run swagger` (verification battery B8) and commit the regenerated `openapi.json`; regenerate the Dart SDK; add a CI step failing when `git diff --exit-code backend/openapi.json` is dirty after regen.

---

### BDB-11 — Missing composite indexes under the heaviest dashboard aggregations

- **id:** BDB-11
- **severity:** LOW
- **file:line:** `backend/prisma/schema.prisma` — models `attendance_entries`, `invoices`, `conversation_messages`
- **evidence_command:** schema `@@index` extraction per model (Verification appendix) vs WHERE columns in `stats-dashboard.service.ts:51-61`, `stats-trends.service.ts:56-58`, `messages-read.service.ts:64-72`
- **evidence_output:**
  | Query | WHERE/GROUP columns | Best existing index | Gap |
  |---|---|---|---|
  | dashboard attendanceRate (`stats-dashboard.service.ts:51,55`) | `tenant_id + created_at >= 30d (+status)` | `[tenant_id, student_id, status]` (prefix only) or global `[created_at]` | `@@index([tenant_id, created_at])` |
  | finance trends (`stats-trends.service.ts:56`) | `tenant_id + created_at >= start` | `[tenant_id]` or global `[created_at]` | `@@index([tenant_id, created_at])` |
  | unread counts (`messages-read.service.ts:64`) | `conversation_id + is_deleted + sender_id + created_at >` | `[conversation_id]` only | `@@index([conversation_id, created_at])` |
  Verified present (no action): `attendance_records [tenant_id, date desc]`, `invoices [tenant_id, status, due_date]`, `payments [tenant_id, status]` + `[student_id, payment_date desc]`, `students [tenant_id, current_status]`, `staff [tenant_id, employment_status]`.
- **root_cause:** Index set was built around list/detail access; the per-tenant time-window aggregates added for dashboards filter on `(tenant_id, created_at)` which no composite covers on `attendance_entries`/`invoices`.
- **proposed_fix (migration diff — do not apply without review):**
  ```sql
  -- supabase/migrations/2026MMDDHHMMSS_dashboard_composite_indexes.sql
  CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_attendance_entries_tenant_created ON attendance_entries (tenant_id, created_at DESC);
  CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_invoices_tenant_created ON invoices (tenant_id, created_at DESC);
  CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_conversation_messages_conv_created ON conversation_messages (conversation_id, created_at);
  ```
  plus matching `@@index` lines in `schema.prisma`.

---

### BDB-12 — `{ success: false, error }` returned with HTTP 200 bypasses envelope error semantics

- **id:** BDB-12
- **severity:** LOW
- **file:line:** 20+ files; representative: `backend/src/admin/admin.controller.ts:92-96,110-113`, `backend/src/auth/auth-dev.controller.ts:38-41,94`, `backend/src/auth/auth.controller.ts`, `backend/src/entitlements/entitlements.controller.ts`
- **evidence_command:** `grep -rn "success: false" backend/src --include='*.ts' | grep -v spec | grep -v "interceptor\|filter" | wc -l` → `63`
- **evidence_output:** `ResponseInterceptor` (response.interceptor.ts:42-44) passes through any object already containing a `success` key, so these handlers return HTTP 200 with `success:false` — clients cannot rely on status codes, and `meta` is absent. Example: env-gate refusals in `admin.controller.ts:91-97` and `auth-dev.controller.ts:37-42` should be 403, and `catch` blocks returning `{ success:false, error: String(error) }` (admin.controller.ts:111-113) should rethrow and leak less.
- **root_cause:** Pre-envelope error idiom survived in older controllers; the interceptor's pass-through guard makes it invisible to tests asserting on bodies.
- **proposed_fix:** Throw `ForbiddenException`/`BadRequestException`/`InternalServerErrorException` instead of returning `success:false`; the global `HttpExceptionFilter` already shapes error envelopes. Add a lint/semgrep rule against `return { success: false` in controllers/services.

---

### BDB-13 — Query-style POST endpoints return 201 Created

- **id:** BDB-13
- **severity:** LOW
- **file:line:** 16 endpoints, e.g. `backend/src/auth/auth.controller.ts:40` (`POST permissions/check`), `backend/src/timetable/timetable-entries.controller.ts:78,87` (`check-conflict`, `check-slot-conflicts`), `backend/src/consents/consents.controller.ts:82` (`batch-check`), `backend/src/finance/billing-rate-limit.controller.ts:36`, `backend/src/finance/finance-student-finance.controller.ts:80` (`verify-receipt`), `backend/src/calendar/calendar-tools.controller.ts:114`, `backend/src/auth/auth-username.controller.ts:47,83`, `backend/src/onboarding/onboarding.controller.ts:77`
- **evidence_command:** `grep -rnE "@Post\('[^']*(search|check|validate|lookup|verify|...)" backend/src --include='*.controller.ts'` then `grep -nB2 -A3` on three samples confirming no `@HttpCode`
- **evidence_output:** None of the sampled sites (`permissions/check`, `check-conflict`, `batch-check`) carries `@HttpCode`; Nest defaults POST→201, and the interceptor then stamps `message: 'Created successfully'` (response.interceptor.ts:71-72) on pure reads. Only 9 `@HttpCode` usages exist in the whole codebase.
- **root_cause:** Read-operations-as-POST (legitimate, payload-carrying) never got `@HttpCode(HttpStatus.OK)`.
- **proposed_fix:** Add `@HttpCode(HttpStatus.OK)` to the 16 check/verify/lookup POSTs. Grade-verification POSTs (`verify-hod` etc.) genuinely mutate and may keep 201/200 per team convention.

---

### BDB-14 — Heavy export endpoints rely on the global 120/min throttle tier

- **id:** BDB-14
- **severity:** LOW
- **file:line:** `backend/src/export/export.controller.ts:36,93`, `backend/src/export/export-grades.controller.ts:39`, `backend/src/export/export-students.controller.ts:41`
- **evidence_command:** `grep -nE "@(Throttle|SkipThrottle|Get|UseGuards)" backend/src/export/*.controller.ts`
- **evidence_output:** All export routes are `SupabaseGuard + RolesGuard` protected but carry no `@Throttle`; the global `long` tier permits 120 req/min (app.module.ts:135-139), i.e. 120 full students/grades CSV/PDF generations per minute per caller.
- **root_cause:** Tight per-route limits were applied to auth/finance writes but not to the CPU/IO-heavy export family.
- **proposed_fix:** `@Throttle({ long: { ttl: 60000, limit: 10 } })` (or stricter) on all `/export/*` and `report-cards` generation routes.

---

### BDB-15 — ResponseInterceptor registered twice globally

- **id:** BDB-15
- **severity:** INFO
- **file:line:** `backend/src/app.module.ts:245` and `backend/src/common/common.module.ts:22-24` (CommonModule is `@Global`)
- **evidence_command:** `grep -rn "APP_INTERCEPTOR" backend/src --include='*.ts' -C2 | grep -i response`
- **evidence_output:** Both modules provide `{ provide: APP_INTERCEPTOR, useClass: ResponseInterceptor }`; both instances run on every request. Harmless only because of the `'success' in data` re-wrap guard (response.interceptor.ts:42-44).
- **root_cause:** Migration left the older registration in place.
- **proposed_fix:** Delete one registration (keep `common.module.ts`); one fewer interceptor hop per request and removes the latent double-wrap risk if the guard ever changes.

---

### BDB-16 — Dead, tenant-unscoped query in `calculateRealTimeUsage`

- **id:** BDB-16
- **severity:** LOW
- **file:line:** `backend/src/analytics/stats-dashboard.service.ts:168-175`
- **evidence_command:** Read of `stats-dashboard.service.ts:166-187`
- **evidence_output:**
  ```ts
  const [seats] = await Promise.all([
    this.prisma.students.count({ where: { tenant_id: tenantId, current_status: 'active' } }),
    this.prisma.user_roles.count({ where: { role: { in: ['teacher', 'admin'] } } }),  // result DISCARDED; not tenant-scoped
  ]);
  ```
- **root_cause:** Destructuring takes only the first element; the second count is executed (cross-tenant, unscoped) and thrown away — wasted query and a tenant-scoping anti-pattern waiting to be "fixed" into use.
- **proposed_fix:** Delete the `user_roles.count` call, or if seat math needs it, scope it `{ tenant_id: tenantId, role: { in: [...] } }` and actually consume the value.

---

### BDB-17 — Unbounded-query allowlist: three in-memory aggregations and two platform-wide fetches with weak bounds

- **id:** BDB-17
- **severity:** LOW
- **file:line:** `backend/src/clinic-visits/clinic-visits.service.ts:153-158`, `backend/src/counseling/counseling-sessions.service.ts:156`, `backend/src/immunizations/immunizations.service.ts:106`, `backend/src/platform/platform-revenue-series.service.ts:58-62`, `backend/src/platform/platform-revenue-billing.service.ts:103-114`
- **evidence_command:** `grep -rn "prisma-scan-allow-unbounded" backend/src --include='*.ts' | grep -v spec` (25 sites) + Read of each flagged site
- **evidence_output:** Audit of all 25 allowlisted sites: 13 are in-clause-bounded (verified: `principal-hod.service.ts:30,44,49`, `staff-hod.service.ts:68,101,130`, `platform-revenue-billing.service.ts:60`, `enrollments-promotions.service.ts:44,79,114,151`, `grades-tenant-guard.ts:40` carries `take: studentIds.length`), 3 are fixed reference tables (country presets ×2, distinct-action dropdowns), 4 are small-cardinality platform aggregates (MRR/active subs, billing health). The 5 listed sites fetch **every matching row into Node memory** to aggregate: the three tenant-scoped clinics/counseling/immunizations stats claim they "must visit every row" but a Prisma `groupBy`/`count` does the same work DB-side; the two platform revenue/outstanding fetches are bounded only by a date window / status filter and grow linearly with platform volume.
- **root_cause:** Allow-markers were added to make gate [5] pass with honest comments, but "must aggregate all rows" conflates *logical* coverage with *physical* row transfer.
- **proposed_fix:** Convert the three stats endpoints to `groupBy`/`count` (e.g. `clinic_visits.groupBy({ by: ['complaint'], _count: ... })` + a filtered `count` for referrals); convert `getMonthlyRevenue`/`getOutstanding` to `$queryRaw` with `date_trunc`/`SUM ... GROUP BY tenant_id`. Keep the markers only where the result set is provably small.

---

### BDB-18 — Legacy payment path ignores `deleted_at` on the target invoice

- **id:** BDB-18
- **severity:** LOW
- **file:line:** `backend/src/financial/financial-payments.service.ts:39-44`
- **evidence_command:** Read + contrast with `backend/src/finance/payments-write.service.ts:33-38`
- **evidence_output:** finance module: `where: { id, tenant_id, deleted_at: null }` → 404 "Invoice not found or has been deleted". financial module: `where: { id: invoiceId, tenant_id: tenantId }` (no `deleted_at` filter) — a payment can be recorded against, and increment the balance of, a soft-deleted invoice.
- **root_cause:** Soft-delete filter convention applied in the new module, missed in the legacy one.
- **proposed_fix:** Add `deleted_at: null` to the invoice lookup (and to `getReceipt`/`findAllPayments` includes if soft-deleted invoices should be hidden there too).

---

## Clean checks (verified, with commands)

| # | Check | Command | Decisive output |
|---|-------|---------|-----------------|
| C1 | **Zero Float money columns in schema** | `grep -nE '\bFloat\b' backend/prisma/schema.prisma` | no matches (0 Float columns anywhere). All 60+ money-named columns are `Decimal @db.Decimal(10–15, 2)`; `monthly_price_cents Int` (schema:3460) is the integer-cents pattern; remaining Ints (`total_credits`, `total_days`, `total_copies`, …) are counts, not money |
| C2 | **No parseFloat on money** | `grep -rn "parseFloat(" backend/src --include='*.ts' \| grep -v spec` | 1 hit: `backup/backup.service.ts:93` (byte-size formatting, not money) |
| C3 | **audit_logs immutability** | `grep -rnoE "\.audit_logs\.\w+\(" backend/src --include='*.ts' \| grep -v spec` | only `.count(` and `.findMany(` (10 sites); zero `update/updateMany/delete/deleteMany/upsert`; inserts occur via `INSERT INTO audit_logs` raw SQL / AuditService — append-only confirmed |
| C4 | **No hard deletes on payments/invoices/credit_notes/refunds/fee_structures in prod paths** | `grep -rnE "\.(payments\|invoices\|credit_notes\|...)\.(delete\|deleteMany)\(" backend/src \| grep -v spec` | only `admin.controller.ts:103,107` — a `NODE_ENV`-gated dev/test cleanup endpoint (refusal path covered by BDB-12 pattern). `fee_structures` deletes are soft (`is_active:false` — `fee-structures.service.ts:117-120`, `financial-fees.service.ts:49-54`); `refunds` soft (`deleted_at` — `refunds.service.ts:131`); `students` soft (`students-core.service.ts:128`) |
| C5 | **Gate [5] unbounded-findMany scan** | gate [5] python extracted verbatim from `scripts/ci-local-gates.sh:29-49`, run from repo root | `PASS` (0 violations) |
| C6 | **Transactions on all multi-write money paths** | `grep -rn '\$transaction' backend/src \| grep -v spec` + method-level scan for finance methods with ≥2 writes lacking `$transaction`/`tx.` | All wrapped: `payments-write.service.ts:31,115`, `financial-payments.service.ts:23`, `financial-mpesa-status.service.ts:135`, `refunds.service.ts:39`, `refunds-workflow.service.ts:104`, `reconciliation-{engine,credit,matching}.service.ts:31/61/175`, `payments-plans.service.ts:57`, `payment-cleanup-resolver.service.ts:56`, `enrollments-*`, `grades-upsert`. Invoice+items uses one atomic nested create (`invoices.service.ts:42-68`). The 3 scanner hits outside `$transaction` are false positives: branch-exclusive creates (`financial-mpesa.service.ts:75`), if/else update-or-create (`finance-gateway-settings.service.ts:88`), idempotent cron status sweeps (`subscription-lifecycle.service.ts:25`) |
| C7 | **Invoice balance race protection** | Read `financial-payments.service.ts:80-89` | `amount_paid: { increment: amount }` (atomic DB-side increment inside the tx, tenant-scoped `updateMany`) — concurrent payments cannot lose updates |
| C8 | **Payment idempotency/dedup** | Read `payments-write.service.ts:57-69`, `financial-payments.service.ts:26-36` | duplicate `receipt_number` and `payment_reference` rejected inside the tx; schema enforces `@@unique([tenant_id, receipt_number])` + `@@unique([tenant_id, payment_reference])` (payments model); global `IdempotencyInterceptor` registered (app.module.ts:247) |
| C9 | **Rate limiting** | `grep -rn "SkipThrottle\|@Throttle(" backend/src \| grep -v spec` + app.module.ts:121-143 | Global 3-tier `ThrottlerGuard` (short 5/1s, medium 30/10s, long 120/60s), **Postgres-backed storage** so limits hold across serverless instances. Tight per-route limits on every public auth-adjacent route: `lookup-email` 3/min, `resolve-username` 3/min, `otp/send` 3/min, `otp/verify` 5/min, invitation accept 10/min, impersonation 3/min, payment writes 3–5/min. `@SkipThrottle` only on `/health` (standard) and admin health diagnostics (ADMIN-role-guarded). No `@SkipThrottle` on any sensitive/public path |
| C10 | **Envelope coverage** | `grep -rn "APP_INTERCEPTOR" backend/src` + Read interceptor | `ResponseInterceptor` global; `{success,data,meta}` with timestamp + list totals; legitimate bypasses are `@Res()` streaming exports only (5 controllers: report-cards, calendar ics, export-grades/students, finance-reports) |
| C11 | **404-vs-403 cross-tenant pattern** | Read `payments-write.service.ts:33-41`, `clinic-visits.service.ts:169-175`, `grades-tenant-guard.ts` | cross-tenant ids resolve to 404 (`findFirst` scoped by `tenant_id` then NotFound) — no existence oracle; grade writes force server-resolved tenant and 403 only for explicit foreign-student injection (`AUTH_TENANT_MISMATCH`) |
| C12 | **Mass assignment** | `grep -n "whitelist\|forbidNonWhitelisted" backend/src/app-setup.ts` | global `ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true })` (app-setup.ts:112-115) — unknown body fields rejected, raw-Prisma-input controllers shielded by DTO whitelists |
| C13 | **Connection pooling (serverless)** | Read `backend/src/prisma/prisma.service.ts` | pg `Pool` capped `max: 3` per instance on Vercel (10 local), `connectionTimeoutMillis: 5000` fail-fast, `allowExitOnIdle` — Supabase pooler slot exhaustion addressed |
| C14 | **Decorator↔OpenAPI parity (minus BDB-10)** | route-inventory diff script (appendix) | 1,155 decorators → 1,134 spec operations / 895 unique paths; **all** non-spec routes accounted for: 5 = stale security-ops (BDB-10), 3 = `@ApiExcludeController` internal cron (deliberate). The "1,154 vs 895" lead is closed — it compared operations to paths |
| C15 | **Index coverage on remaining heavy aggregates** | schema `@@index` extraction | `attendance_records [tenant_id, date desc]`, `invoices [tenant_id, status, due_date]`, `payments [tenant_id, status]`, `students [tenant_id, current_status]`, `staff [tenant_id, employment_status]`, `user_roles [role, tenant_id]` all present and matching their query shapes |

### Verification appendix — re-runnable evidence scripts
1. **Loop/N+1 scanner** (used for BDB-6/7/8): python walk of `backend/src`, flags `await this.prisma.*.(findUnique|findFirst|count|aggregate|findMany|update|create)` whose enclosing 30 lines contain an unclosed `for(`/`.map(async`/`.forEach(async`/`while(` at lower indent. 7 raw hits → 3 real N+1s, 4 triaged false-positive/acceptable (batch-drain cron `payment-cleanup-core.service.ts:64`, in-clause guard `grades-tenant-guard.ts:40`, dunning cron `subscription-lifecycle.service.ts:102`).
2. **Route-inventory diff** (BDB-10/C14): parse `@Controller('prefix')` + `@Get/Post/Put/Patch/Delete('sub')` per controller → `/api/v1/{prefix}/{sub}` with `:p`→`{p}`, set-diff against `openapi.json` paths×methods.
3. **Gate [5]**: the exact python block from `scripts/ci-local-gates.sh:29-49` → `PASS`.

---

## Summary

The schema is fully Decimal for money (zero Float columns) and every multi-write money path is `$transaction`-wrapped with atomic increments and dedup — but the legacy `financial` module accepts **negative payment amounts end-to-end** (BDB-1, HIGH), and grades/enrollments are hard-deleted despite soft-delete columns existing. The famous 1,154-vs-895 OpenAPI gap is closed: real drift is just 5 stale security-ops routes (regen + CI freshness gate) and 3 deliberate exclusions; remaining items are two genuine N+1 hot paths, three missing composite indexes, and envelope/status-code hygiene.

**Counts by severity:** HIGH 1 (BDB-1) · MEDIUM 6 (BDB-2, BDB-3, BDB-4, BDB-6, BDB-7, BDB-10) · LOW 10 (BDB-5, 8, 9, 11, 12, 13, 14, 16, 17, 18) · INFO 1 (BDB-15) · **Total 18 findings** + 15 clean checks.
