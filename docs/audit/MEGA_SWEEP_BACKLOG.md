# Mega-sweep backlog (R79) — 2026-07-24

62 areas swept by 238 agents (0 errors). 176 candidates verified refute-by-default; **151 survived**.

CRITICAL 0 | HIGH 30 | MEDIUM 80 | LOW 41

Each entry was independently verified against the real code. Work top-down.

## 1. [HIGH/CONFIRMED] admin-misc — OTP resend cooldown is keyed on the destination phone, so any authenticated user can bomb arbitrary numbers at the tenant's expense
`backend/src/misc/misc-auth-otp-challenge.service.ts:65`
- **Mechanism:** The challenge identifier embeds the target phone -- `private identifier(userId, tenantId, phone) { return `phone-otp:${userId}:${tenantId}:${phone}`; }` -- and the documented 60s resend cooldown looks up only that identifier: `const recent = await this.prisma.verification_codes.findFirst({ where: { identifier, verified: false, expires_at: { gt: new Date() } }, orderBy: { created_at: 'desc' } }); if (recent?.created_at && Date.now() - recent.created_at.getTime() < RESEND_COOLDOWN_MS) return { tooSoon: true };`. Changing dto.phone yields a different identifier, so the cooldown never fires. POST /auth/otp/send is `@SkipRoles()` (misc-auth-otp.controller.ts:27), reachable by ANY authenticated pr
- **Failure:** A parent logs into the portal, takes their JWT, and loops POST /auth/otp/send with {"phone":"+2547XXXXXXXX"}, incrementing digits each time. Every request mints a fresh identifier, bypasses the 60s cooldown, and sends a real SMS. Within an hour ~10k SMS are sent to third-party numbers, all charged to the school's Africa's Talking account, and the targeted numbers receive an SMS flood attributable to BrightPath.
- **Fix:** Key the cooldown/rate limit on the ACTOR, not the destination: gate send() with `this.rateLimit.check(`phone-otp-send:${userId}`, N, 60)` (or query verification_codes with `identifier: { startsWith: `phone-otp:${userId}:${tenantId}:` }`) BEFORE minting the code, and add `@Throttle({ short: { limit: 3, ttl: 60000 } })` on the controller route, mirroring misc-guardian-verify.controller.ts:55. Also tighten SendPhoneOtpDto with an E.164 `@Matches(/^\+[1-9]\d{7,14}$/)`.

## 2. [HIGH/CONFIRMED] analytics-search — At-risk student detection silently analyses only an arbitrary 100 students (engagement metrics only 500)
`backend/src/analytics/advanced-engagement.service.ts:24`
- **Mechanism:** `getStudentsAtRisk` (GET /analytics/advanced/students-at-risk, reachable by ADMIN/PRINCIPAL/TEACHER/HOD/COUNSELOR) builds its candidate set with a hard, unordered cap:

```ts
const students = await this.prisma.students.findMany({
  where: { tenant_id: user.tenant_id, deleted_at: null, current_status: 'active' },
  include: { profiles: { select: { full_name: true } } },
  take: 100,
});
const studentIds = students.map((s) => s.id);
```

Every downstream aggregate (`grades.groupBy`, `attendance_entries.groupBy`, `computeAtRiskStudents`) is filtered by `student_id: { in: studentIds }`, so students outside that 100-row page are never scored at all. There is no `orderBy`, so which 100 rows Postgr
- **Failure:** A secondary school with 900 active students. A counselor opens the At-Risk Students dashboard. The endpoint returns risk rows for only ~100 arbitrarily-selected students; a student with 40% attendance and a 25% grade average who happens to fall outside that page is never flagged, and the UI shows no indication the list is truncated — the counselor reasonably reads an absent name as "not at risk". On the next refresh a different arbitrary 100 may be scored, so students appear and disappear from the at-risk list with no data change. Same tenant, same page: the Student Engagement card reports school-wide attendance/submission percentages derived from 500 of 900 students and labels them as the s
- **Fix:** Drop the caps on the candidate population and aggregate DB-side, matching the pattern already used elsewhere in this module (e.g. stats-grade-levels.service.ts `computeAttendanceByGrade`). For `getStudentsAtRisk`, either (a) do the per-student grade/attendance aggregation entirely in one tenant-scoped `$queryRaw` grouped by `student_id` and rank/limit on the computed risk score (so the cap is applied to the *result*, ordered by risk, not to the input), or (b) page the student set with a deterministic keyset and expose the pagination to the caller. For `getStudentEngagement`, remove the `students.findMany({ take: 500 })` entirely — the attendance and grade aggregates are already tenant-scoped

## 3. [HIGH/CONFIRMED] assessments-exams — Seating plan is generated for up to 2000 candidates but every read returns only the first 100 seats
`backend/src/exams/exams-seating.service.ts:15`
- **Mechanism:** `GenerateSeatingDto` explicitly allows `@ArrayMaxSize(2000)` student_ids and up to 500 rooms, and `generateSeating` writes the full plan (`createMany({ data: seatingPlan })`). But both read paths cap the result: `getSeating(entryId, tenantId)` does `return this.prisma.exam_seating.findMany({ where: { exam_timetable_entry_id: entryId, tenant_id: tenantId }, take: 100, ... orderBy: [{ room: 'asc' }, { seat_number: 'asc' }] })`, and `generateSeating` itself returns `this.getSeating(...)`. There is no pagination parameter on `GET /exams/timetable/:id/seating` (`ExamsController.getSeating`) — the caller has no way to reach seats 101+. The sibling `getStatistics` in exams-sessions.service.ts was a
- **Failure:** An exam officer seats a 400-candidate Form-4 sitting via POST /exams/seating/generate. The DB correctly holds 400 exam_seating rows, but the POST response and the subsequent GET /exams/timetable/:id/seating both return exactly 100 rows (rooms sorted alphabetically, so only the first hall). The portal's ExamSeatingGenerator and lib/pdf/pdf-generator/seating.ts print a seating chart covering 100 of 400 students; 300 candidates arrive on exam morning with no printed seat and no way to look one up from the officer's chart. The statistics endpoint meanwhile reports totalCandidates = 400 (it counts DB-side), so the contradiction is invisible until exam day.
- **Fix:** Give getSeating real pagination (page/pageSize DTO with @Max(100), returning `{ rows, total }` via a parallel `exam_seating.count`) and have the portal page through it; or, since a seating plan is inherently bounded by the 2000-student DTO cap, raise the take to that bound (`take: 2000`) with a `prisma-scan-allow-unbounded`-style justification comment. Do the same for getStudentSeating only if a student can hold >100 seatings.

## 4. [HIGH/CONFIRMED] assets-maintenance — Store stock movement silently no-ops (with a success response) when a `reference` value is reused — unbounded idempotency window ignoring quantity
`backend/src/assets/assets-stores-transaction.helper.ts:45`
- **Mechanism:** `createStoreTransactionAtomic` treats the client's free-text `reference` as an idempotency key with NO time window and NO payload equality check:

```ts
if (data.reference) {
  const [existing] = await tx.$queryRaw<Array<Record<string, unknown>>>(
    Prisma.sql`
      SELECT * FROM public.store_transactions
      WHERE tenant_id = ${tenantId}::uuid
        AND item_id = ${data.item_id}::uuid
        AND type = ${data.type}
        AND reference = ${data.reference}
      LIMIT 1
    `,
  );
  if (existing) return existing;   // <-- returns WITHOUT adjusting current_quantity
}
```

The match key is only (tenant, item, type, reference) — `quantity` and `reason` are not compared, and there is n
- **Failure:** Storekeeper receives 40 reams of A4 paper and records stock_in qty=40 with reference `PO-2026-01` → on-hand 40. Next month the same recurring purchase order number (or a habitual value such as `restock` / a delivery-note number covering a second partial delivery) is entered for the same item: stock_in qty=60, reference `PO-2026-01`. The helper finds the first row, returns it, and NEVER increments `current_quantity`. The endpoint answers 201, `adjustStock()` re-fetches the item, and the portal shows `toast.success("Stock added successfully")` while 60 units were never recorded. Inventory is permanently understated, `getStats()` reports the item as low/out of stock, and no error is logged anyw
- **Fix:** Make the idempotency key a real key rather than a user-typed label: (a) require the client to send a dedicated `idempotency_key` (UUID) header/field and match on that alone, or (b) if `reference` must stay the key, bound it — match only rows with `created_at > now() - interval '10 minutes'` AND identical `quantity`, and when a row with the same reference but a different quantity is found, either apply the movement or reject with a 409 (`reference already used for a different movement`) instead of silently returning the old row.

## 5. [HIGH/CONFIRMED] clinic-medical — Offline replay of a clinic-visit POST overwrites the whole row, wiping clinical edits made after the original create
`backend/src/clinic-visits/clinic-visits.helpers.ts:32`
- **Mechanism:** `upsertClinicVisitById` is documented as a dedupe ("dedupes instead of double-inserting"), but when the id already exists it performs a FULL-ROW update with the create payload:

```ts
const existing = await prisma.clinic_visits.findFirst({ where: { id, tenant_id: tenantId }, select: { id: true } });
if (!existing) { data.id = id; return null; }
return prisma.clinic_visits.update({ where: { id }, data: { ...data, updated_at: new Date() } });
```

`data` is built unconditionally in `ClinicVisitsService.create` and coerces every optional clinical field to a value, never leaving it absent:

```ts
status: dto.status ?? 'observation',
diagnosis: dto.diagnosis ?? null,
treatment: dto.treatment ?? n
- **Failure:** Nurse on the Flutter app logs a visit offline/online with client-minted id X (complaint "headache", default status `observation`, diagnosis null). The POST commits server-side but the response is lost on a 3G drop, so the op stays in the device sync queue. Meanwhile the nurse (or another nurse on the portal) PATCHes visit X: diagnosis "suspected concussion", status `referred`, referred_to "City Hospital", return_to_class false. When connectivity returns, the queued op replays; `upsertClinicVisitById` finds X and updates it with the original create payload — diagnosis/treatment/prescription/referred_to are reset to null, status back to `observation`, return_to_class back to true. The referral
- **Fix:** Make the replay branch a true no-op on the existing row (return `existing` full row without writing), or restrict the update to a strict last-writer-wins guard, e.g. only apply the create payload when the row has not been modified since insert (`updated_at` equal to `created_at`), or match the replay op on an idempotency key and return the stored response rather than re-applying the body. Fetch the full row for the response instead of `select: { id: true }` + blind update.

## 6. [HIGH/CONFIRMED] common-cache — rate_limit and idempotency_keys grow unbounded — the documented reaper does not exist anywhere in the codebase
`backend/src/cache/postgres-throttler.storage.ts:74`
- **Mechanism:** Every request that is not @SkipThrottle causes PostgresThrottlerStorage.increment() to run `INSERT INTO public.rate_limit (identifier, window_start, count, expires_at) ... ON CONFLICT (identifier, window_start) DO UPDATE SET count = public.rate_limit.count + 1`, creating a NEW row for each (identifier, time-window) pair. AppThrottlerGuard keys the identifier on the authenticated JWT `sub` (or req.ip for anonymous), so the row cardinality is (users x throttler-buckets x windows-elapsed) and never stops growing. The same applies to `public.idempotency_keys`, which only ever gets create/update/upsert (idempotency.interceptor.ts:153/182/214, finance-idempotency.service.ts:53); the only delete is
- **Failure:** Normal production traffic (or an unauthenticated attacker rotating source IPs / a single authenticated user issuing sustained requests) writes one new rate_limit row per identifier per window forever. The composite PK btree on (identifier, window_start) grows without bound, so the ON CONFLICT upsert that fronts EVERY request gets progressively slower — latency is added to 100% of API traffic. Eventually the Supabase disk/quota is exhausted, at which point writes to rate_limit fail; because 'short' and 'auth' are in sensitiveThrottlers they fail CLOSED (line 98-105 returns isBlocked: true), so every login/OTP request returns 429 and the whole platform is locked out. idempotency_keys accumulat
- **Fix:** Add a reaper. Simplest: a new @UseGuards(CronSecretGuard) endpoint (mirroring payment-cleanup-cron.controller.ts) that runs `this.prisma.rate_limit.deleteMany({ where: { expires_at: { lt: new Date() } } })` and the same for idempotency_keys, wired to a Vercel Cron entry (hourly). Alternative: a pg_cron job in a new migration issuing the two DELETEs the existing indexes were created for. Either way the expires_at column that is already populated by both writers becomes load-bearing instead of decorative.

## 7. [HIGH/CONFIRMED] communication — Announcement audience targeting is never enforced on read — students/parents see staff-only announcements
`backend/src/communication/announcements.service.ts:44`
- **Mechanism:** `findAll` only filters by `target_audience` when the CLIENT supplies the optional query param, and `findOne` applies no audience filter at all:

```ts
const where: Prisma.announcementsWhereInput = {
  tenant_id: user.tenant_id,
  ...(targetAudience ? { target_audience: targetAudience } : {}),
  ...(includeUnpublished ? {} : { is_published: true, publish_at: { lte: new Date() } }),
};
```

The only role-derived gate is `isAnnouncementStaff(roles)` → `includeUnpublished`, which controls draft/scheduled visibility ONLY. The caller's role is never compared to `announcements.target_audience` ('all' | 'students' | 'parents' | 'teachers' | 'staff' | 'class'), and `target_class_id` / `target_grade_i
- **Failure:** A principal posts an announcement with `target_audience: 'staff'` — e.g. "Staff briefing Friday: disciplinary hearing for <student name>, salary payment delayed to the 5th". `CommCreateAnnouncementDto` accepts the audience and `createAnnouncement` stamps `is_published: true`. A STUDENT (or PARENT) on the native app calls `GET /communication/announcements` with no `target_audience` param; the where-clause reduces to `{ tenant_id, is_published: true, publish_at: { lte: now } }`, so the staff-only announcement is returned verbatim in their feed. Same for a class-targeted announcement (`target_class_id` set) — every student in the school receives it — and for announcements whose `expires_at` has
- **Fix:** Derive the audience filter from the caller's roles server-side instead of from the query string: for non-staff callers build an OR over `target_audience: { in: ['all', <role-audience>] }` (student → 'students', parent → 'parents', teacher/HOD → ['teachers','staff']), AND `OR: [{ expires_at: null }, { expires_at: { gt: new Date() } }]`, and when `target_class_id`/`target_grade_id` is set require the caller's enrolment (or child's enrolment) to match. Apply the identical predicate in `findOne` so a direct id fetch cannot bypass it.

## 8. [HIGH/CONFIRMED] edge-comms-cron — Hardcoded Kenya (+254) country-code defaulting misroutes messages for the other 53 countries
`supabase/functions/send-whatsapp/index.ts:368`
- **Mechanism:** Both outbound phone channels rewrite any recipient that does not already look Kenyan into a Kenyan MSISDN. send-whatsapp/index.ts:365-378:
```ts
let cleaned = phone.replace(/\D/g, "");
// Add country code if missing (default to Kenya +254)
if (cleaned.startsWith("0")) {
  cleaned = "254" + cleaned.substring(1);
} else if (
  !cleaned.startsWith("254") &&
  !cleaned.startsWith("1") &&
  cleaned.length < 12
) {
  // Assume Kenya if no country code
  cleaned = "254" + cleaned;
}
```
and send-sms/index.ts:236-244:
```ts
let cleaned = phone.replace(/\D/g, "");
if (cleaned.startsWith("0")) {
  cleaned = "+254" + cleaned.substring(1);
}
```
Note the WhatsApp branch also mangles numbers that ALREADY
- **Failure:** A Nigerian tenant stores a guardian phone as `08031234567` (the normal local format). process-fee-reminders picks it up as `invoice.student.guardian_phone` and invokes send-sms, which formats it to `+2548031234567` and dispatches the billable SMS containing the student's name and outstanding balance to a Kenyan number range — the guardian never receives the reminder, the school is billed, and student/financial PII goes to an unrelated third party (or is silently dropped). Independently: a South African tenant with `+27821234567` sending WhatsApp gets `25427821234567` (14 digits) — every WhatsApp message to that tenant's parents fails or misroutes, while communication_logs still records the s
- **Fix:** Resolve the default country code from the tenant (tenants.settings / country column) rather than a Kenya literal, and treat an input whose original string begins with `+` as already-E.164 (strip non-digits but never prepend a code). Concretely: capture `const hadPlus = phone.trim().startsWith('+')` before `replace(/\D/g,'')`, return early when `hadPlus`, and replace both `254` literals with a per-tenant `defaultCallingCode`, skipping the send (rather than guessing) when no tenant country is configured. Drop the `cleaned.length < 12` heuristic entirely — it has no valid basis across African numbering plans.

## 9. [HIGH/CONFIRMED] edge-money — create-stripe-payment-intent has no pending-payment/double-tap guard — the only initiator of the four that can double-charge a subscription invoice
`supabase/functions/create-stripe-payment-intent/index.ts:211`
- **Mechanism:** The three mobile-money initiators all block a new charge while another subscription_payments row for the same invoice is still 'pending'. initiate-mpesa-payment/index.ts:212-243:

    // --- Double-tap prevention ---
    // Block duplicate STK Push for the same invoice within 2 minutes.
    const twoMinutesAgo = new Date(Date.now() - 2 * 60 * 1000).toISOString()
    const { data: recentPending } = await supabase
      .from("subscription_payments")
      .select("id")
      .eq("invoice_id", invoice_id)
      .eq("status", "pending")
      .gte("created_at", twoMinutesAgo)
      .limit(1)
    if (recentPending && recentPending.length > 0) { ... 429 PAYMENT_COOLDOWN }

(identical blocks exist
- **Failure:** Owner opens invoice INV-X (total_amount 1,200 USD, status 'pending') and taps "Pay with M-Pesa": initiate-mpesa-payment inserts subscription_payments row A (status 'pending', amount 1,200) and fires the STK push. The prompt sits unanswered on the phone. The owner returns to the portal and pays by card instead: create-stripe-payment-intent runs with NO pending-row check, alreadyPaid = 0 (row A is 'pending', not 'completed'), so it creates a live PaymentIntent for the full 1,200 and inserts row B. The card is confirmed → stripe-webhook flips B to 'completed' and subscription_invoices.status='paid'. Minutes later the owner finally approves the STK prompt → mpesa-webhook finds row A still 'pendi
- **Fix:** Port the sibling guard into create-stripe-payment-intent immediately before `stripe.paymentIntents.create` (line 211): query subscription_payments for `invoice_id = invoice_id AND status = 'pending'` (optionally within the same 2-minute window) and return 429 PAYMENT_COOLDOWN when a row exists. Additionally close the settlement-side hole so cross-gateway races cannot slip through the window: before flipping subscription_invoices to 'paid', have each webhook re-read the invoice and reject/park a completion whose invoice is already 'paid' (or add an amount_paid column plus an over-payment backstop RPC mirroring credit_invoice_amount_paid), recording the surplus for refund rather than silently 

## 10. [HIGH/CONFIRMED] enrollments-academic — promote() creates target enrolments for the FULL source list, not the claimed subset — no partial-overlap guard (its sibling batchPromote has one)
`backend/src/enrollments/enrollments-promotions.service.ts:85`
- **Mechanism:** After the atomic claim `const claim = await tx.student_enrollments.updateMany({ where: { id: { in: oldIds }, tenant_id, status: { in: ENROLLED_STATUSES } }, data: { status: 'completed' } }); if (claim.count === 0) return ...;` the code inserts `await tx.student_enrollments.createMany({ data: enrollments.map((e) => ({ student_id: e.student_id, class_section_id: toClassSectionId, ... status: 'enrolled' })) })` using the ORIGINAL pre-claim `enrollments` array. Two defects follow: (a) no check for students who ALREADY hold an active enrolment in the target section/year — `writePromotedEnrollments` (batchPromote path) does exactly this via the `preExisting` / `alreadyActive` dedupe, and `enrollme
- **Failure:** Common admin flow at year rollover: a few students are manually enrolled into the NEW section B (POST /enrollments) before the bulk rollover is run, while their old section-A enrolment is still 'enrolled' (create() only dedupes per student+section+year, so being active in both A and B is permitted). The admin then POSTs /enrollments/promote {fromClassSectionId: A, toClassSectionId: B, ...}. createMany tries to insert a second active (student, B, year) row. With migration 20260717000000 applied, the partial unique index `student_enrollments_active_unique` raises P2002, the whole $transaction rolls back and the endpoint 500s — the entire class promotion is permanently blocked with no indicatio
- **Fix:** Mirror writePromotedEnrollments: inside the tx, after the claim, re-read the claimed rows (`tx.student_enrollments.findMany({ where: { id: { in: oldIds }, tenant_id, status: 'completed' } })`) to get the actually-claimed subset, then query pre-existing active target rows (`class_section_id: toClassSectionId, academic_year_id, tenant_id, status: { in: ENROLLED_STATUSES }, student_id: { in: claimedStudentIds }`) and filter those students out before createMany — ideally by calling writePromotedEnrollments() directly so both promotion paths share one implementation.

## 11. [HIGH/CONFIRMED] export-import — All four export endpoints silently truncate at PostgREST max_rows=1000 — official student register / grade report exports are incomplete with no error or warning
`backend/src/export/export-students.controller.ts:78`
- **Mechanism:** Every export query is an unbounded PostgREST select with no `.range()`, no `.limit()`, and no `.order()`:

`export-students.controller.ts:54-78`
```ts
const { data: students, error } = await this.supabase.getClient()
  .from('students').select(`...`)
  .eq('tenant_id', tenantId)
  .is('deleted_at', null);
```
and identically `export-grades.controller.ts:76-102` (`.from('grades')`), `export.controller.ts:37-57` (`students/json`) and `export.controller.ts:96-114` (`staff/json`).

Supabase/PostgREST caps every response at `max_rows`, configured for this project in `supabase/config.toml`:
```
# The maximum number of rows returns from a view, table, or stored procedure.
max_rows = 1000
```
PostgR
- **Failure:** A school with 1,400 enrolled students. The admin hits GET /export/students/csv. `error` is null, the flattened array has exactly 1000 entries, and the download succeeds with an official-looking `students-<ts>.csv`. 400 students are missing with zero indication. The grades path is far worse: 500 students x 8 subjects x 3 assessments = 12,000 grade rows, so GET /export/grades/pdf (no studentId filter — the 'export all grades this term' case) returns a term report containing ~8% of the grades, in arbitrary order. This data is used for ministry submissions and archival records.
- **Fix:** Page the reads instead of issuing one unbounded select: add a deterministic `.order('id', { ascending: true })` and loop `.range(offset, offset + PAGE - 1)` with PAGE <= 1000 until a short page is returned, accumulating rows (or cap the export and return an explicit 413/`truncated: true` marker rather than a silently short file). Apply to all four queries in export-students.controller.ts, export-grades.controller.ts and export.controller.ts.

## 12. [HIGH/CONFIRMED] finance-core — Stale metadata.invoice_allocations left on a multi-invoice payment after an amount/re-point PATCH leaks phantom credit onto an invoice
`backend/src/finance/payment-recredit.ts:124`
- **Mechanism:** applyPaymentUpdate reads the auto-reconciler's split from existing.metadata.invoice_allocations. The step-1 reversal always uses that split when oldCredits is true (`if (allocations.length > 0) for (const a of allocations) await creditInvoice(tx, tenantId, a.invoice_id, -a.amount)`), but the step-3 re-apply only uses it when `useAllocations` holds — `allocations.length > 0 && (newInvoiceId === oldInvoiceId || newInvoiceId === null) && newAmount === oldAmount`. An amount change (or re-point) makes useAllocations false, so the code falls to `creditInvoice(tx, tenantId, newInvoiceId, newAmount)` — a single-invoice credit onto `existing.invoice_id` (only the FIRST invoice of the split). The patc
- **Failure:** Payment P for 5000 is auto-matched across two invoices, writing metadata.invoice_allocations = [{inv1, 2000}, {inv2, 3000}]; inv1.amount_paid=2000, inv2.amount_paid=3000. A FINANCE user corrects the amount: PATCH /finance/payments/P {"amount": 3000}. Reversal runs on the split: inv1 -2000 -> 0, inv2 -3000 -> 0. useAllocations is false (newAmount !== oldAmount), so re-apply credits only inv1 with 3000. Metadata still says [{inv1,2000},{inv2,3000}]. The same user then corrects the status: PATCH /finance/payments/P {"status": "failed"} (the cheque bounced). oldCredits is true and allocations is still non-empty, so it reverses inv1 by -2000 (inv1 had 3000, leaving 1000) and attempts inv2 by -300
- **Fix:** Treat the recorded split as authoritative only while it is still valid, and invalidate it in the same write. In applyPaymentUpdate, when `!useAllocations` and `allocations.length > 0`, include a metadata rewrite in the persisted patch that drops (or replaces with the new single-invoice split) `invoice_allocations` — e.g. build `data.metadata = { ...(existing.metadata as object), invoice_allocations: newCredits && newInvoiceId ? [{ invoice_id: newInvoiceId, amount: newAmount }] : [] }` before `tx.payments.update`, unless the caller explicitly supplied metadata. Additionally, make the mismatch loud rather than silent: have the reversal path assert that each `creditInvoice(..., -a.amount)` retu

## 13. [HIGH/CONFIRMED] finance-recon — Refund of a multi-invoice-reconciled payment reverses nothing (or over-reverses one invoice) — refunded cash stays booked as collected revenue
`backend/src/finance/refunds-workflow.service.ts:145`
- **Mechanism:** `RefundsWorkflowService.process()` reverses the refund against the single scalar column `refund.payments?.invoice_id`:

```ts
const invoiceBalanceReversed = await reverseInvoiceCreditForRefund(
  tx, tenantId, refund.payments?.invoice_id, refundAmount,
);
```

But a payment auto-matched across several invoices does NOT record its credit in that scalar. `applyPaymentAcrossInvoices` (reconciliation-multi-apply.ts:63-111) claims the payment with only the FIRST invoice id (`data: { invoice_id: applications[0].invoiceId }`) and records the true per-invoice split in `payments.metadata.invoice_allocations`. The PATCH-correction path already honours that split (`readInvoiceAllocations` in payment-re
- **Failure:** Student pays 5,000 in one transfer; auto-match (`tryMultipleInvoiceMatch`) settles invoice A (3,000) and invoice B (2,000). `payments.invoice_id` = A, `metadata.invoice_allocations` = [A:3000, B:2000]. Finance later refunds the full 5,000: refund is approved and processed, cash leaves the school. `reverseInvoiceCreditForRefund(tx, tenant, A, 5000)` finds A.amount_paid = 3000, `gte 5000` fails, count 0 → returns false. NO invoice is reversed. Invoices A and B both remain status 'paid', the student's portal shows a zero balance for fees never actually paid, and collected-revenue reports overstate income by 5,000 with no error surfaced anywhere (the audit log records `invoiceBalanceReversed: fa
- **Fix:** Export `readInvoiceAllocations` from payment-recredit.ts (or a shared helper) and use it in `process()`: load `refund.payments.metadata`, and when allocations exist, reverse the refund amount across them (pro-rata for a partial refund, exact amounts for a full refund) via `reverseInvoiceCreditForRefund` per allocation inside the same tx; fall back to the scalar `invoice_id` only when there are no allocations. Additionally, treat a `false` return (nothing reversed) as an error/flag rather than a silently-logged boolean, so an unreversible refund cannot commit as 'processed'.

## 14. [HIGH/CONFIRMED] finance-recon — Manual refund workflow never marks the payment refunded, so the Stripe refund endpoint will disburse the same money a second time
`backend/src/finance/payments-gateway.service.ts:153`
- **Mechanism:** The two refund paths guard on disjoint state and never consult each other.

`RefundsWorkflowService.process()` (refunds-workflow.service.ts:118-125) flips only the *refunds* row to 'processed' and reverses the invoice; it never touches `payments.status`, which stays 'completed'.

`PaymentsGatewayService.stripeRefund()` guards solely on the payment row:
```ts
if (refundStatusIsReversed(pay.status)) return fail;   // status==='refunded'||'cancelled'
```
and never queries the `refunds` table (grep for `refunds` in payments-gateway.service.ts hits only the Stripe URL string). The Stripe idempotency key `refund_${paymentId}_${amountKeyPart}` (stripe-refund.util.ts:36) is generated only on this pa
- **Failure:** A card/Stripe payment of 20,000 is refunded through the portal's refund-request workflow: FINANCE creates the request (`RefundsService.create` accepts it — payment.status is 'completed'), ADMIN approves, FINANCE processes. Cash is disbursed and invoice.amount_paid is decremented; `payments.status` is still 'completed'. Days later a bursar opens the same payment in the payment-detail screen and clicks the gateway Refund button → `stripeRefund` sees status 'completed', passes `refundStatusIsReversed`, and POSTs to Stripe with a never-before-used idempotency key. Stripe issues a SECOND real refund of 20,000 to the payer, and `applyRefundToLedger` decrements the invoice a second time. The school
- **Fix:** Two-sided fix: (1) in `RefundsWorkflowService.process()`, flip the payment terminal inside the same transaction — `tx.payments.updateMany({ where: { id: refund.payment_id, tenant_id, status: { in: ['completed','paid'] } }, data: { status: 'refunded' } })` for a full refund, or record cumulative `metadata.refunded_amount` for partials; (2) in `stripeRefund`, before calling Stripe, aggregate `refunds` for the payment (`status: { in: ['approved','processed'] }, deleted_at: null`) and return `fail` when `dto.amount ?? pay.amount` exceeds the remaining refundable headroom — mirroring the guard `RefundsService.create` already applies.

## 15. [HIGH/CONFIRMED] gdpr-consents — GDPR erasure never touches the `students` row — child + guardian PII (name, DOB, national_id, photo, guardian phone/email) survives an erasure that logs 'data_erasure_completed'
`backend/src/gdpr/gdpr-erasure.service.ts:73`
- **Mechanism:** `requestDataErasure` resolves the subject's student rows purely to use their ids as a filter:

```ts
const studentRecords = await tx.students.findMany({
  where: { profile_id: userId, tenant_id: tenantId },
  select: { id: true },
  take: 1000,
});
const studentIds = studentRecords.map((s) => s.id);
```

Every subsequent mutation targets child tables (`student_enrollments`, `grades`, `attendance_entries`, `student_medical_records`, `clinic_visits`, `immunization_records`, `notifications`, `parental_consents`). The `students` row itself is never updated or deleted, and `profiles` is the only table anonymized (`full_name: ERASED_...`). Per `backend/prisma/schema.prisma`, `model students` carri
- **Failure:** A parent exercises right-to-erasure; an admin calls POST /gdpr/data-erasure (or the subject calls POST /gdpr/me/data-erasure). The transaction commits, `security_audit_events` records `data_erasure_completed` with severity high and `resolved: true`, and the API returns `{ success: true, message: 'Data erasure completed' }`. Yet GET on any student list/detail endpoint still returns the child's full name, date of birth, national ID, photo URL, special-needs notes and the guardian's name/phone/email — indefinitely, and now with no linked profile to re-identify the deletion request. The organisation is in breach while its own audit log asserts compliance.
- **Fix:** Inside the same `$transaction`, anonymize the `students` rows for `studentIds`: null/redact `first_name`/`last_name`/`middle_name`/`preferred_name` to `ERASED_${anonymizedHash}`, null `national_id`, `photo_url`, `special_needs`, `notes`, `guardian_name`, `guardian_email`, `guardian_phone`, coarsen or null `date_of_birth`, and set `deleted_at = now` / `current_status = 'erased'` — scoped by `{ id: { in: studentIds }, tenant_id: tenantId }`. Add the count to the audit description so a partial erasure is visible.

## 16. [HIGH/CONFIRMED] grades — Assessment grade import silently imports 0 rows for admin callers (roles not forwarded to the per-row upsert)
`backend/src/grades/grades-import.helper.ts:46`
- **Mechanism:** `GradesAssessmentsService.importGrades` authorizes once with the caller's real roles (`this.ownership.assertCanImport(..., roles)`), but the per-row write in `upsertImportedGrade` calls `await gradesCrud.upsert({...}, userId)` and omits the optional 3rd `roles` argument. `GradesCrudService.upsert(dto, userId, roles?)` forwards `undefined` into `scopeAndAuthorizeGradeWrites` -> `GradesOwnershipService.assertCanImportMany`, where `privileged(undefined)` is false and `isHodDeptBound(undefined)` is false, so it falls through to `prisma.class_subjects.findFirst({ where: { ..., teacher_id: userId } })` and throws `ForbiddenException('You can only import grades for a class/subject you are assigned 
- **Failure:** An admin (route is `@Roles(UserRole.ADMIN, UserRole.TEACHER)` on `POST /grades/assessments/:id/import`) uploads 120 exam scores. The top-level `assertCanImport` passes because admin is in PRIVILEGED_GRADE_ROLES. Each of the 120 rows then throws Forbidden inside the loop, so nothing is persisted, yet the endpoint returns HTTP 201 `{ success: true, imported_count: 0, error_count: 120 }`. The admin sees a success response and an empty gradebook.
- **Fix:** Thread the caller roles through the import path: add a `roles?: string[]` field to `ImportContext`, pass `roles` from `GradesAssessmentsService.importGrades` into `ctx`, and call `gradesCrud.upsert(dto, userId, ctx.roles)`. Additionally make `importGrades` return `success: errors === 0` (or a 4xx when `imported_count === 0 && grades.length > 0`) so a fully failed import cannot report success.

## 17. [HIGH/CONFIRMED] grades — setupGradingSystems wipes the tenant's configured letter-grade boundaries (grade_ranges data loss)
`backend/src/grades/grades-grading.service.ts:59`
- **Mechanism:** `setupGradingSystems` runs `tx.grading_systems.deleteMany({ where: { tenant_id: tenantId } })` and then `createMany` from `SetupGradingSystemsDto`, whose `GradingSystemDto` only carries `system_type`, `is_active`, `is_default` — no `grade_ranges`. The tenant's grade boundary JSON is persisted by `saveScaleSettings` onto the `(tenant_id, 'letter')` grading_systems row's `grade_ranges` column. The delete+recreate therefore drops that JSON, and `loadGradeRanges` (grades-scale.helper.ts:60) returns `null` when `grade_ranges` is absent, so `calculateLetterGrade` silently falls back to the hardcoded A>=90/B>=80/C>=70/D>=60/E>=50 ladder.
- **Failure:** A school configures a custom scale via the scale settings page (A>=75, B>=65, ... typical WAEC-style boundaries), stored on the 'letter' grading_systems row. Later an admin opens grading settings and toggles the 'points' system active, which POSTs /grades/grading-systems. The custom boundaries are deleted with no warning; every grade entered, imported or rendered on a report card afterwards is assigned a letter from the default ladder (a 78% that was an 'A' becomes a 'C'), and previously stored letter_grade values no longer agree with newly computed ones.
- **Fix:** Do not delete-and-recreate. Upsert each system on the `(tenant_id, system_type)` unique key, updating only `is_active`/`is_default` and leaving `grade_ranges` untouched; deactivate (set `is_active:false`) rather than delete systems absent from the payload. If the wholesale replace must stay, read the existing `grade_ranges` per system_type inside the transaction and carry it into the `createMany` payload.

## 18. [HIGH/CONFIRMED] hod-departments — Every HOD department-staff read filters `staff.department` by department NAME, but the staff-create path writes the department UUID — rosters, counts and delegate pickers are permanently empty
`backend/src/hod/hod.service.ts:43`
- **Mechanism:** All HOD staff reads key off the department name:

  hod.service.ts:39-48  `where: { tenant_id, deleted_at: null, department: department.name }`
  hod.service.ts:54-59  countDepartmentStaff — same `department: department.name`
  hod-grades.service.ts:170-176 getStats staffCount — same `department: department.name`
  hod-department-staff.service.ts:36 / :72 / :102 — `department: d.name` (assignments, delegationOptions, members)

But the canonical staff-create path stores the department **id**, not the name:

  staff/staff-core.service.ts:100  `department: createStaffDto.departmentId,`

and `create-staff.dto.ts:49-55` declares `departmentId` as `@IsUUID()` ("UUID of the department"). `staff.dep
- **Failure:** Admin adds a teacher through the portal: POST /staff with `departmentId = <uuid of 'Science'>` → `staff.department = '3f2a…-uuid'`. The Science HOD then opens their department page:
- GET /hod/department/:id/staff → `[]`
- GET /hod/department/:id/staff/count → 0
- GET /hod/department/:id/stats → `staffCount: 0`
- GET /hod/department/:id/staff/members and /staff/assignments → `[]`
- GET /hod/department/:id/staff/delegation-options → `[]`, so the HOD literally cannot pick anyone to delegate to and the delegation feature is unusable.
Meanwhile GET /departments/:id/stats on the same department reports the correct headcount, so the two screens disagree.
- **Fix:** Resolve staff membership by department id, not name. In `findHeadedDepartment`/`resolveHeadedDepartment` return the department `id` alongside `name` and filter `where: { tenant_id, deleted_at: null, department: { in: [departmentId, department.name] } }` (accepting both until the legacy name-valued importer rows are backfilled), and apply the same predicate in hod.service.ts:43/57, hod-grades.service.ts:174 and hod-department-staff.service.ts:36/72/102. Longer term, normalise `staff.department` to the UUID (or move to the `staff_departments` join) with a migration, and make misc-staff-import-write.service.ts:117 resolve the CSV name to a department id before writing.

## 19. [HIGH/CONFIRMED] lms — LMS submit endpoint bypasses publish gate, due-date/late policy and class-enrolment check enforced on the parallel /assignments path
`backend/src/lms/lms-submissions.service.ts:48`
- **Mechanism:** POST /lms/assignments/:id/submit re-asserts only tenancy:

```ts
const assignment = await this.prisma.lms_assignments.findFirst({
  where: { id: assignmentId, tenant_id: tenantId },
  select: { id: true },   // is_published / due_date / allow_late_submission / class_id NOT selected
});
if (!assignment) throw new NotFoundException('Assignment not found');
...
status: 'submitted',   // written unconditionally on both the update and create branch
```

The other write path into the SAME table (`assignments/assignment-submit.helper.ts`, both mutate `lms_assignments` / `assignment_submissions`) enforces all four rules:

```ts
if (!assignment.is_published) throw new BadRequestException('This assign
- **Failure:** A student whose teacher set due_date = yesterday and allow_late_submission = false calls POST /api/v1/lms/assignments/<id>/submit (the portal's own LMS route, role STUDENT). The write succeeds, submitted_at = now, status = 'submitted' — not 'late' — so the grader's list shows it as on-time and late_penalty_percent is never applied. The same call also succeeds against an assignment still in draft (is_published = false, not yet visible/finalised), and against an assignment for a class the student is not enrolled in (any student in the tenant can insert an assignment_submissions row for any assignment id), polluting another class's submission roster.
- **Fix:** Select `is_published`, `due_date`, `allow_late_submission`, `class_id` in the assignment lookup and reuse the existing shared logic — call `resolveStudentAndAssignment` / `submitStudentAssignment` from `assignments/assignment-submit.helper.ts` (or, at minimum, replicate: reject when `!is_published`, call `assertStudentEnrolledInAssignmentClass`, reject when `isLate && !allow_late_submission`, and write `status: isLate ? 'late' : 'submitted'`). Add a spec locking each of the four rejections.

## 20. [HIGH/CONFIRMED] messages — Any conversation member can add or evict any other member — no admin/ownership check on membership mutations
`backend/src/messages/conversation-participants.service.ts:70`
- **Mechanism:** Both membership endpoints gate only on "caller is a participant". `removeParticipant` runs `await this.conversations.verifyParticipant(conversationId, callerId, tenantId);` then unconditionally `updateMany({ where: { conversation_id, user_id: userId, tenant_id, left_at: null }, data: { left_at: new Date() } })` — `userId` is an arbitrary path param and the caller's own `role` (the table stores 'admin' for the creator, 'member' for everyone else — see conversations-crud.service.ts line 61) is never consulted. Symmetrically `addParticipants` only filters ids to the tenant (`filterParticipantsToTenant`) and then inserts them; there is no admin check and no join-time watermark, so a newly added 
- **Failure:** A parent is a member of a class group conversation. (a) They call `DELETE /conversations/<id>/participants/<teacherUserId>` — the teacher's row gets `left_at` set, `verifyParticipant` now fails for the teacher, and the teacher loses all access to the thread they created, plus stops receiving message notifications (notifyConversationParticipants filters `left_at: null`). (b) They call `POST /conversations/<id>/participants` with another parent's id; that parent immediately reads every prior message in the thread, including private teacher remarks about other students, via GET /conversations/:id/messages.
- **Fix:** Load the caller's participant row (not just assert existence) and require `role === 'admin'` (or `conversations.created_by === callerId`) for adding participants and for removing anyone other than the caller themselves; allow self-removal as "leave". Additionally, scope message reads for a participant to messages created at/after their `joined_at` for members added to an existing thread.

## 21. [HIGH/CONFIRMED] organization — Paywall bypass + self-clearing of dunning: tenant admin can activate any paid plan with no payment via POST /organization/plan/upgrade
`backend/src/organization/organization-plan-write.service.ts:45`
- **Mechanism:** `OrganizationBillingController.upgradePlan` is gated only by `@Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.OWNER)` — ordinary TENANT roles, not platform admin — and passes the body's `planId` straight into `changePlan`, which validates only that the plan row exists:

```ts
const plan = await this.prisma.plan_catalog.findUnique({ where: { id: planId }, select: { id: true } });
if (!plan) throw new NotFoundException('Plan not found');
...
const subscription = await this.prisma.tenant_subscription.upsert({
  where: { tenant_id: tenantId },
  create: { tenant_id: tenantId, plan_id: planId, status: 'active', ... },
  update: { plan_id: planId, status: 'active', cancel_at_period_end: false,
- **Failure:** A school admin of a free/trial tenant reads plan ids from `GET /entitlements/plans` (or the portal's plan picker), then POSTs `/organization/plan/upgrade` with `{ "planId": "<enterprise plan uuid>", "billingCycle": "yearly" }`. `tenant_subscription` is upserted to `status:'active'`, `plan_id` = enterprise, `current_period_end` = now + 12 months; SubscriptionGuard/entitlements immediately grant full enterprise features for a year, no invoice is ever raised. The same call, made by a tenant that has been suspended for non-payment, resets `status` to `active` and `cancelled_at` to null, restoring service and removing it from the dunning sweep — unlimited free reactivation.
- **Fix:** Refuse paid activation on this route the way `subscribeToPlan` now does: (1) reject when the target `plan_catalog` row is a paid plan unless the change is driven by a verified payment (Stripe/M-Pesa webhook) or a PLATFORM_ADMIN caller; (2) never write `status:'active'`/`cancelled_at:null` from a tenant-initiated call — leave the existing status untouched and only schedule the plan change (`pending_plan_id` / effective at period end); (3) hard-block the call when the current status is `past_due`/`suspended`/`expired`/`cancelled` with a 403 pointing at billing; (4) for genuine downgrades, allow only plans whose price is <= the current plan's.

## 22. [HIGH/CONFIRMED] portal-finance — useInvoices passes tenant_id as the axios `params` object — every invoice list throws before the request is sent
`apps/portal/src/hooks/useFees/invoices-payments.ts:82`
- **Mechanism:** The hook calls `return financialApi.fetchInvoices(profile.tenant_id, filters) || [];` but the real signature is single-arg: `export async function fetchInvoices(params?: { status?; studentId?; fromDate?; toDate?; limit? })` (apps/portal/src/lib/api/financial/invoices.ts:177) which does `backendApi.get('/finance/invoices', { params })`. So `params` is the tenant UUID *string* and the `filters` object is dropped entirely. Axios 1.18 `buildURL` -> `new AxiosURLSearchParams(params)` -> `toFormData` rejects non-objects. Verified empirically in this repo's axios: `axios.get(url,{params:'tenant-uuid-123'})` -> `AxiosError: target must be an object` — the request is never issued, so the react-query 
- **Failure:** Any finance user opens Fees -> Invoices tab (components/fees/InvoicesTab.tsx:65), the Finance invoices table (components/finance/InvoicesTable.tsx:35) or MTN Mobile Money Payments (pages/finance/MTNMobileMoneyPayments.tsx:39). `useInvoices` rejects with 'target must be an object' on every render, so the page shows its error/empty state and no invoice is ever listed — invoicing is unusable, and the status filter (`status: statusFilter`) would be ignored even if the call succeeded. Existing tests mock `financialApi`, so the arity mismatch is invisible to the suite.
- **Fix:** Call it with an object and map the field names the API expects: `return financialApi.fetchInvoices({ status: filters?.status, studentId: filters?.student_id }) || [];` (tenant scoping is derived from the JWT server-side). Also audit the same-file sibling calls that pass a stray tenant arg (`fetchInvoiceById(id, profile.tenant_id)`, `cancelInvoice(id, profile.tenant_id)`, `recordPaymentFromHook(input, profile.tenant_id, user?.id)`) — those extra args are ignored but signal the same copy/paste drift, and add a non-mocked contract test asserting the argument shape.

## 23. [HIGH/CONFIRMED] portal-grades — Previously saved marks never prefill — hook reads existingGrade.score/.grade but the grades API returns marks_obtained/letter_grade
`apps/portal/src/hooks/useGradeEntry/useGradeEntry.ts:49`
- **Mechanism:** Prefill block: `initialGrades[studentId] = { score: existingGrade.score, grade: existingGrade.grade || "", remarks: existingGrade.remarks || "" };`. `existingGrades` comes from `useAssessmentGrades` → `fetchAssessmentGrades` → `GET /assessments/:id/grades` → `assessments-grades.service.ts:70 findGrades()` which returns raw `prisma.grades.findMany(...)` rows. `backend/prisma/schema.prisma` model `grades` has **`marks_obtained Decimal @db.Decimal(6,2)`** and **`letter_grade String?`** — there is no `score` and no `grade` column (the portal's own `Grade` interface at `lib/api/grades/core.ts:41-44` says the same). The hook's own outbound helper already uses `marks_obtained` (helpers.ts:101), so 
- **Failure:** A teacher enters and saves marks for 40 students, closes the page, and reopens the assessment the next day (or the HOD/exam officer opens it to review). Every score box renders empty as if nothing was ever entered, and the on-screen entered/total progress reads 0. The teacher re-types the whole class from paper, or concludes the save was lost. Note `marks_obtained` is `@db.Decimal`, so it also arrives as a JSON string — the fix must `Number()` it before it feeds `computeGradeOnScoreChange`.
- **Fix:** Map the real fields: `score: existingGrade.marks_obtained != null ? Number(existingGrade.marks_obtained) : null, grade: existingGrade.letter_grade || ""`. Add a unit test in hooks/useGradeEntry that feeds a backend-shaped grade row (`{ marks_obtained: "45.00", letter_grade: "B" }`) and asserts the prefilled GradeData.

## 24. [HIGH/CONFIRMED] portal-shared — Offline grade save queues an ARRAY as a single sync record — every queued grade batch 400s and is permanently discarded after 3 retries
`apps/portal/src/hooks/useGradeEntry/useGradeEntry.ts:87`
- **Mechanism:** `useGradeEntry` builds `const gradesToSave = buildGradesToSave(assessmentId, grades, assessment)` (an ARRAY of per-student grade objects) and queues it whole:

```ts
queueOperation({ type: "create", table: "grades", data: gradesToSave });
toast.success("Grades saved offline", { description: "Will sync when back online" });
```
(also lines 104, 166, 196)

On reconnect, `hooks/useOfflineSync/helpers.ts::processSingleOperation` treats `operation.data` as ONE record:
```ts
if (effectiveType === "create") {
  await offlineApi.insertRecord(operation.table, dataToSync as Record<string, unknown>);
}
```
`lib/api/offline.ts::insertRecord` does `backendApi.post('/sync/record/grades', data)`. The backe
- **Failure:** A teacher on the portal/PWA loses connectivity (or `navigator.onLine === false`), enters marks for a 40-student class, and clicks Save. They see the success toast "Grades saved offline — Will sync when back online". When the network returns, the queued op POSTs an array to /sync/record/grades, gets 400 three times, and is marked permanently failed. The teacher sees only "Sync Failed … Will retry later" (which is false — it never retries), and all 40 grades are lost with no way to recover them.
- **Fix:** Fan the batch out into one queued operation per grade record (`for (const g of gradesToSave) queueOperation({ type: 'create', table: 'grades', data: g })`), or add an explicit array/bulk branch in `processSingleOperation` that iterates `dataToSync` when `Array.isArray(dataToSync)` and posts each element. Also stop marking retry-exhausted ops as silently unrecoverable: surface permanently-failed ops in the UI with the payload so the teacher can re-enter/export.

## 25. [HIGH/CONFIRMED] portal-students — Class column reads `student_enrollments[0].classes` but backend nests it under `class_sections.classes` — class shows "N/A" for everyone and the Class filter returns empty
`apps/portal/src/components/students/StudentsTable.tsx:281`
- **Mechanism:** `STUDENTS_LIST_SELECT` eager-loads `student_enrollments: { select: { id, class_sections: { select: { id, classes: { select: { id, name } } } } } }` — the class is TWO levels deep (`student_enrollments[].class_sections.classes.name`). The portal reads one level: `StudentsTable.tsx:281` `{student.student_enrollments?.[0]?.classes?.name || "N/A"}`, `StudentCard.tsx:73` `student.student_enrollments?.[0]?.classes?.name || "Not assigned"`, and `filterStudentRows.ts:45` `const classId = student.student_enrollments?.[0]?.classes?.id;`. `.classes` is undefined on the enrollment row.
- **Failure:** An admin opens /students for a school where every student is enrolled. The Class column shows "N/A" on every row ("Not assigned" on the mobile card view), making the roster look unassigned. Selecting any class in the Class filter compares `undefined !== classFilter` for every row, so the table goes blank and the admin believes no students are in that class. Same file also renders `student.email`/`student.phone` (lines 275/278) which the list projection deliberately omits, so both contact columns are permanently "-".
- **Fix:** Read the correct path: `student.student_enrollments?.[0]?.class_sections?.classes?.name` (and `...class_sections?.classes?.id` in filterStudentRows), updating the `StudentRow`/`FilterableStudentRow` types to match `STUDENTS_LIST_SELECT`. For the class filter, prefer the server-side `class_id` param already handled at `students-core.service.ts:49-57`. Drop or source the email/phone columns properly (they are not in the list projection by design — PII clamp).

## 26. [HIGH/CONFIRMED] security-ops — Online POST /security-ops/rounds lets any SECURITY officer overwrite and re-own another officer's patrol round (ownership check exists only on the sync path)
`backend/src/security-ops/security-rounds.service.ts:48`
- **Mechanism:** `SecurityRoundsService.create` treats a client-supplied `id` as an idempotent upsert key and, when a row with that id exists in the caller's tenant, blindly updates it:

```ts
const existing = await this.prisma.security_rounds.findFirst({
  where: { id: data.id, tenant_id: tenantId },
  select: { id: true },
});
if (existing) {
  return this.prisma.security_rounds.update({
    where: { id: data.id },
    data: { ...payload, updated_at: new Date() },   // payload.officer_id = userId
  });
}
```

`payload` is `{ checkpoint, status: data.status ?? 'clear', notes: data.notes ?? null, officer_id: userId }`, so the update rewrites the checkpoint, resets `status` to `clear` when the body omits it, 
- **Failure:** Officer B walks the perimeter at 02:00, finds a broken gate and logs a round `{checkpoint: 'Rear Gate', status: 'issue', notes: 'lock forced'}`. Officer A (same tenant, plain `security` role) calls `GET /security-ops/rounds` — the list endpoint returns every round in the tenant including its `id`. A then calls `POST /security-ops/rounds` with `{ "id": "<B's round id>", "checkpoint": "Rear Gate" }`. `findFirst` matches (same tenant), the update runs, and the row becomes `status:'clear'`, `notes:null`, `officer_id: A`. The incident evidence is erased, B's accountability record is destroyed, A is credited with a patrol he never walked, and no audit row is written. The same call also works in re
- **Fix:** Enforce the same per-record ownership + conflict rule the sync runner already implements. In `SecurityRoundsService.create`, select `officer_id` (not just `id`) on the existence lookup, pass the caller's roles down from the controller (`req.user.roles`/`RolesGuard` context), and reject when a non-privileged caller targets someone else's row:

```ts
const existing = await this.prisma.security_rounds.findFirst({
  where: { id: data.id, tenant_id: tenantId },
  select: { id: true, officer_id: true },
});
if (existing) {
  const privileged = (roles ?? []).some((r) => ['admin', 'principal'].includes(r));
  if (!privileged && existing.officer_id !== userId) {
    throw new ForbiddenException('You 

## 27. [HIGH/CONFIRMED] staff-hr — Staff offboarding (DELETE /staff/:id) tombstones the HR row but never revokes login/roles or teaching assignments
`backend/src/staff/staff-core-crud.service.ts:183`
- **Mechanism:** `remove()` is the only staff-termination path in the backend (`grep 'staff.update(' / 'staff.updateMany'` matches this file alone). It does exactly one thing:

```ts
async remove(id: string, tenantId: string) {
  const existing = await this.prisma.staff.findFirst({ where: { id, tenant_id: tenantId, deleted_at: null } });
  if (!existing) throw new BadRequestException('Staff member not found');
  return this.prisma.staff.updateMany({ where: { id, tenant_id: tenantId, deleted_at: null }, data: { deleted_at: new Date() } });
}
```

Nothing touches the identity side: no `user_roles` deletion (role revocation lives only in `users-roles-admin.service.ts` / `roles-contexts.controller.ts`, which HR'
- **Failure:** A school admin fires a teacher and clicks Delete in the HR directory → `DELETE /staff/<id>`. The staff row disappears from the directory, stats and leave lists, so the admin believes offboarding is complete. The ex-teacher's Supabase account and `user_roles` TEACHER row are untouched: they log into the Flutter app the next day and still read their class roster (student PII, guardian phone numbers), mark attendance and enter/see grades, because every guard and every subject-assignment-driven authorization path still resolves them. Separately, `classes.class_teacher_id` still points at the deleted staff, so `StaffHomeroomService.isHomeroomTeacher` (which filters `deleted_at: null`) now returns
- **Fix:** Make `remove()` a real offboarding transaction: inside one `$transaction`, tombstone the staff row, set `employment_status: 'terminated'`, `deleteMany` the tenant-scoped `user_roles` for `existing.user_id`, set `profiles.status = 'inactive'`, null out `classes.class_teacher_id` where it equals the staff id (tenant-scoped), and delete/expire `subject_assignments` for `teacher_user_id = existing.user_id`. Then ban/soft-disable the Supabase auth user outside the transaction (best-effort, logged). Financial/academic history stays intact — only active memberships and credentials are cut, matching the established student soft-delete cascade.

## 28. [HIGH/CONFIRMED] students — Counseling side-door: any TEACHER can read/write every student's confidential counseling notes, bypassing COUNSELING_ROLES and the privacy audit log
`backend/src/students/students-profile.controller.ts:68`
- **Mechanism:** The students module re-exposes `counseling_sessions` under `/students/counseling/*` with a much weaker gate than the canonical counseling module.

`students-profile.controller.ts`:
```ts
@Get('counseling/sessions')
@Roles(UserRole.ADMIN, UserRole.TEACHER)
getCounselingSessions(@Request() req, @Query('studentId') studentId?, @Query('counselorId') counselorId?) {
  return this.studentsService.getCounselingSessions(req.user?.tenant_id ?? '', studentId, counselorId);
}

@Post('counseling/sessions')
@Roles(UserRole.ADMIN, UserRole.TEACHER)
createCounselingSession(@Body() dto: CreateCounselingSessionDto, @Request() req) { ... }
```
The service (`students-profile.service.ts:81`) returns full rows —
- **Failure:** A user holding only the TEACHER role — the largest staff population in any school tenant — sends `GET /students/counseling/sessions` with no query params using their normal JWT. They receive up to 100 counseling records for arbitrary students in the tenant, including the free-text `reason` and `notes` fields (mental-health / safeguarding disclosures marked `confidential = true`), and no audit row is written, so the disclosure is invisible to the privacy trail. The same teacher can `POST /students/counseling/sessions` to plant or alter a counseling record on any in-tenant student, again unaudited, while the /counseling controller would have rejected them with 403.
- **Fix:** Delete the duplicated counseling handlers from `StudentsProfileController` (and the `getCounselingSessions`/`createCounselingSession` pass-throughs in `students.service.ts`) so `/counseling/*` is the single entry point; if the portal needs the students-path route, gate it with `@Roles(...COUNSELING_ROLES)`, require `studentId`, call `auditCounseling(...)` on both read and write, and filter out `confidential: true` rows for non-counselor callers.

## 29. [HIGH/CONFIRMED] tvet — Client-supplied `status` on POST /tvet/attachments bypasses the approve/start state machine (the exact hole R63 closed on the PATCH path)
`backend/src/tvet/tvet-attachments.helpers.ts:268`
- **Mechanism:** `CreateAttachmentDto` still exposes an unconstrained `status` field (`@IsOptional() @IsString() @MaxLength(50) status?: string;`), `TvetAttachmentsController.createAttachment` spreads the whole DTO (`this.tvetService.createAttachment({ ...dto, tenant_id: tenantId })`), and `resolveAttachmentCreateData` passes it straight through to the insert:

```ts
    ...(input.status ? { status: input.status } : {}),
```

The sibling update path deliberately dropped this field — `UpdateAttachmentDto` carries the comment `// R63: 'status' removed — it bypassed the approve/start/complete/grade state machine (which stamps approved_by/final_score). Use those endpoints instead.` — but the create path was neve
- **Failure:** A TEACHER posts `POST /tvet/attachments` with `{student_id, company_name:'Acme', start_date, end_date, status:'ongoing'}`. The row is created already `ongoing` — the ADMIN/PRINCIPAL-only `/approve` and `/start` endpoints are never invoked, so `approved_by` and `approval_date` stay NULL and no principal ever authorised the placement. The same teacher immediately calls `POST /tvet/attachments/:id/grade` (TEACHER-allowed, requires source status `ongoing`), which writes `industry_supervisor_score`, `institution_assessor_score`, `final_score` and flips the row to `completed`. A full industry-attachment placement plus its final graded score exists with zero principal oversight, and it counts in `g
- **Fix:** Delete the `status` field from `CreateAttachmentDto` and from `AttachmentCreateInput`, and drop the `...(input.status ? { status: input.status } : {})` spread in `resolveAttachmentCreateData` so every attachment starts at the schema default `pending` and can only advance through the approve/start/complete/grade endpoints — mirroring the R63 decision on `UpdateAttachmentDto`. If an admin genuinely needs to seed a non-pending row, gate it behind an explicit privileged-role check and validate against the known status enum.

## 30. [HIGH/CONFIRMED] users-profiles — DELETE /users/:id deletes only the profile row — auth user, roles and sessions survive, so a "deleted" user keeps authenticating and keeps their roles
`backend/src/users/users.service.ts:117`
- **Mechanism:** `remove()` does a bare hard delete of the profile:

```ts
async remove(tenantId: string, id: string) {
  await this.verifyProfileOwnership(id, tenantId);
  return this.prisma.profiles.delete({ where: { id } });
}
```

Nothing else is revoked. `user_roles` FKs `auth_users`, not `profiles` (`users auth_users @relation(fields: [user_id], references: [id], onDelete: Cascade ...)` in schema.prisma), so the role rows survive the profile delete, and the Supabase auth user + refresh token survive too.

On the next request from the still-logged-in device:
- `supabase.strategy.ts` does `profiles.findUnique(...)` → returns **null**, so `tenant_id = null` and — critically — the whole de-provisioning gat
- **Failure:** A school ADMIN fires a teacher and calls DELETE /users/{teacherId} to remove them. The teacher's Flutter app still holds a valid refresh token. Their next API call authenticates (no profile row ⇒ no status gate), RolesGuard finds their surviving `user_roles` row and grants the `teacher` role plus `request.tenantId` = the school's tenant, and GET /users/me/profile recreates an active profile for them. The admin sees the user gone from the directory while the ex-employee retains role-gated access.
- **Fix:** Never hard-delete a profile as the de-provisioning primitive. In a `$transaction`: set `status: 'archived'` (or `archived_at`) on the profile, `deleteMany` the user's `user_roles` rows scoped to `{ user_id: id, tenant_id }`, and terminate the user's sessions (SecurityService.terminateAllSessions). Additionally make `SupabaseStrategy` fail closed when the profile lookup returns null (a JWT for a user with no profile should be rejected, not treated as tenant-less-but-valid), and stop `UsersProfileService.getProfile` from auto-creating a profile for a user that previously had one.

## 31. [MEDIUM/CONFIRMED] activities-events — House-points leaderboard ignores academicYearId and awards never store one — house cup totals accumulate forever across academic years
`backend/src/activities/activities-house-points.service.ts:92`
- **Mechanism:** `getHousePointsLeaderboard(tenantId, _academicYearId)` accepts the year but deliberately discards it: the parameter is underscore-prefixed and the where clause is built as `const where: Prisma.house_pointsWhereInput = { tenant_id: tenantId };` with no `academic_year_id`, then `groupBy({ by: ['house_id'], where, _sum: { points: true } })` sums the ENTIRE history of the house. The controller does pass the caller's filter through — `getLeaderboard(@Query('academicYearId') academicYearId?: string)` → `getHousePointsLeaderboard(tenantId, academicYearId)` — so the query param is silently a no-op. The other half of the defect makes it unfixable at read time: `house_points.academic_year_id` is a rea
- **Failure:** A school runs a house cup in academic year 2025/26: Eagle 4,200 pts, Falcon 3,900 pts. Year rolls over to 2026/27. On day one of the new year an admin opens the House Points leaderboard and the portal requests GET /activities/houses/leaderboard?academicYearId=<2026/27-uuid>. The response is identical to the unfiltered call — Eagle 4,200, Falcon 3,900 — because `where` never gained the year predicate. Falcon can now never win: it starts the new competition 300 points behind on points awarded to students who have since left the school. Awarding 50 fresh points to Falcon shows 3,950 vs 4,200, so the numbers look plausible and no one detects that last year's ledger is still being counted. Becaus
- **Fix:** Two-part. (1) Write path: resolve the current academic year (mirroring `enrollStudent`'s `tx.academic_years.findFirst({ where: { tenant_id, is_current: true } })`) or accept an optional validated `academicYearId` on `AwardHousePointsDto`, validate it in-tenant alongside the existing house/student checks in `assertHousePointsRefsInTenant`, and set `academic_year_id` in the `house_points.create` data for both award and deduct. Include it in the `findRecentDuplicate` match key so idempotency stays exact. (2) Read path: rename `_academicYearId` to `academicYearId` and apply it — `if (academicYearId) where.academic_year_id = academicYearId;` — and have the controller validate it with @IsUUID. For

## 32. [MEDIUM/CONFIRMED] assessments-exams — Assessment CREATE has no object-level teaching-assignment check, while UPDATE/DELETE/STATUS all enforce one
`backend/src/assessments/assessments.service.ts:33`
- **Mechanism:** `AssessmentsController.create` is gated only by `@Roles(TEACHER, ADMIN, HOD, EXAM_OFFICER)` and the service does `const { tenantId, classSectionId } = await scopeAssessmentToCaller(this.prisma, userId, {...})` — which resolves the caller tenant and validates the FKs are in-tenant, but never calls `assertCallerCanMutateAssessment`. Every other mutation path does: update() (`await assertCallerCanMutateAssessment(this.prisma, assessment, tenantId, caller)`), delete() (same), and transitionAssessmentStatus() (same, plus HOD department binding via assertHodDepartmentAuthority). The same gap exists on the sibling create path, grades/grades-assessments.service.ts:33 → dedupeOrCreateAssessment. `cal
- **Failure:** A Form-1 Geography teacher POSTs /assessments with the Form-4 Mathematics subject_id and class_section_id (both discoverable from the tenant-wide dropdown endpoints they can already read) and `status: "published"` — clampCreateAssessmentStatus permits `published`, so is_published is set true. The row is created against a class/subject they do not teach. It immediately appears in the Maths teacher's AssessmentsManager list, and is counted by GET /exams/completeness/data and /exams/completeness/missing, which now report every Form-4 Maths student as having a missing grade for a phantom assessment. The creating teacher cannot even clean it up afterwards — update()/delete() reject them via the o
- **Fix:** Pass the caller (`{ userId: req.user.sub, roles: req.userRoles }`) into `AssessmentsService.create` and, after `scopeAssessmentToCaller` resolves tenantId/classSectionId, call `assertCallerCanMutateAssessment(this.prisma, { class_section_id: classSectionId, subject_id: createDto.subject_id }, tenantId, caller)` before the create. Mirror the same change in grades/grades-assessments.service.ts:33 so both create paths are bound identically.

## 33. [MEDIUM/CONFIRMED] assessments-exams — Exam timetable for a session silently truncates at 100 papers with no pagination
`backend/src/exams/exams-sessions.service.ts:89`
- **Mechanism:** `getTimetable(sessionId, tenantId)` runs `findMany({ where: { exam_session_id: sessionId, tenant_id: tenantId }, take: 100, orderBy: [{ exam_date: 'asc' }, { start_time: 'asc' }], ... })`. `GET /exams/sessions/:id/timetable` (ExamsController) exposes no page/pageSize parameter, so entries beyond the 100th are unreachable. The neighbouring `getStatistics` in the same file was explicitly rewritten to DB-side counts precisely because "a university/TVET session can hold hundreds of papers" — but the timetable read that feeds the user-facing schedule kept the cap.
- **Failure:** A university/TVET end-of-semester session with 180 papers is opened by a student or exam officer (the route is granted to ADMIN/TEACHER/EXAM_OFFICER/PRINCIPAL/STUDENT/PARENT). The response contains the 100 chronologically earliest papers; every paper after the cut-off date is absent from the timetable screen while GET /exams/sessions/:id/statistics reports totalExams = 180. Students miss papers that exist in the DB but never render, and the seating/invigilator counts embedded per row cover only the visible subset.
- **Fix:** Add a paginated query DTO (page + pageSize with @Max(100)) to GET /exams/sessions/:id/timetable and return `{ rows, total }` using a parallel `exam_timetable_entries.count` on the same where-clause, or switch to the keyset pattern already used elsewhere (exams-missing-roster.util.ts) so the full session is walkable.

## 34. [MEDIUM/CONFIRMED] assets-maintenance — Any TEACHER can mutate every asset in the tenant (price, status, code, category) and reassign/unassign any asset — inconsistent with the ADMIN-only gate on every other assets mutation
`backend/src/assets/assets.controller.ts:96`
- **Mechanism:** `AssetsController` grants TEACHER write access to the asset register with no object-level ownership check:

```ts
@Patch(':id')
@Roles(UserRole.ADMIN, UserRole.TEACHER)
update(@Param('id', ParseUUIDPipe) id: string, @Body() data: UpdateAssetDto, ...)
```

and `assets-assignments.controller.ts` lines 33/46 do the same for `POST :id/assign` and `POST :id/unassign`. `AssetsService.update` only verifies the asset is in the caller's tenant (`await this.findOne(id, userId)`) — it never checks the teacher is the current holder (`assets.assigned_to`). Every sibling mutation in the same module is ADMIN-only: `@Post()` create (assets.controller.ts:83), `@Delete(':id')` (:108), `@Post/@Patch/@Delete('c
- **Failure:** A teacher (lowest-privilege staff role with a portal login) calls `PATCH /assets/<any-asset-id>` with `{"status":"disposed","purchase_price":0,"asset_category_id":"<other category>"}` for a laptop assigned to the principal. They cannot delete the asset (ADMIN-only) but can achieve the same effect on every report: `AssetsReadsService.getStats()` moves it into the `disposed` bucket, the asset-value rollup drops to 0, and the category counts are re-tagged. They can also `POST /assets/<id>/assign` to move any asset onto their own staff record, or `POST /assets/<id>/unassign` to strip accountability from whoever currently holds it — all with no audit of ownership and no admin involvement.
- **Fix:** Restrict `@Patch(':id')`, `:id/assign` and `:id/unassign` to ADMIN/SCHOOL_ADMIN (matching create/delete and the rest of the module). If teachers genuinely need self-service, keep the read routes open and add a narrow, explicitly-scoped endpoint (e.g. condition-report only) that asserts `asset.assigned_to` resolves to the caller's own staff row before writing.

## 35. [MEDIUM/PLAUSIBLE] assignments — Any teacher can read every student's submissions school-wide — grader ownership check missing on the submission READ path
`backend/src/assignments/assignment-submissions-read.service.ts:163`
- **Mechanism:** `getForStudent` and `getOne` only apply an object-level filter when the CALLER owns a `students` row:

```ts
const callerStudent = await this.callerStudentId(userId, tenantId);
if (callerStudent && callerStudent !== studentId) return [];
const rows = await this.prisma.assignment_submissions.findMany({
  where: { tenant_id: tenantId, student_id: studentId },   // <- no grader authz
  ...include submissionInclude (student profile email, admission_number,
                                score, feedback, submission_text, files)
});
```
A staff caller (`callerStudent === null`) passes straight through with only the coarse `@Roles(TEACHER, HOD, ADMIN, SCHOOL_ADMIN, PRINCIPAL, STUDENT)` gate on `As
- **Failure:** A Grade-1 French teacher (plain `teacher` role, no privileged role) authenticates and calls `GET /assignments/submissions/student/<any student uuid>` — student ids are already exposed to teachers in class rosters. They receive every one of that student's submissions across ALL subjects: `submission_text`, `score`, `feedback`, grader name, attached file paths, plus the student's `profiles.full_name` and `email` and `admission_number` — for assignments belonging to other teachers' classes. Same via `GET /assignments/submissions/<submissionId>` by enumerating UUIDs, and via `GET /assignments/:id` for any assignment id.
- **Fix:** Forward `req.userRoles` from `AssignmentSubmissionsReadController` into the service and, for non-privileged callers who are not the student, assert grade authority per row: reuse `assertCanGradeAssignment(this.prisma, { tenantId, assignment: row.lms_assignments, userId, roles })` in `getOne`, and in `getForStudent` restrict the `findMany` to assignments the caller owns or teaches (`lms_assignments: { OR: [{ created_by: userId }, { class_id: { in: taughtClassIds } }] }`) unless `isPrivilegedGrader(roles)`. Apply the same non-privileged narrowing in `resolveSubmissionsInclude` instead of returning `true` for the bare `teacher` role.

## 36. [MEDIUM/CONFIRMED] assignments — Submission attachments are hard-deleted with no parent-assignment ownership check and no graded-work lock
`backend/src/assignments/assignment-files.service.ts:82`
- **Mechanism:** `removeSubmissionFile` performs an irreversible `deleteMany` on `submission_files` after only a tenant check plus a student-self check:

```ts
const student = await this.prisma.students.findFirst({ where: { profile_id: userId, ... } });
if (student) {
  const submission = await this.prisma.assignment_submissions.findFirst({ ... });
  if (submission?.student_id !== student.id) throw new NotFoundException(...);
}
await this.prisma.submission_files.deleteMany({ where: { id: fileId, tenant_id: tenantId } });
```
Two gaps: (1) for a STAFF caller `student` is null, so the whole ownership branch is skipped — unlike the sibling `removeAssignmentFile` (line 63) which calls `assertAssignmentMutator(as
- **Failure:** A student receives a low grade on a graded submission, then calls `DELETE /assignments/submissions/files/<own fileId>` — the file row is hard-deleted (no `deleted_at` column), destroying the artifact the score was based on while `score`/`graded_at` remain, so the grade is unappealable and unauditable. Independently, any teacher in the school (role gate includes TEACHER, HOD, PRINCIPAL) can enumerate a `submission_files.id` and permanently delete another teacher's class's student attachment.
- **Fix:** Resolve the chain `submission_files.submission_id -> assignment_submissions -> lms_assignments` and, for non-student callers, run `assertCanGradeAssignment` (or at minimum `assertAssignmentMutator(assignment.created_by, userId, roles)` with `roles` forwarded from the controller, which currently passes none). For student callers, additionally refuse when `submission.status` is `graded` or `returned`, mirroring `loadEditableStatus`.

## 37. [MEDIUM/CONFIRMED] assignments — Attachment uploads skip the assignment-ownership guard applied on the delete path
`backend/src/assignments/assignment-file-uploads.service.ts:103`
- **Mechanism:** `uploadAssignmentFile` validates only tenancy before writing an attachment that every student in the class will see:

```ts
const assignment = await this.prisma.lms_assignments.findFirst({
  where: { id: assignmentId, tenant_id: tenantId },
  select: { id: true },   // created_by not even selected
});
if (!assignment) throw new NotFoundException('Assignment not found');
```
No `assertAssignmentMutator`, and the controller (`assignment-file-uploads.controller.ts:46`) does not forward `req.userRoles` at all, so the guard cannot be applied. This is asymmetric with the delete twin `AssignmentFilesService.removeAssignmentFile`, which does call `assertAssignmentMutator(assignment.created_by, userI
- **Failure:** Teacher A (plain `teacher` role) POSTs a 50 MB file to `POST /assignments/<teacher B's assignmentId>/files`. The attachment is persisted against B's assignment and served to every student in B's class — content injection into another teacher's coursework with no authorization event. Via `POST /assignments/submissions/<any submissionId>/files`, the same teacher can plant a file inside a graded submission belonging to a class they do not teach, corrupting the grading record.
- **Fix:** Select `created_by` in the `lms_assignments` lookup and call `assertAssignmentMutator(assignment.created_by, userId, roles)` in `uploadAssignmentFile`, threading `req.userRoles` from the controller. In `uploadSubmissionFile`, replace the student-only branch with `assertCanGradeAssignment` for non-student callers (via the submission's parent assignment) and reject uploads when `submission.status === 'graded'`.

## 38. [MEDIUM/PLAUSIBLE] attendance — Enrollment validation `take: studentIds.length` truncates multi-term enrollment rows → whole bulk attendance mark 400s with false STUDENT_NOT_ENROLLED
`backend/src/attendance/attendance-bulk.service.ts:43`
- **Mechanism:** `validateStudentEnrollments` resolves the class's sections and then reads enrollments with a row cap equal to the number of students:

```ts
const enrollments = sectionIds.length
  ? await this.prisma.student_enrollments.findMany({
      where: {
        student_id: { in: studentIds },
        class_section_id: { in: sectionIds },
        tenant_id: tenantId,
        status: { in: ENROLLED_STATUSES },
        deleted_at: null,
      },
      select: { student_id: true },
      take: studentIds.length,      // <-- assumes 1 row per student
    })
  : [];
const enrolledIds = new Set(enrollments.map((e) => e.student_id));
const unenrolled = studentIds.filter((id) => !enrolledIds.has(id));
if (u
- **Failure:** A school in its 3rd term: each of 40 students in class-section S has 3 enrolled `student_enrollments` rows (term 1/2/3, same section). A teacher opens the Flutter attendance screen and POSTs /attendance/records/bulk with those 40 studentIds. The enrollment query returns LIMIT 40 rows out of ~120 matching rows — potentially only ~13 distinct students. The other ~27 students are reported as `Students not enrolled in this class`, the request 400s, and NO attendance is recorded for the class. The daily attendance workflow (the module's stated primary native-app path) is broken for every class past the first term, and the failure is data-dependent so it looks intermittent.
- **Fix:** Do not bound the read by student count. Either add `distinct: ['student_id']` to the findMany, or drop `take` in favour of a bound that reflects the real row count (e.g. `take: studentIds.length * Math.max(sectionIds.length, 1) * MAX_TERMS`), or best: `groupBy({ by: ['student_id'], where: {...} })` so exactly one row per student is returned regardless of how many term enrolments exist.

## 39. [MEDIUM/CONFIRMED] attendance — Idempotent bulk-mark replay re-fires guardian absence push+SMS every time — duplicate SMS billing and repeated parent alarm
`backend/src/attendance/attendance-mark.service.ts:104`
- **Mechanism:** The write path was deliberately made replay-safe (record `upsert` on `tenant_id_class_id_date`, entries `upsert` on `attendance_record_id_student_id`, with the in-code comment: "offline sync can replay the same class+date from several devices ... a duplicate replay is idempotent rather than a hard failure"). The notification fan-out was not:

```ts
if (status === 'absent') {
  void this.notifyGuardiansOfAbsence(
    studentIds,           // <-- ALL submitted ids, not just newly-changed entries
    user.tenant_id,
    date,
  ).catch(...);
}
```

`bulkUpsertEntries` returns the entries but the code never inspects which ones actually transitioned to 'absent'; it notifies on the full submitted 
- **Failure:** A teacher marks 25 students absent offline on a 3G connection. The Flutter sync queue retries the same POST /attendance/records/bulk after a timeout (or the teacher's phone and the class tablet both replay the queued mutation). The second request is a pure no-op on the database — record upsert hits `update: {}`, every entry upsert is an identical no-op — yet `notifyGuardiansOfAbsence` runs again and each of the ~25 guardians receives a SECOND "Your child was marked absent on 2026-07-24" push and SMS. The same happens whenever a teacher re-submits the roster after correcting one student. Result: duplicated per-message SMS spend on every retry (a real cost in the target markets) and parents re
- **Fix:** Notify only on an actual transition. Have `bulkUpsertEntries` report which (record_id, student_id) pairs were newly created or changed status to 'absent' (it already reads `existingEntries` inside the transaction and knows each prior `status`), and pass only that subset to `notifyGuardiansOfAbsence`. Alternatively/additionally give `sendNotification` an idempotency key such as `absence:${record.id}:${studentId}` so a replay is suppressed at the delivery layer.

## 40. [MEDIUM/CONFIRMED] attendance — POST /attendance/sessions skips the assertCanMarkClass ownership gate every sibling attendance write enforces — any teacher can open and self-attribute another teacher's class session
`backend/src/attendance/attendance-sessions.service.ts:86`
- **Mechanism:** Every other attendance write applies object-level ownership on top of the coarse `@Roles(ADMIN, TEACHER)` gate: `markBulkAttendance` calls `assertCanMarkClass`, `createAttendanceRecord` calls `assertClassInTenant` THEN `assertCanMarkClass`, PATCH/DELETE go through `assertAttendanceRecordMutable` → `assertCanMarkClass`, and the entry paths go through `assertCanMarkEntries` → `assertCanMarkClass`. `createSession`, which writes the SAME `attendance_records` table, only checks tenant membership:

```ts
const section = await this.prisma.class_sections.findFirst({
  where: { id: classSectionId, tenant_id: tenantId },
  select: { id: true, name: true, class_id: true },
});
if (!section) throw new F
- **Failure:** Teacher A (plain `teacher` role, assigned to no section of class C) POSTs /attendance/sessions with any `class_section_id` of class C that they can read from the sections directory. The official attendance_records row for C on that date is created with `marked_by = A`. Teacher B, C's actual teacher, then marks the roster; the upsert reuses A's row and never rewrites `marked_by`. The sessions directory now shows A as the marker of B's class, `getTeacherStats` counts the session against A's `totalSessions`/attendance rate and drops it from B's, and A can spam pre-created session rows for every class in the school (each hard-deletable only through the ownership-gated DELETE path, so an admin mu
- **Fix:** Thread `req.userRoles` from `AttendanceSessionsController.createSession` into `AttendanceService.createSession` → `AttendanceSessionsService.createSession`, and call `await assertCanMarkClass(this.prisma, userId, classId, tenantId, roles)` immediately after `assertClassInTenant`, exactly as `createAttendanceRecord` does in attendance-write-authz.helper.ts.

## 41. [MEDIUM/CONFIRMED] auth-core — POST /auth/identity/set-username writes user_identity with no tenant scope, and 500s outright when the caller has no JWT tenant
`backend/src/auth/auth-identity.controller.ts:106`
- **Mechanism:** The upsert is keyed only on user_id:

```ts
const tenantId = req.user.tenant_id || '';
await this.prisma.$transaction(async (tx) => {
  const updated = await tx.$executeRaw`
    UPDATE user_identity SET username = ${data.username},
      canonical_username = ${canonicalUsername}, updated_at = NOW()
    WHERE user_id = ${userId}`;
  if (updated === 0) {
    await tx.$executeRaw`
      INSERT INTO user_identity (user_id, username, canonical_username, tenant_id, created_at)
      VALUES (${userId}, ${data.username}, ${canonicalUsername}, ${tenantId}, NOW())`;
  }
});
```

`user_identity` is a per-tenant table (`CREATE TABLE public.user_identity (... tenant_id UUID ...)` with `CREATE UNIQUE INDE
- **Failure:** 1) Cross-tenant clobber: a user who holds identity rows in two tenants (e.g. staff at two schools on the platform, or a user whose tenant was re-provisioned) calls set-username while signed into tenant A. The UPDATE rewrites their tenant-B identity row to the new username too — silently changing the login handle another school's directory/`findIdentityByUsername` lookup depends on — while tenant A still has no identity row of its own (updated===1 skipped the INSERT), so the username they just 'set' never appears for the tenant they are actually in. If the name is already taken in tenant B, the unique index fires 23505 and the user gets a bare 500. 2) Tenantless caller: an authenticated user 
- **Fix:** Scope the write to the JWT tenant and reject a missing tenant up front: `if (!tenantId) throw new BadRequestException('No tenant context')` (or a 403), then `UPDATE user_identity ... WHERE user_id = ${userId} AND tenant_id = ${tenantId}::uuid` and `INSERT ... VALUES (..., ${tenantId}::uuid, NOW())`. Optionally map a 23505 from the (tenant_id, canonical_username) index to a 409 ConflictException instead of a 500.

## 42. [MEDIUM/CONFIRMED] backup — Restore cascade-wipe guard only counts 4 of ~12 cascading child tables — timetables, class_subjects, LMS materials and staff/HOD assignments are silently destroyed
`backend/src/backup/backup-restore.service.ts:89`
- **Mechanism:** The restore explicitly acknowledges that delete-then-recreate of academic_years/terms/subjects/departments cascade-deletes children, and guards it:

```ts
const [grades, invoices, enrollments, feeStructures] = await Promise.all([
  this.prisma.grades.count({ where: { tenant_id: tenantId } }),
  this.prisma.invoices.count({ where: { tenant_id: tenantId } }),
  this.prisma.student_enrollments.count({ where: { tenant_id: tenantId } }),
  this.prisma.fee_structures.count({ where: { tenant_id: tenantId } }),
]);
if (grades + invoices + enrollments + feeStructures > 0) { throw new BadRequestException(...) }
```

But `onDelete: Cascade` on those parents reaches far more models than the four counted
- **Failure:** A school onboarding for the coming term: subjects created, full timetable built (timetables + timetable_entries), teachers assigned (subject_assignments, staff_subject_assignments, staff_departments, hod_assignments), LMS course materials uploaded. No grades entered yet, no invoices generated yet, enrolments not yet run, fee structures not yet configured → all four counters are 0. The admin restores last week's backup to recover a mis-edited department list. The guard passes; the transaction deletes and recreates departments/academic_years/terms/subjects; PostgreSQL cascades away the entire timetable, all teacher-subject assignments, all HOD bindings (which are also authz state), all LMS mat
- **Fix:** Replace the hardcoded 4-table count with a count over EVERY model that has an `onDelete: Cascade` FK to departments/academic_years/terms/subjects (class_subjects, course_materials, exam_timetable_entries, grades, lms_assignments, subject_assignments, timetable_entries, staff_subject_assignments, department_delegations, hod_assignments, staff_departments, exam_sessions, timetables, assessments, invoices, student_enrollments, fee_structures), scoped by tenant_id, and abort listing the non-empty ones. Better: stop delete-then-recreate entirely and switch the restore to per-row `upsert` on id, which removes the cascade hazard altogether.

## 43. [MEDIUM/CONFIRMED] backup — An empty table array in the restore payload wipes that table — `[]` is truthy so deleteMany runs with nothing to recreate
`backend/src/backup/backup-restore.service.ts:175`
- **Mechanism:** Each restore block gates only on truthiness + Array.isArray:

```ts
if (backup.tables.subjects && Array.isArray(backup.tables.subjects)) {
  await tx.subjects.deleteMany({ where: { tenant_id: tenantId } });
  await tx.subjects.createMany({ data: (...).map(...) });
  restoredTables.push('subjects');
  totalRecords += backup.tables.subjects.length;
}
```

`[]` is truthy, so an empty array executes the deleteMany and then a zero-row createMany. The module's own anti-data-loss guard explicitly skips empty arrays (`rows.length > 0 && !RESTORABLE_TABLES.has(name)`), so an all-empty payload sails through every check and reports `success: true, totalRecords: 0` after destroying the tenant's departme
- **Failure:** An admin restores a backup taken from a freshly-created tenant (or any export where these four tables were empty) — or simply re-posts an export JSON whose `subjects`/`departments` arrays are empty. The service deletes every department, academic year, term and subject for the tenant, creates nothing back, and answers `{ success: true, restoredTables: ['departments','academic_years','terms','subjects'], totalRecords: 0 }`. Nothing in the response tells the admin the school's academic structure was just erased.
- **Fix:** Gate each block on `Array.isArray(x) && x.length > 0`, and/or refuse the whole restore when the computed `totalRecords` is 0 while the tenant has existing rows in those tables — the same fail-loud posture the unhandled-table guard already takes.

## 44. [MEDIUM/PLAUSIBLE] backup — Export materialises up to 1,000,000 rows per table across 14 tables in one serverless response — a mid-size school's backup OOMs instead of completing
`backend/src/backup/backup-export.service.ts:46`
- **Mechanism:** `exportTable` accumulates every page into a single in-memory array with an absolute cap of one million rows per table:

```ts
protected maxRowsPerTable = 1_000_000;
...
const rows: Array<{ id: string }> = [];
for (;;) { const page = await delegate.findMany({...}); rows.push(...page); ... }
```

and `exportData` then holds all 14 tables at once (`tables[name] = rows`) before Nest JSON-serialises the whole structure into one HTTP response. The backend runs on Vercel serverless (memory- and duration-limited). There is no streaming, no chunking, no per-request byte budget, and the endpoint is a plain `@Post('export')` with no long-running job.
- **Failure:** A 2,000-student school with a year of daily attendance has roughly 350k–400k attendance rows plus students/grades/invoices/payments. The export builds all of them as JS objects and then JSON-stringifies the lot — hundreds of MB of heap. The lambda hits its memory limit or 60s wall clock and the request dies with a 502/timeout. Because the last-backup stamp is only advanced on success, the admin sees `lastBackupAt: null` forever and simply cannot ever take a backup — the feature is unusable for exactly the tenants that most need it, with no error message explaining why.
- **Fix:** Do not return the whole dataset in one response. Either (a) paginate the export by table + cursor (`POST /backup/export?table=attendance&cursor=...`) so the client assembles the artifact, (b) stream the JSON with a `StreamableFile`/generator instead of buffering, or (c) write the artifact to storage from a background job and return a signed download URL. At minimum, enforce a real byte/row budget that fails fast with an actionable message rather than an OOM.

## 45. [MEDIUM/CONFIRMED] boarding — Bed re-allocation within the same academic year always fails — @@unique([student_id, academic_year_id]) makes a room transfer impossible
`backend/src/boarding/boarding-allocations.service.ts:84`
- **Mechanism:** `allocateBed` only pre-checks for a *currently occupied* row:

```ts
const existing = await this.prisma.bed_allocations.findFirst({
  where: { student_id: data.studentId, status: 'occupied', tenant_id: data.tenantId },
});
if (existing) throw new BadRequestException('Student already has an active bed allocation');
...
return tx.bed_allocations.create({ data: { student_id: data.studentId, dormitory_room_id: data.roomId, academic_year_id: currentYear.id, ... status: 'occupied' } });
```

but the table carries a hard DB constraint per schema.prisma (model bed_allocations): `@@unique([student_id, academic_year_id])`. `endBedAllocation` does NOT delete the row — it only sets `{ deallocation_date:
- **Failure:** Matron uses the portal (apps/portal/src/lib/api/boarding/dormitories.ts): POST /boarding/allocations/{id}/end for John in Room A (row → status 'vacated'), then POST /boarding/allocations to move John to Room B. The 'occupied' precheck passes (no occupied row), room + capacity checks pass, then `tx.bed_allocations.create` raises Prisma P2002 on `bed_allocations_student_id_academic_year_id_key`. The transaction aborts and the request errors out (mapped by HttpExceptionFilter to a generic conflict/500). Net effect: a boarder can never be moved between rooms/dormitories for the rest of the academic year, and a re-admitted student can never be re-housed — with an error message that names no actio
- **Fix:** In the `$transaction`, replace the bare `create` with an upsert on the real unique key: look up any existing row for `{ student_id, academic_year_id, tenant_id }`; if one exists and is not 'occupied', UPDATE it in place (new dormitory_room_id/dormitory_id/bed_number, allocation_date = startDate, deallocation_date = null, status = 'occupied'); if it is 'occupied', keep the current BadRequestException. Equivalent: `tx.bed_allocations.upsert({ where: { student_id_academic_year_id: { student_id, academic_year_id } }, create: {...}, update: {...} })` inside the Serializable transaction so the capacity re-count still guards the target room.

## 46. [MEDIUM/CONFIRMED] calendar-billing — Any TEACHER/HOD can rewrite any calendar event in the tenant — no object-level ownership check
`backend/src/calendar/calendar.controller.ts:79`
- **Mechanism:** `PUT /calendar/events/:id` is gated only by the coarse role list `@Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER, UserRole.HOD)` and then calls `this.calendarService.updateEvent(id, tenantId, {...})`. The service's where-clause is `{ id: eventId, tenant_id: tenantId }` (calendar-events.service.ts:167) — tenant-scoped, but with no comparison against the row's `created_by`, and no restriction to events the caller authored or to non-institutional event types. `created_by` is written on create (calendar-events.service.ts:71) and then never consulted on update. Note DELETE is deliberately narrowed to `@Roles(UserRole.ADMIN, UserRole.PRINCIPAL)` (calendar.controller.ts:101), so the up
- **Failure:** A teacher (lowest role on the write list) authenticates, calls `GET /calendar/events` (open to teachers) to enumerate every event id in the school, then `PUT /calendar/events/<term-start-event-id>` with `{"title":"Term 1","startDate":"2027-01-01","endDate":"2027-01-01","type":"custom"}`. The principal-created academic term-start / exam / holiday event — created via `POST /calendar/academic-year`, which is restricted to ADMIN/PRINCIPAL — is silently rewritten. Every parent, student and staff member reading `GET /calendar/events`, `events/upcoming` and the `.ics` export now sees the wrong exam/term dates, with no audit trail beyond a log line.
- **Fix:** Enforce object-level ownership in `CalendarController.updateEvent`: load the row first (`getEventById`) and require either an elevated role (ADMIN/PRINCIPAL) or `row.metadata.created_by === user.sub`; additionally refuse teacher/HOD edits of institutional types (`academic`, `term_start`, `term_end`, `holiday`) which only ADMIN/PRINCIPAL may create. Throw `ForbiddenException` otherwise, mirroring the DELETE gate.

## 47. [MEDIUM/CONFIRMED] calendar-billing — iCal export and conflict check silently truncate at 200 events
`backend/src/calendar/calendar-events.service.ts:106`
- **Mechanism:** `getEvents` is the single read path for the whole module and hard-caps results:

```ts
const rows = await this.prisma.calendar_events.findMany({
  where: { tenant_id: tenantId, start_date: { lte: endDate }, end_date: { gte: startDate }, ... },
  orderBy: { start_date: 'asc' },
  take: 200,
});
```

There is no cursor, no `hasMore` flag and no total count returned. `CalendarToolsController.exportToICal` feeds the caller-supplied range straight into it (`ExportCalendarQueryDto` documents a full-year range, `2026-01-01`..`2026-12-31`) and `CalendarAcademicService.checkConflicts` does the same for the conflict window — both consume the truncated array as if it were complete.
- **Failure:** A secondary school with more than 200 events in the requested window (a full academic year of terms, holidays, exams, sports fixtures, assemblies and meetings easily exceeds 200) calls `GET /calendar/export/ical?startDate=2026-01-01&endDate=2026-12-31`. The generated `.ics` silently contains only the 200 earliest events by `start_date`; everything from roughly Q3 onward is missing with an HTTP 200 and no warning, so parents/staff who subscribe to the feed never see the later half of the year. The same cap makes `POST /calendar/conflicts/check` return 'no conflict' for a genuinely double-booked slot once the window holds 200+ earlier-starting events.
- **Fix:** Paginate the read (keyset on `(start_date, id)`) and have the export loop pages until exhausted rather than issuing a single capped query; for `checkConflicts`, either page similarly or push the overlap predicate into a `count`/`findFirst` so the answer does not depend on the page cap. At minimum return an explicit `truncated: true` signal so callers cannot mistake a partial result for a complete one.

## 48. [MEDIUM/CONFIRMED] classes-timetable — POST /timetables writes client is_active=true directly, bypassing the atomic single-active transition and leaving two active timetables
`backend/src/timetable/timetable-create.helper.ts:43`
- **Mechanism:** CreateTimetableDto exposes `is_active?: boolean` ('Whether this timetable is active') and createTimetableForTenant writes it raw into the create allowlist:

```ts
const data: Prisma.timetablesUncheckedCreateInput = {
  tenant_id: tenantId,
  ...
  is_active: dto.is_active,
};
return prisma.timetables.create({ data, ... });
```

This is exactly the corruption TimetableActivationService was built to prevent on the PATCH path. Its own header comment states the invariant: "exactly one timetables row per tenant may carry is_active=true, and findActive()/timetable-stats read it via findFirst({ tenant_id, is_active: true }) with NO orderBy, so a 0-active or 2-active state yields an empty or nondete
- **Failure:** Tenant has Term-1 timetable T1 active (is_active=true). An ADMIN/PRINCIPAL creates the Term-2 timetable via `POST /timetables {"name":"Term 2","academic_year_id":...,"type":"class","effective_from":"2026-04-20","is_active":true}`. T2 is inserted with is_active=true while T1 is still true. Every subsequent read resolves the active timetable with `findFirst({ tenant_id, is_active: true })` and NO orderBy — Postgres may return either row. TimetableService.getTeacherSchedule / getClassSchedule / checkConflicts / getAvailableSlots and TimetableStudentService.getStudentSchedule all key their entry query on that id, so teachers and students get the OTHER term's timetable, or an empty week (T2 has n
- **Fix:** Never persist client is_active on create. Set `is_active: false` in the create allowlist, and if `dto.is_active === true`, run the created row through TimetableActivationService.setActive(created.id, tenantId) (the atomic `SET is_active = (id = $target) WHERE tenant_id = $tenant`) before returning — mirroring TimetableService.update -> applyUpdate. Alternatively drop is_active from CreateTimetableDto entirely and require POST /timetables/:id/activate. Add a spec asserting POST with is_active=true routes through setActive and leaves exactly one active row.

## 49. [MEDIUM/CONFIRMED] classes-timetable — updateEntry skips the R63 double-booking guard that createEntry and bulkCreateEntries both enforce
`backend/src/timetable/timetable-entries.service.ts:99`
- **Mechanism:** createEntry runs three guards before the write:

```ts
assertValidSlot(data);
await assertTimetableEntryFksInTenant(this.prisma, tenantId, [data]);
// R63: reject a teacher/class double-booking (checkConflicts was advisory-
// only; the DB @@unique doesn't cover a teacher across two sections).
await assertNoTimetableConflicts(this.prisma, tenantId, [data]);
```

bulkCreateEntries runs the same three. updateEntry runs only two — assertValidSlotForUpdate and (conditionally) assertTimetableEntryFksInTenant — then writes:

```ts
return this.prisma.timetable_entries.update({
  where: { id },
  data: { ...coerceSlotTimes(data), updated_at: new Date() },
```

assertNoTimetableConflicts is never cal
- **Failure:** Admin creates entry A: timetable T, Monday, period 1, 08:00-08:40, teacher S, section 1A (accepted). Admin creates entry B: timetable T, Monday, period 4, 10:20-11:00, teacher S, section 2B (accepted — no overlap). Admin then sends `PATCH /timetables/entries/{B} {"period_number":1,"start_time":"08:00","end_time":"08:40"}`. assertValidSlotForUpdate passes (start<end, period>=1), no FK fields are present so the FK guard is skipped, and the write commits. Teacher S is now double-booked at Monday period 1 across sections 1A and 2B — the precise state R63 was added to make impossible. The same PATCH can also move an entry onto an already-occupied slot of another class section. The bad state is th
- **Fix:** In updateEntry, after assertValidSlotForUpdate and the FK guard, build the MERGED entry (existing row overlaid with the patch fields, times coerced back to HH:MM via the slot-guard's timeToHHMM) and call `await assertNoTimetableConflicts(this.prisma, tenantId, [merged])`, excluding the row being updated (add an `excludeEntryId` option to overlapWhere so the entry does not conflict with itself). Add a spec that PATCHing an entry onto an occupied teacher slot returns 409.

## 50. [MEDIUM/CONFIRMED] clinic-medical — Medical-PII mutations are unaudited and the delete is an irreversible hard delete reachable by NURSE
`backend/src/medical-records/medical-records.controller.ts:137`
- **Mechanism:** All three modules audit READs deliberately and awaited (`auditRead(...)` on findAll/findByStudent/getEmergencyInfo/upcoming/coverage), but no create/update/delete handler in medical-records, clinic-visits or immunizations calls `auditService` at all, and `app.module.ts` registers no global audit interceptor (only `IdempotencyInterceptor` under `APP_INTERCEPTOR`). The delete is also physical, not soft:

```ts
async remove(studentId: string, tenantId: string) {
  await this.findByStudent(studentId, tenantId);
  return this.prisma.student_medical_records.deleteMany({ where: { student_id: studentId, tenant_id: tenantId } });
}
```

`student_medical_records` has no `deleted_at` column, so this is
- **Failure:** A nurse (lowest role on the gate) calls `DELETE /medical-records/student/:studentId` — accidentally, or to conceal a medication/allergy error after an adverse incident. The student's blood group, genotype, allergies, medications, conditions and insurance data are permanently destroyed. Because no mutation audit row is written, the audit log shows only that people READ the record; there is no evidence of who deleted it or what it contained, and no soft-delete row to restore from. The same blind spot covers `PATCH /medical-records/student/:studentId` (silently altering an allergy) and clinic-visit create/update/delete.
- **Fix:** Write an awaited `auditService.logAwait` entry (with before/after for the encrypted-field names, not values) on create/update/delete in all three controllers, mirroring the existing `auditRead` pattern. Add a `deleted_at` column to `student_medical_records` via migration and convert `remove` to a tenant-scoped soft delete with a `deleted_at: null` filter on every read, and restrict the delete route to ADMIN/PRINCIPAL.

## 51. [MEDIUM/CONFIRMED] communication — Bulk SMS to multiple classes/grades sends duplicate billable messages to guardians with siblings
`backend/src/communication/sms/sms.service.ts:46`
- **Mechanism:** `sendBulkSms` concatenates the per-id resolutions with no cross-id de-duplication:

```ts
case 'class':
  for (const id of filterIds ?? []) {
    recipientList.push(
      ...(await this.recipients.getClassParentPhones(tenantId, id)),
    );
  }
  break;
```

`SmsRecipientsService.resolveGuardianPhones` de-dupes by phone only WITHIN one call (`Array.from(new Map(filtered.map((r) => [r.phone, r])).values())`), so a guardian reachable through two different selected classes/grades appears twice in `recipientList`. `SmsSenderService.sendSms` then loops `for (const recipient of recipients)` and issues one paid Africa's Talking call per entry, plus one `entitlements.incrementUsage(tenantId, 'sms_s
- **Failure:** An admin sends an emergency bulk SMS with `recipientType: 'class'` and `filterIds: [<Grade 5A>, <Grade 5B>]` (the portal multi-select allows up to 200 ids). A parent with one child in 5A and another in 5B receives the identical SMS twice; a school-wide selection of 12 classes gives a parent of 3 children 3 copies. The tenant is billed and metered for every duplicate, and the reported `{ sent }` count overstates the real audience.
- **Fix:** De-duplicate once after the fan-out loop, before dispatch: `recipientList = Array.from(new Map(recipientList.map((r) => [r.phone, r])).values());` (apply to the `class` and `grade_level` branches, or unconditionally before `this.sender.sendSms(...)`).

## 52. [MEDIUM/CONFIRMED] counseling-disciplinary — Generic hearing PATCH bypasses the is_final compare-and-set, silently overwriting a finalized disciplinary ruling
`backend/src/disciplinary/disciplinary-hearings.service.ts:98`
- **Mechanism:** recordHearingOutcome() enforces finality atomically — `updateMany({ where: { id, tenant_id, is_final: { not: true } }, data: { decision, decision_rationale, is_final: true } })` with a 409 `ConflictException('Hearing outcome has already been finalized')` when count===0. But `updateHearing()` writes the same columns with no state guard at all:

```ts
const hearing = await this.prisma.disciplinary_hearings.findFirst({ where: { id, tenant_id: tenantId } });
if (!hearing) throw new NotFoundException('Hearing not found');
return this.prisma.disciplinary_hearings.update({ where: { id }, data: { ...data, updated_at: new Date() } });
```

and UpdateHearingDto deliberately exposes the very fields the
- **Failure:** A panel finalizes a hearing: POST /disciplinary/hearings/{id}/outcome {decision:'expelled', notes:'...'} → is_final=true. Later (retry, dispute, or a principal covering for a family) PATCH /disciplinary/hearings/{id} {"decision":"warning","decision_rationale":"reduced"} returns 200 and rewrites the record in place — no 409, no is_final reset, no audit row. The original expulsion ruling, a legal record a school must be able to defend at appeal, is irrecoverably lost. A second POST to /outcome correctly 409s, so the only route that is safe is the one an attacker/careless user would not use.
- **Fix:** Apply the sanction pattern to hearings: in updateHearing(), after the tenant-scoped findFirst, reject any attempt to change `decision`/`decision_rationale` (or set them via the generic PATCH at all) when `hearing.is_final === true` — e.g. a `assertHearingNotFinalized(hearing.is_final, data)` helper throwing BadRequest/Conflict, mirroring disciplinary-sanction-update.helper.ts. Non-decision edits (venue, panel_members, hearing_date) may stay allowed. Add a spec locking that a finalized hearing 409s on the generic PATCH.

## 53. [MEDIUM/CONFIRMED] counseling-disciplinary — Generic counseling-session PATCH sets status freely, bypassing the terminal-status compare-and-set in the actions service
`backend/src/counseling/counseling-sessions.service.ts:144`
- **Mechanism:** CounselingSessionActionsService documents and enforces a terminal state machine:

```ts
const NON_TERMINAL_STATUSES = ['scheduled', 'in_progress'] as const;
// ...updateMany({ where: { id, tenant_id, status: { in: [...allowedPriorStatuses] } } })
if (count === 0) throw new ConflictException(`Session is already ${current?.status ?? 'in a terminal state'}`);
```

but CounselingSessionsService.update() writes the same column with no guard:

```ts
set('status', dto.status);
// ...
const row = await this.prisma.counseling_sessions.update({ where: { id }, data });
```

and UpdateCounselingSessionDto is `PartialType(CreateCounselingSessionDto)`, whose `status` is a free `@IsString()`. PATCH /counse
- **Failure:** A counselor cancels a session (POST /counseling/sessions/{id}/cancel → status='cancelled'; a subsequent /complete correctly 409s "Session is already cancelled"). They then PATCH /counseling/sessions/{id} {"status":"completed"} and get 200 — the session is now recorded as delivered care that never happened, and it flows into getStatistics()'s completedSessions KPI and the safeguarding record. The same route reopens a completed session to 'scheduled', resurrecting it in upcomingForCounselor().
- **Fix:** Route status changes through the guarded path: either drop `status` from UpdateCounselingSessionDto (PartialType(OmitType(CreateCounselingSessionDto, ['status']))) so lifecycle changes must use complete/cancel, or validate in update() that a transition out of a terminal status ('completed'/'cancelled') is refused, mirroring assertSanctionNotReopened.

## 54. [MEDIUM/CONFIRMED] counseling-disciplinary — Any teacher can re-complete an arbitrary discipline action and overwrite its notes, with no ownership or terminal guard
`backend/src/disciplinary/disciplinary-incidents.service.ts:170`
- **Mechanism:** POST /disciplinary/actions/:id/complete is `@Roles(ADMIN, PRINCIPAL, TEACHER)` while the generic PATCH /disciplinary/actions/:id is `@Roles(ADMIN, PRINCIPAL)`. The service does a tenant-only lookup and then an unconditional update:

```ts
const action = await this.prisma.discipline_actions.findFirst({ where: { id, tenant_id: tenantId } });
if (!action) throw new NotFoundException('Action not found');
// ...
return this.prisma.discipline_actions.update({
  where: { id },
  data: { completed: true, completion_date: completionDate, notes },
});
```

There is no check that the caller is the `assigned_by` user (or teaches the student), and no `completed: false` precondition — unlike completeSanct
- **Failure:** Teacher T obtains any discipline_action id in the tenant (they are returned in bulk by GET /disciplinary/incidents, which teachers may call — `include: { discipline_actions: true }`). T POSTs /disciplinary/actions/{id}/complete {"notes":"served in full"} for an action assigned by the principal to a different class's student. The row flips to completed with today's date and the principal's original completion notes are overwritten, with no 409 and no audit record — a detention/suspension is marked served that never was, and the evidence of the original entry is gone.
- **Fix:** Make completeAction an atomic status-scoped CAS like completeSanction: `updateMany({ where: { id, tenant_id, completed: { not: true } }, data: {...} })` → 409 when count===0. Append rather than replace notes (or only set notes when currently null), and add an object-level check that the caller is `assigned_by` (or holds ADMIN/PRINCIPAL) before allowing a TEACHER to complete an action they were not assigned.

## 55. [MEDIUM/PLAUSIBLE] edge-auth-onboarding — bulk-create-users pre-creates the auth account, so its own invitation link is permanently un-acceptable (409) — every bulk-invited user is stranded
`supabase/functions/bulk-create-users/index.ts:363`
- **Mechanism:** When `send_invitation_email: true`, the function first creates the auth account with a temp password that is never delivered anywhere:

```ts
const tempPassword = generateSecurePassword();
const { data: authData, error: authError } = await supabase.auth.admin.createUser({
  email: userRecord.email,
  password: tempPassword,
  email_confirm: !send_invitation_email, // line 190
  ...
});
```
and only afterwards mints an invitation and emails ONLY the link (line 363+):
```ts
const token = crypto.randomUUID() + crypto.randomUUID().replace(/-/g, "");
await supabase.from("user_invitations").insert({ ... token, status: "pending" ... });
... invitation_url: `${frontendUrl}/accept-invitation?token=${
- **Failure:** An admin bulk-creates 200 staff/students with `send_invitation_email: true`. All 200 accounts are created (results.created = 200, no errors, no email_warnings). All 200 invitees receive the accept-invitation link. Every single one of them clicks it, sets a password, and gets HTTP 409 "This email already has an account" — deterministically, not intermittently. None of them can ever accept, and none of them can log in either (unconfirmed account, unknown password). Onboarding for the entire batch is dead with the admin dashboard reporting 100% success.
- **Fix:** Do not pre-create the auth account on the invitation path. When `send_invitation_email` is true, create ONLY the `user_invitations` row (as create-bulk-invitations does) and let accept-invitation create the auth user with the password the invitee chooses. If a pre-created account is required for the students/profiles rows, then deliver the credential: either include `temp_password: tempPassword` in the invitation `metadata` and have accept-invitation use it as the password-proof, or skip the invitation entirely and send a Supabase password-set/recovery link instead.

## 56. [MEDIUM/CONFIRMED] edge-auth-onboarding — email_otps insert result is unchecked — a failed insert still emails the OTP and returns success, locking the user out of verification
`supabase/functions/send-email-otp/index.ts:89`
- **Mechanism:** supabase-js resolves with `{ error }` and never throws, but the insert's error is discarded — only `data` is destructured:

```ts
const { data: otpRow } = await supabase
  .from("email_otps")
  .insert({
    email: normalizedEmail,
    otp: otpHash,
    expires_at: expiresAt.toISOString(),
  })
  .select("id")
  .single();
```
If the insert fails (transient connection error, constraint/NOT-NULL change, PostgREST schema-cache miss), `otpRow` is `null` and execution falls straight through to the `send-email` invoke, which succeeds. The handler then returns `{ success: true, message: "OTP sent" }`. Contrast the immediately-following rollback block, which DOES treat `otpRow` as possibly-null (`i
- **Failure:** A transient failure on the `email_otps` insert. The user receives a real 6-digit code by email and the client shows "OTP sent". verify-email-otp then queries `email_otps` for `email = ... AND otp = <hash> AND used = false`, finds no row, and returns 400 "Invalid or expired OTP" — AND records a `login_attempts` failure row. After 5 such attempts the user is rate-limited out of the verify path entirely, having done nothing wrong, and re-requesting a code repeats the same silent failure while burning the 5-per-15-minutes send budget.
- **Fix:** Destructure and check the insert error: `const { data: otpRow, error: otpInsertError } = await ...`; if `otpInsertError || !otpRow?.id`, return 500 before invoking send-email, so no code is ever emailed that verify-email-otp cannot match.

## 57. [MEDIUM/CONFIRMED] enrollments-academic — Report cards silently render with a wrong/absent term instead of 404 when termId is stale or belongs to another tenant
`backend/src/academic/report-cards/report-cards.service.ts:46`
- **Mechanism:** `const term = (await this.prisma.terms.findFirst({ where: { id: termId, tenant_id: tenantId }, include: { academic_years: true } })) as TermRecord;` — the result is cast to TermRecord (which permits null) and NEVER null-checked, unlike the student lookup two lines above which throws NotFoundException. Downstream, `attendanceWhere(studentIds, tenantId, term)` drops its whole date predicate when `term` is null (`...(term?.start_date || term?.end_date ? {...} : {})`), and `buildCardData` falls back to `term?.name || 'Term 1'` and `term?.academic_years?.name || new Date().getFullYear().toString()`. Both the single and bulk paths (line 114) have the same hole.
- **Failure:** An admin (or the portal, using a term id cached from a previous session, a deleted term, or a term id copied from another school) calls GET report-card generation with a termId that no longer resolves within the tenant. Instead of a 404, the backend emits a signed, printable PDF headed 'Term 1' and the CURRENT calendar year, containing zero grades (grades are still filtered by assessments.term_id) and LIFETIME attendance totals (present/absent counted across the student's entire history because the date window was dropped). The bulk path does this for an entire class at once. These PDFs are handed to parents as official records.
- **Fix:** Throw `new NotFoundException('Term not found')` when the terms.findFirst returns null in both generateReportCard and generateBulkReportCards, exactly as the students lookup does.

## 58. [MEDIUM/CONFIRMED] export-import — PDF export renders a legitimate score of 0 as an empty cell (falsy-coalescing on cell values)
`backend/src/export/export-formats.service.ts:82`
- **Mechanism:** `exportToPDF` coalesces every cell with `||`:
```ts
body: data.map((row) => columns.map((c) => row[c.dataKey] || '')),
```
`0` is falsy, so a numeric zero is replaced by the empty string. The grades path feeds numbers straight in — `score: Number(g.marks_obtained) || 0` (export-grades.controller.ts:117) — and `marks_obtained` is a non-nullable `Decimal @db.Decimal(6, 2)` on `model grades`, so a genuine zero mark is a normal, common value (absent/failed assessment). The CSV and Excel paths do not have this bug (`escapeCSV` explicitly handles `typeof value === 'number'`), so the same export renders differently per format.
- **Failure:** A student scored 0 on a mid-term assessment. GET /export/grades/pdf?studentId=<id> produces a grade report whose Score cell for that subject is blank rather than '0'. A parent or ministry reviewer reads the blank as 'not yet assessed' instead of a zero mark, and the PDF disagrees with the CSV/Excel export of the same data.
- **Fix:** Replace the falsy coalesce with a null/undefined check: `const v = row[c.dataKey]; return v === null || v === undefined ? '' : String(v);` (mirroring the handling already in `escapeCSV`).

## 59. [MEDIUM/CONFIRMED] financial-legacy — Fee-structure idempotency key omits amount and has no recency window — a legitimate new fee silently returns the stale old row
`backend/src/financial/fee-structure-dedup.helper.ts:19`
- **Mechanism:** `findExistingFeeStructure` dedups on `{ tenant_id, academic_year_id, name, category, grade_level_id, is_active: true, deleted_at: null }`. Unlike the sibling invoice guard (`findExistingInvoice`, which includes `total_amount` AND `created_at: { gte: now - 10min }`), this key includes neither the amount nor any time window, and `FinancialFeesService.createFeeStructure` does `const existing = await findExistingFeeStructure(...); if (existing) return existing;`
- **Failure:** A school raises tuition. The bursar POSTs /financial/fee-structures with the same `name` ("Term 1 Tuition"), same `category`, same grade, same academic year, but `amount: 60000` (old row is 50000, created months ago). The dedup matches the months-old row, the create never runs, and the API returns 201 with the OLD 50,000 structure. The UI shows success; every invoice generated from that structure bills the old amount — silent systemic under-billing with no error anywhere.
- **Fix:** Add `amount` to the dedup key and bound it with a recency window (mirror `INVOICE_CREATE_DEDUP_WINDOW_MS` in invoice-create.helper.ts), so only a genuine short-window replay of an identical fee dedups while a real re-price creates a new structure.

## 60. [MEDIUM/CONFIRMED] gdpr-consents — Self-service erasure is @SkipRoles and executes irreversible hard DELETEs immediately — any student/parent account can destroy statutorily-retained school records with no approval or grace period
`backend/src/gdpr/gdpr-me.controller.ts:60`
- **Mechanism:** ```ts
@Post('data-erasure')
@SkipRoles()
async requestMyDataErasure(...) {
  return this.gdprService.requestDataErasure(userId, dto.reason ?? null, tenantId);
}
```

There is no role gate, no approval workflow, no re-authentication, no rate limit, and no soft/pending state — the same synchronous routine the admin endpoint uses runs inline and performs true `deleteMany` (not soft-delete) on `attendance_entries`, `student_medical_records`, `clinic_visits`, `immunization_records`, and `notifications`, plus soft-deletes `grades` and forces `student_enrollments.status = 'withdrawn'`. The subject is resolved by `students.profile_id = userId`, so a student with a portal/app login is the subject of 
- **Failure:** A student logs into the app and POSTs `/gdpr/me/data-erasure` (one call, no confirmation token). Their entire attendance history, clinic visits, immunization records and encrypted medical records are permanently deleted, grades are soft-deleted out of transcripts, enrolments flip to `withdrawn`, and their profile is anonymized to `ERASED_*` — locking them out. Nothing is recoverable and no staff member approved it. GDPR Art. 17(3)(b)/(e) exempts exactly this data (legal obligation / public-interest education records) from the erasure right, so the endpoint over-complies destructively.
- **Fix:** Split subject-initiated erasure into a request, not an execution: write a pending `data_erasure_requests` row (status `pending`, `execute_after = now + 30d`), return that to the caller so the UI's 30-day/cancellable promise is true, and require an admin/DPO approval or the scheduled job to invoke `GdprErasureService`. Additionally exclude legally-retained categories (attendance, grades, enrolment) from subject-initiated erasure and prefer anonymization over `deleteMany`.

## 61. [MEDIUM/CONFIRMED] grades — Parent/student grade reads return unverified, unreleased grades
`backend/src/grades/grades-reads.service.ts:81`
- **Mechanism:** `findByStudent` (backing `GET /grades/student/:studentId`, `@Roles(... UserRole.PARENT, UserRole.STUDENT)` with only `ParentChildGuard` for linkage) builds `where = { student_id, tenant_id, deleted_at: null }` plus an optional `term_id` — there is no `verified_at: { not: null }` predicate and no `assessments: { is_published: true }` filter. The same is true of `findAll`. The module's whole release workflow (`GradesAssessmentsWorkflowService.transition` setting `is_published` on verified/released, `POST /grades/assessments/:id/release`) exists to gate visibility, but no read path consults it, so the `include: { assessments: ... }` payload hands provisional marks straight to the client.
- **Failure:** A teacher enters draft marks for an end-of-term exam on Monday; the HOD has not verified and the exam officer has not released. A parent (correctly linked to the child, so ParentChildGuard passes) calls GET /grades/student/<childId> from the Flutter app and receives the full unverified marks, including rows the teacher subsequently corrects downward or that the HOD rejects back to draft. The school's grade-release control is bypassed for anyone hitting the API directly.
- **Fix:** Add a visibility predicate to the parent/student read paths: when the caller's roles are parent/student-only (same ROLE_HIERARCHY >= 80 test already used in GradesReadController.findAll), append `verified_at: { not: null }` (or `assessments: { is_published: true }`, matching whichever field the release workflow is authoritative on) to the `where` in `findByStudent`/`findAll`, and apply the same gate to the student report/stats/transcript services so all learner-facing reads agree.

## 62. [MEDIUM/CONFIRMED] hod-departments — `findActiveDelegations` ignores `end_date`, so time-expired delegations are still returned (and counted) as active
`backend/src/hod/hod.service.ts:87`
- **Mechanism:** The "active" delegation read filters on the flag only:

  `where: { department_id: departmentId, tenant_id: tenantId, is_active: true }`

`department_delegations.end_date` is `DateTime? @db.Timestamptz(6)` (schema.prisma:1719) and nothing ever flips `is_active` when that timestamp passes — only the explicit `revokeDelegation` path sets `is_active: false` (hod.service.ts:152-156). The correct predicate already exists elsewhere in scope: departments.service.ts:180-187 counts delegations with `is_active: true, OR: [{ end_date: null }, { end_date: { gt: new Date() } }]`. hod-grades.service.ts:177-183 (`activeDelegations`) has the same flag-only defect.
- **Failure:** A HOD delegates approval duties to a colleague for a two-week leave (`end_date` = 2 weeks out). Three months later, GET /hod/department/:id/delegations/active still lists that delegation as active and GET /hod/department/:id/stats still counts it, while GET /departments/:id/stats reports 0 — the two screens contradict each other and the HOD believes a lapsed delegation is still in force (and, because `createDelegationIdempotent` dedups on `is_active: true` alone, re-issuing the same delegate/department pair returns the stale expired row instead of creating a fresh window).
- **Fix:** Add the expiry clause to both `findActiveDelegations` (hod.service.ts:83-90) and the `activeDelegations` count (hod-grades.service.ts:177-183): `is_active: true, OR: [{ end_date: null }, { end_date: { gt: new Date() } }]`, matching departments.service.ts:185. Apply the same predicate to the dedup lookup in `createDelegationIdempotent` (hod-headship.ts:194-201) so an expired row is not returned in place of a new delegation.

## 63. [MEDIUM/PLAUSIBLE] institution — recordCareerInterest falls back to the auth id as students.id, then swallows the FK violation and returns HTTP 200
`backend/src/institution/services/jss-assessments.service.ts:177`
- **Mechanism:** `RecordCareerInterestDto.student_id` is `@IsOptional()`, and the service does:

```ts
const studentId = data.student_id || userId;   // line 177
try {
  await this.prisma.$executeRaw`
    INSERT INTO student_career_interests (tenant_id, student_id, career_field, notes, created_at)
    VALUES (${profile.tenant_id}, ${studentId}, ${data.interest}, ${data.notes || null}, NOW())
    ON CONFLICT (student_id, career_field) DO UPDATE SET ...`;
  return { success: true };
} catch {
  return { success: false, message: 'Career interests table not available' };
}
```

`userId` is `req.user.sub` — a `profiles.id`, NOT a `students.id`. The column is a hard FK: `supabase/migrations/20260117000000_baseline
- **Failure:** A JSS student (route `POST /institution/jss/career-interests`, `@Roles(UserRole.STUDENT, UserRole.TEACHER)`) taps "Save" on their career-interest card. The client sends `{ interest: 'Engineering', notes: '...' }` with no `student_id` (the natural self-serve payload — the field is optional). Postgres rejects the row with a foreign-key violation because `students.id != profiles.id`; the bare catch returns HTTP 200 `{success:false, message:'Career interests table not available'}`. The interest is never persisted, `GET /institution/jss/career-interests` keeps returning nothing for that student, and no error is logged or surfaced. The same catch also masks genuine failures (constraint, connection
- **Fix:** Replace `data.student_id || userId` with the module's own resolver — `resolveOwnedStudentId(this.prisma, userId, profile.tenant_id, data.student_id)` (as `joinClub`/`leaveClub` do), which maps the caller to their real `students.id` and 404s when there is none. Then narrow the catch: rethrow anything that is not a genuine "relation does not exist" (42P01) so FK/constraint failures surface as a real 4xx/5xx instead of a 200 with `success:false`.

## 64. [MEDIUM/CONFIRMED] institution — A removed prefect can never be reinstated: removePrefect deactivates the row but appointPrefect always creates, colliding with @@unique([academic_year_id, student_id, position])
`backend/src/institution/services/secondary-prefect.service.ts:121`
- **Mechanism:** `removePrefect` does a soft deactivation — the row stays:

```ts
return this.prisma.prefect_board.update({
  where: { id },
  data: { is_active: false, end_date: endDate },
});
```

but `appointPrefect` has no upsert/reactivate branch and no dedup:

```ts
return this.prisma.prefect_board.create({
  data: { tenant_id: tenantId, student_id: data.student_id, position: data.position,
          academic_year_id: activeYear.id, is_active: true, appointed_by: userId, ... },
});
```

The schema (`prisma/schema.prisma`, model `prefect_board`) declares `@@unique([academic_year_id, student_id, position])`. Because the deactivated row keeps the same `(academic_year_id, student_id, position)` triple, the
- **Failure:** A deputy principal suspends the Head Boy for a term via `DELETE /institution/secondary/prefect-board/:id` (row goes `is_active: false`). The board UI now shows the position vacant. Two weeks later she reinstates him: `POST /institution/secondary/prefect-board` with the same `student_id` and `position: 'Head Boy'`. `activeYear.id` is unchanged (same academic year), so Prisma raises P2002 and the request fails with a conflict/500 while the UI shows no prefect in the role. There is no API path to flip `is_active` back to true, so the position stays permanently unfillable by that student for the rest of the academic year.
- **Fix:** Make `appointPrefect` idempotent against the declared unique key: look up `prefect_board.findFirst({ where: { tenant_id, academic_year_id: activeYear.id, student_id, position } })` first; if a row exists, `update` it back to `{ is_active: true, end_date: null, appointed_by: userId, appointed_date }` and return it; otherwise `create`. Wrap the create in the same P2002 → `ConflictException` guard used in `secondary-subject-combination.service.ts:150` to close the concurrent-appoint race.

## 65. [MEDIUM/PLAUSIBLE] integrations-ai — Two incompatible encryption envelopes write the same integration_settings.config_encrypted column — SMTP/SSO credentials silently unreadable, then silently destroyed
`backend/src/integrations/integrations-credentials.service.ts:145`
- **Mechanism:** `integration_settings.config_encrypted` has two independent writers that use *different, mutually unparseable* ciphertext formats:

1. Integrations module — `IntegrationsCredentialsService.encrypt()` produces **colon-delimited hex**:
```ts
return [ iv.toString('hex'), authTag.toString('hex'), encrypted.toString('hex') ].join(':');
```
and `decrypt()` parses it as `text.split(':')`.

2. Settings module — `SettingsIntegrationsExtService.persist()` (backend/src/settings/settings-integrations-ext.service.ts:106) writes rows on the SAME table with `EncryptionService.encrypt()`, which produces **base64(IV||authTag||ct)**:
```ts
const combined = Buffer.concat([iv, authTag, encrypted]);
return combi
- **Failure:** Path A (feature silently broken): a school admin configures SMTP under Portal → Settings → Email. `upsertEmailSettings` stores a base64 blob in the tenant's `integration_type='email'` row. The admin then clicks "Test connection" on the Integrations page: `POST /integrations/test/email` with no body credentials → `IntegrationsTestService.testConnection` calls `getCredentials(tenantId,'email',provider)` → `decrypt()` splits the base64 string on ':' (no colons), falls into the legacy 2-segment CBC branch, `Buffer.from(base64, 'hex')` yields garbage/throws, the catch returns `null`, and the admin gets `400 "No credentials provided or found"` for credentials they just saved.

Path B (silent crede
- **Fix:** Make one envelope canonical for `integration_settings.config_encrypted`. Simplest: delete the bespoke `encrypt`/`decrypt` in `IntegrationsCredentialsService` and inject the shared `EncryptionService` (already the project's standard, already handles legacy-key fallback), adding a one-time compatibility branch in `EncryptionService.decrypt` for the legacy `hex:hex:hex` shape so existing integrations-module rows still read and re-encrypt on next save. Additionally: (a) make `SettingsIntegrationsExtService.row()` filter on `provider` (or add a deterministic `orderBy`) so it cannot latch onto an unrelated row for the same type, and (b) stop swallowing decrypt failures into `null`/`{}` — distingui

## 66. [MEDIUM/CONFIRMED] integrations-ai — AI feature toggle and daily spend cap are skipped entirely for any caller whose profile has no tenant_id — unmetered paid Anthropic calls
`backend/src/ai/ai-settings.store.ts:63`
- **Mechanism:** `assertAllowed` short-circuits before any gating when the tenant string is empty:
```ts
async assertAllowed(tenantId: string, feature: AiFeatureToggle): Promise<void> {
  if (!tenantId) return;
```
and `recordInvocation` does the same (`if (!tenantId) return;`), so nothing is metered either.

Every AI controller handler passes the JWT tenant with an empty-string fallback:
```ts
return this.aiService.suggestMessage(req.user?.tenant_id ?? '', ...);
```
`SupabaseStrategy.validate` sets `tenant_id = profile?.tenant_id ?? null` (backend/src/auth/supabase.strategy.ts:103) — null is a normal, reachable state, not an error path; the strategy only fails closed when the profile *lookup* throws.

Cruci
- **Failure:** A user whose `profiles.tenant_id` is NULL (mid-onboarding account, a user moved between tenants, or a staff row created without a tenant — this state has already been observed in this project) but who holds a `user_roles` row with `teacher` in some tenant calls `POST /ai/generate-homework`. `RolesGuard` passes (unscoped role lookup), `assertAllowed('', 'homework_generation_enabled')` returns immediately, the paid `claude-haiku-4-5` call runs, and `recordInvocation('')` writes nothing. The tenant's `daily_limit` (default 100) and any explicit `homework_generation_enabled: false` are both bypassed, and the calls are invisible to `resource_usage_logs`. At the 20/min throttle ceiling this is up 
- **Fix:** Fail closed instead of open: in `AiController`, reject when `req.user?.tenant_id` is absent (`throw new ForbiddenException({ code: 'NO_TENANT_CONTEXT' })`) rather than passing `''`, and change `assertAllowed`/`recordInvocation` to treat a falsy tenantId as a hard error rather than an early `return` — an unattributable paid invocation should never proceed. (The genuinely tenant-less caller, e.g. platform admin, is not in the `@Roles` list for these endpoints, so nothing legitimate regresses.)

## 67. [MEDIUM/CONFIRMED] lab-itsupport — deleteEquipment hard-deletes and silently cascades away the equipment's entire maintenance + cost history
`backend/src/lab/lab.service.ts:84`
- **Mechanism:** ```ts
async deleteEquipment(id: string, tenantId: string) {
  await this.findEquipmentById(id, tenantId);
  return this.prisma.lab_equipment.deleteMany({ where: { id, tenant_id: tenantId } });
}
```
`lab_equipment` has no `deleted_at` column, so this is a physical DELETE. `lab_maintenance` declares `lab_equipment lab_equipment @relation(fields: [equipment_id], references: [id], onDelete: Cascade)` in backend/prisma/schema.prisma, so the DB removes every maintenance row for that asset — including `cost Decimal @db.Decimal(10,2)`, `performed_by` and `completed_at`. Nothing warns the caller, and the response is a `deleteMany` count that says nothing about the collateral rows. Reachable by any A
- **Failure:** An admin cleans up the asset register at year-end and deletes a decommissioned centrifuge. Every `lab_maintenance` row for it — three years of servicing dates and repair costs already reported in the lab spend figures — is cascade-deleted in the same statement. `GET /lab/maintenance` and the maintenance-cost totals retroactively change, with no soft-delete row and no audit record to reconstruct from. The rest of the platform (students, enrolments, boarding, transport) deliberately soft-deletes precisely to preserve this kind of history.
- **Fix:** Either (a) add `deleted_at DateTime?` to `lab_equipment` via a migration and convert `deleteEquipment` to an `updateMany({ where: { id, tenant_id }, data: { deleted_at: new Date() } })`, adding `deleted_at: null` to `findAllEquipment`/`findEquipmentById`/`getStats` — matching the boarding/transport roster pattern; or (b) if hard delete must stay, block it when maintenance history exists (`count` first → 409 "Retire this equipment instead; N maintenance records reference it") and change the FK to `onDelete: Restrict` so the DB enforces it.

## 68. [MEDIUM/CONFIRMED] library — Reservation object-level authz fails OPEN for STUDENT callers with no live `students` row — cancel/create any classmate's reservation
`backend/src/library/library-circulation.service.ts:102`
- **Mechanism:** `resolveCallerStudentId()` derives "is the caller a student" from the *existence* of a `students` row rather than from the caller's role:

```ts
const student = await this.prisma.students.findFirst({
  where: { profile_id: userId, tenant_id: tenantId, deleted_at: null },
  select: { id: true },
});
return student?.id ?? null;
```

and both write paths treat `null` as "caller is staff, skip ownership":

```ts
// cancelReservation
const callerStudentId = await this.resolveCallerStudentId(userId, tenantId);
if (callerStudentId && reservation.student_id !== callerStudentId) {
  throw new NotFoundException('Reservation not found');
}
return this.prisma.library_reservations.update({ where: { id: r
- **Failure:** Student A's `students` row was imported by the admin with `profile_id` still NULL (or A was withdrawn, so `deleted_at` is set), but A's Supabase account still carries the STUDENT role. A calls `DELETE /library/reservations/<uuid>` with a reservation UUID belonging to classmate B (UUIDs are enumerable from any prior reservation response). `resolveCallerStudentId` returns null, the `if (callerStudentId && ...)` ownership check is skipped entirely, and B's active reservation is set to `cancelled` — B loses their place in the queue with no audit trail. The same account can call `POST /library/reservations` with `studentId` = any in-tenant student id and book reservations in a classmate's name.
- **Fix:** Decide staff-vs-student from the caller's ROLE (the `userRoles` already attached by RolesGuard), not from row existence, and fail CLOSED: if the caller's roles are student-only, require a resolved `callerStudentId` and throw Forbidden when none is found, instead of falling through to the client-supplied `data.studentId` / skipping the ownership comparison. Alternatively drop the `deleted_at: null` / nullable-`profile_id` dependence by resolving through `profiles` and treating an unresolvable student caller as unauthorized.

## 69. [MEDIUM/CONFIRMED] library — Overdue fines for STAFF borrowers are stamped on the loan but never materialised as a `library_fines` row — uncollectible and invisible
`backend/src/library/library-borrowings.service.ts:144`
- **Mechanism:** `returnBook` computes the fine and unconditionally writes it onto the borrowing:

```ts
const transitioned = await tx.library_borrowings.updateMany({
  where: { id: borrowingId, tenant_id: tenantId, returned_date: null },
  data: { returned_date: returnedDate, fine_amount: fine > 0 ? fine : null },
});
...
if (fine > 0 && borrowing.borrower_type === 'student') {
  await tx.library_fines.create({ ... });
}
```

The `library_fines` row is created ONLY for `borrower_type === 'student'`. `library_fines.student_id` is a NOT-NULL FK to `students`, so a staff fine has nowhere to live. Every downstream money surface reads `library_fines`, not `library_borrowings.fine_amount`: `findFines()` (GET /lib
- **Failure:** A teacher borrows a book (`borrowerType: 'staff'`, an explicitly supported enum value in `BorrowBookDto`) and returns it 10 days late. `returnBook` writes `fine_amount = 500` onto the borrowing row and returns `{ fineAmount: 500 }` to the librarian's screen, so the librarian believes a 500 fine was raised. No `library_fines` row exists: the fine never appears in the Fines tab, is excluded from the library stats' pending-fine total, cannot be paid or waived through any endpoint, and does not block a later book delete. The revenue is silently unrecoverable and the two surfaces disagree about whether money is owed.
- **Fix:** Either (a) make the staff case explicit and safe — do not stamp `fine_amount` on the borrowing when no fine record can be created, so the API response and the fines ledger agree; or (b) support staff fines properly by adding a nullable `staff_id` to `library_fines` (mirroring `library_reservations`, which already carries both `student_id` and `staff_id`) and creating the row for both borrower types, so `findFines`/`payFine`/`waiveFine`/stats see it.

## 70. [MEDIUM/CONFIRMED] library — Hard-deleting a book cascade-wipes PAID/WAIVED fine records and the entire loan history — financial audit trail destroyed silently
`backend/src/library/library-delete-guard.ts:41`
- **Mechanism:** The delete guard blocks only *open* obligations:

```ts
prisma.library_fines.count({
  where: { tenant_id: tenantId, status: 'pending', library_borrowings: { book_id: bookId } },
}),
```

but `deleteBook` then issues a real hard delete (`this.prisma.library_books.deleteMany({ where: { id, tenant_id: tenantId } })`), and the schema chains two cascades: `library_borrowings.book_id -> library_books.id (onDelete: Cascade)` and `library_fines.borrowing_id -> library_borrowings.id (onDelete: Cascade)`. Fines with `status = 'paid'` or `'waived'` are therefore cascade-deleted along with every borrowing for that book. Paid fines are *collected revenue* records and waived fines are *authorised write-o
- **Failure:** A librarian retires a worn-out textbook via `DELETE /library/books/:id`. All copies are back on the shelf and every overdue fine on it was already collected (status='paid'), so the guard's counts are 0 and the delete proceeds. Postgres cascades away every borrowing row for that book and, transitively, every paid/waived fine attached to them. `GET /library/fines?status=paid` and any revenue reconciliation permanently lose those payments; the `waived_by` accountability trail for write-offs is erased. There is no soft-delete and no backup path — the rows are gone.
- **Fix:** Count NON-pending fines too (`status: { in: ['paid','waived'] }`) and refuse the hard delete when any fine — of any status — references the book, steering the librarian to `is_active = false` instead. Better: drop hard delete for `library_books` entirely and make `deleteBook` set `is_active = false` (the column `findAllBooks` already treats as the soft-disable path), preserving the loan and fine ledgers.

## 71. [MEDIUM/CONFIRMED] lms — GET /lms/materials returns every student-visible material in the tenant with no class-enrolment gate
`backend/src/lms/lms-reads.service.ts:84`
- **Mechanism:** `LmsReadsService.listMaterials` gates only on visibility:

```ts
const where: Prisma.course_materialsWhereInput = { tenant_id: tenantId };
if (filter.courseId) where.course_id = filter.courseId;
...
if (!this.isStaff(roles)) where.visibility = { in: STUDENT_VISIBLE };
const rows = await this.prisma.course_materials.findMany({ where, ..., take: 1000 });
```

The sibling service serving the same table (`lms-materials-query.service.ts`) treats enrolment as a hard requirement for non-staff: `allowedClassIds = await this.getEnrolledClassIds(...); where.class_id = { in: allowedClassIds };` and returns `[]` when the student requests a class they are not enrolled in. `READ_ROLES` on this controller 
- **Failure:** A student (or parent) in Class A calls GET /api/v1/lms/materials?classId=<class B's id> — or with no filter at all — and receives up to 1000 course materials belonging to every other class/course in the school, including file_url/external_url for each, as long as visibility is 'students_only' or 'public'. Under the /lms/materials/detailed route the identical request returns nothing.
- **Fix:** Mirror the query service: for non-staff callers resolve the enrolled class ids (`getEnrolledClassIds`) and add `where.class_id = { in: allowedClassIds }` (returning `[]` when empty or when the requested classId is not in that set), so both material read paths apply the same gate.

## 72. [MEDIUM/CONFIRMED] messages — Direct-conversation dedupe matches departed/archived threads, so a "new chat" silently delivers to nobody
`backend/src/messages/conversation-dedup.helper.ts:16`
- **Mechanism:** `existingDirectConv` matches on participant ids only: `where: { tenant_id, type: 'direct', conversation_participants: { every: { user_id: { in: memberIds } } }, AND: memberIds.map((id) => ({ conversation_participants: { some: { user_id: id } } })) }` — there is no `left_at: null` predicate on the `some`/`every` filters and no `is_archived: false`. A row whose other member has `left_at` set (via the removeParticipant path above, or leaving a thread) still matches, and `createConversation` returns it (`if (dup) return dup;`) instead of creating a live thread. Every subsequent send passes `verifyParticipant` for the creator but `notifyConversationParticipants` skips the departed user (`left_at:
- **Failure:** Teacher T and parent P had a direct thread; P left (or was removed). T opens "New message → P", the API 201s with the OLD conversation id, T sends "Your child was injured today" — P's inbox never shows the conversation and no push notification is sent. T sees a delivered message. Same silent outcome if the matched direct thread is `is_archived: true`, which `listConversations` filters out.
- **Fix:** Add `left_at: null` to both the `every` and `some` participant filters and `is_archived: false` to the conversation filter in existingDirectConv, so only a live thread with both members still active is reused; otherwise create a fresh conversation.

## 73. [MEDIUM/CONFIRMED] messages — Conversation list silently truncates at 100 participations with no ordering or pagination
`backend/src/messages/messages-read.service.ts:25`
- **Mechanism:** `listConversations` reads `this.prisma.conversation_participants.findMany({ where: { user_id: userId, tenant_id: tenantId, left_at: null }, select: { conversation_id: true }, take: 100 })` — no `orderBy` and no cursor. The subsequent `conversations.findMany` is restricted to `id: { in: conversationIds }`, so anything beyond the arbitrary 100 rows Postgres happens to return is invisible, and the caller has no way to page further (the DTO returns a bare array with no cursor). This is the same silent-truncation class fixed in R77 for notifyConversationParticipants, but on the read path.
- **Failure:** A form teacher with 120 parent/staff threads opens the messaging home screen; ~20 conversations — including ones with unread messages — never appear in the list and cannot be reached from the UI, because the untordered take:100 drops them and there is no next page.
- **Fix:** Page the participation lookup with the established keyset pattern (orderBy id asc, cursor loop as in MessagesSendService.notifyConversationParticipants) or, better, drive the query from `conversations` ordered by `last_message_at desc` with a keyset cursor returned to the client.

## 74. [MEDIUM/CONFIRMED] notifications — Grade-release fan-out idempotency guard is per-assessment, not per-recipient — late-added students never get notified
`backend/src/notifications/notification-triggers.service.ts:114`
- **Mechanism:** `fanOutGradeRelease` resolves the full recipient set, then short-circuits on ANY prior notification for the assessment:

```ts
const prior = await this.prisma.notifications.findFirst({
  where: { tenant_id: tenantId, AND: [
    { metadata: { path: ['assessment_id'], equals: assessmentId } },
    { metadata: { path: ['type'], equals: 'grade_release' } } ] },
  select: { id: true },
});
if (prior) return recipientIds.length;
```

The guard is keyed only on (tenant, assessment). It does not compare the CURRENT `recipientIds` against who already has a grade_release notification for that assessment, and it still returns `recipientIds.length` as if everyone was notified. Any recipient added to the
- **Failure:** Teacher releases an assessment (POST /notifications/grade-release) for Form 3A; students A and B are notified. A late/re-marked script for student C is graded for the same assessment and the teacher re-triggers the release. `prior` matches A's notification, the method returns 2/3 immediately, and student C (and their parent) never receives the 'Grades Released' push, while the endpoint responds `{ notifiedCount: N }` — a silent delivery drop with no error anywhere.
- **Fix:** Make the dedupe per recipient instead of per assessment: query the existing grade_release notifications for this assessment (`select: { recipient_id: true }`), subtract that set from `recipientIds`, and only fan out to the remainder (returning the number actually sent). The already-planned partial unique index on (tenant_id, recipient_id, assessment_id) would make it atomic.

## 75. [MEDIUM/CONFIRMED] notifications — send-report-card has no student↔recipient binding: any teacher can email any student's full report card PDF to an arbitrary address
`backend/src/notifications/report-card-email.service.ts:49`
- **Mechanism:** The only authorization performed is tenant membership of the student and term:

```ts
const student = await this.prisma.students.findFirst({
  where: { id: dto.studentId, tenant_id: tenantId, deleted_at: null }, ... });
if (!student) throw new NotFoundException('Student not found');
const term = await this.prisma.terms.findFirst({ where: { id: dto.termId, tenant_id: tenantId } ...
```

`dto.recipientEmail` is a free-form, caller-supplied address that is never checked against the student's guardians/parent contacts, and the caller is never checked against the student (no class/course/teaching-assignment relationship). The endpoint is open to `UserRole.TEACHER` (report-card-email.controller.ts
- **Failure:** A teacher (or anyone whose account is phished) enumerates student UUIDs visible in any roster response and POSTs /notifications/send-report-card with `{ studentId: <any student in the school>, termId, recipientEmail: 'attacker@example.com' }` — 5 requests/minute allowed by the @Throttle. Each call delivers a full report card (grades, comments, identity) for a child the caller does not teach, to an external mailbox. Only a `report_card_email_log` row records it after the fact.
- **Fix:** Before sending, require the recipient to be a bound contact of that student: look up the student's guardian/parent contact emails (student_guardians / profiles of linked parents) and reject a `recipientEmail` that is not among them (or the student's own on-file email). Additionally gate non-admin callers to students they actually teach (class/course assignment), mirroring the object-level checks used elsewhere in the grades module.

## 76. [MEDIUM/CONFIRMED] onboarding — Public OTP send does not normalize the identifier, so the per-identifier send cap is bypassable by case variation
`backend/src/onboarding/onboarding-otp.service.ts:45`
- **Mechanism:** `POST /onboarding/otp/send` is `@Public()` and passes the client string straight through as both the rate-limit key and the `verification_codes.identifier`:

```ts
const idLimit = await this.rateLimit.check(
  `otp-send:id:${identifier}`,
  OnboardingOtpService.SEND_MAX_PER_IDENTIFIER, // 3 / hour
  ...
const recent = await this.prisma.verification_codes.findFirst({
  where: { identifier, verified: false, expires_at: { gt: new Date() } },
```

No `.toLowerCase()` / trim anywhere, unlike the sibling flow `auth/auth-verification.service.ts:61` (`return \`email-verify:${email.toLowerCase()}\`;`). Email addresses are case-insensitive at the mailbox level, so `victim@x.com`, `Victim@x.com`, `vIct
- **Failure:** An unauthenticated attacker POSTs /onboarding/otp/send with `victim@school.com`, then `Victim@school.com`, then `VIctim@school.com`, etc. Each variant passes the 3-per-hour per-identifier cap and the 60s resend-cooldown lookup (which also matches on the exact string), so every request mints a new code and sends a real email. Only the coarse per-IP cap (10/hour) and the 3/min throttle remain, and both are per-IP — a handful of proxies turns this into unbounded mail-bombing of an arbitrary third-party address from BrightPath's sending domain, plus unbounded growth of unverified `verification_codes` rows.
- **Fix:** Normalize once at the top of `sendOtp`/`verifyOtp` — `const identifier = raw.trim().toLowerCase()` — and use the normalized value for both the rate-limit key and the DB row, matching `AuthVerificationService.identifier()`. Consider namespacing it (`onboarding-otp:<id>`) for consistency with the other two consumers of the shared table.

## 77. [MEDIUM/CONFIRMED] organization — @SkipRoles POST /organization/initialize lets any authenticated user re-point their own profile to a brand-new tenant and self-grant school_admin
`backend/src/organization/organization-init.steps.ts:83`
- **Mechanism:** `OrganizationController.initializeOrganization` carries `@SkipRoles()`, so any authenticated principal (teacher, parent, student, nurse) can call it. `OrganizationInitService` only short-circuits when the caller ALREADY holds an owner/school_admin role:

```ts
const existing = await this.prisma.user_roles.findFirst({
  where: { user_id: userId, role: { in: ['owner', 'school_admin'] } },
  select: { tenant_id: true },
});
```

A teacher/parent has neither, so the code falls through to `SELECT * FROM initialize_tenant_for_signup(...)`, minting a NEW tenant, and then `applyPostRpcConfiguration` rewrites the caller's EXISTING profile via the upsert `update` branch:

```ts
await tx.profiles.upser
- **Failure:** A teacher of School A whose `onboarding_complete` is still false is routed to (or manually hits) the onboarding wizard and POSTs `/organization/initialize` with any org name. A second tenant is created; the teacher's `profiles.tenant_id`/`organization_id` are repointed to it, so every tenant-scoped read (their classes, attendance, timetable) silently returns empty and they are locked out of School A's data with no error — while gaining `school_admin` in the new tenant. Support cannot see why the account 'lost its school', and the orphaned tenant counts against platform tenant/plan metrics.
- **Fix:** Gate the endpoint: before calling the RPC, load the caller's profile and roles and reject with 409/403 when `profiles.tenant_id` is already set or any `user_roles` row exists that is not owner/school_admin (only a genuinely unaffiliated signup may initialize). Scope the resume lookup to `tenant_id: user.tenant_id` and require the JWT tenant to match, so the resume path can only repair the caller's own current tenant rather than rename an arbitrary one picked by `findFirst`.

## 78. [MEDIUM/CONFIRMED] organization — Principal transfer approval deletes the real principal's role and grants it to an unvalidated user id, leaving a school with no principal
`backend/src/organization/organization-transfer-write.service.ts:125`
- **Mechanism:** `decideTransferRequest` validates the SOURCE user is a principal of the tenant but never validates the TARGET:

```ts
await tx.user_roles.deleteMany({ where: { user_id: request.from_principal_id, role: { contains: 'principal' }, tenant_id: tenantId } });
await tx.user_roles.create({ data: { user_id: request.to_principal_id, role: 'principal', tenant_id: tenantId } });
```

`to_principal_id` originates from the request body at creation time (`owner-billing.service.ts`: `to_principal_id: dto.requestedPrincipalId`) and is likewise never checked against `staff`/`profiles` for the tenant — unlike `from_principal_id`, which is resolved from `schools.principal_id` within the tenant. So an arbitrary
- **Failure:** An owner creates a transfer request with `requestedPrincipalId` copied from the wrong list (a guardian uuid, a departed staff member's old user_id, or a user in another tenant). On approve, the sitting principal's `user_roles` row is deleted and a dangling `principal` row is created for a user who cannot log into this tenant. The school now has zero usable principals: every `@Roles(UserRole.PRINCIPAL)` endpoint (approvals, grade release, principal dashboards) is unreachable for that school until a platform admin repairs `user_roles` by hand.
- **Fix:** Inside the same transaction, before the delete, assert the target is an active member of the tenant — e.g. `tx.staff.findFirst({ where: { user_id: request.to_principal_id, tenant_id, deleted_at: null } })` (or a `profiles` row with matching `tenant_id`) — and throw `BadRequestException('Target user is not a member of this tenant')` otherwise. Add the same validation at request-creation time in `owner-billing.service.ts` so an invalid target can never reach the approval queue.

## 79. [MEDIUM/CONFIRMED] owner — Overage-invoice idempotency key matches ANY draft invoice for the period — overage charges silently dropped
`backend/src/owner/owner-invoice.helper.ts:66`
- **Mechanism:** `existingOverageInvoiceWhere` dedups on only `(tenant_id, billing_period_start, billing_period_end, status:'draft')`:

```ts
return {
  tenant_id: args.tenantId,
  billing_period_start: args.periodStart,
  billing_period_end: args.periodEnd,
  status: 'draft',
};
```

but plan-subscription invoices created by `buildPlanInvoiceData` land in the SAME table with `status: 'draft'` and caller-supplied `billing_period_start/end`. `subscription_invoices.billing_period_start/end` are `@db.Date` (schema.prisma), so only the calendar day is compared — a monthly plan invoice for 2026-07-01..2026-07-31 is byte-identical to the overage period computed as `new Date(y, m, 1)` / `new Date(y, m+1, 0)` on the
- **Failure:** Owner posts `POST /owner/billing/generate-invoice` {planInstanceId, billingPeriodStart:'2026-07-01', billingPeriodEnd:'2026-07-31'} → draft plan invoice INV-…, status 'draft'. Same owner then posts `POST /owner/billing/overage-invoice` with `items` totalling e.g. 4,500 and no `tenantId` (defaults to `ownerTenantId`, per `generateOverageInvoice`: `let targetTenantId = ownerTenantId;`). The current calendar month resolves to the same 2026-07-01..2026-07-31 dates, the existing plan draft matches, and the API returns that plan draft with amount = subscription price. No overage invoice exists; the 4,500 of overage revenue is never billed and the UI shows a 'created' invoice with the wrong amount.
- **Fix:** Make the overage dedup key discriminate invoice kind: filter on an overage marker instead of bare `status:'draft'` — e.g. `invoice_number: { startsWith: 'OVG-' }` (or add an `invoice_type` column / `line_items: { array_contains: [{ kind: 'overage' }] }`) in `existingOverageInvoiceWhere`, and mirror it in the `pg_advisory_xact_lock` key so plan and overage generation cannot alias.

## 80. [MEDIUM/CONFIRMED] parents-guardians — Parent dashboard renders blank child names when the student has no linked profiles row
`backend/src/parents/parents-children.service.ts:53`
- **Mechanism:** `getParentChildren` reads the name only from the optional `profiles` relation:
```ts
full_name: l.students?.profiles?.full_name,
```
`students.profile_id` is `String?` in prisma/schema.prisma (line 4604) — nullable — because students are enrolled without portal auth accounts. `students.first_name`/`last_name` are NOT NULL (lines 4581/4583). The sibling method in the same file already handles this:
```ts
full_name: l.students?.profiles?.full_name ??
  `${l.students?.first_name ?? ''} ${l.students?.last_name ?? ''}`.trim(),
```
but `getParentChildren` has no fallback.
- **Failure:** A school enrols a child normally (no student portal account created, so `profile_id` is null). The parent logs in; `fetchChildrenForParent` maps `profiles: { id, full_name: undefined }`, and every parent page that renders the child selector from that shape shows an empty label. The parent cannot tell which child is selected when more than one is linked.
- **Fix:** Apply the same `?? \`${first_name} ${last_name}\`.trim()` fallback used by `getParentChildrenActive` (and select first_name/last_name explicitly in the include).

## 81. [MEDIUM/CONFIRMED] platform — Principal-transfer approval grants the `principal` role to an unvalidated to_principal_id (no tenant-membership check)
`backend/src/platform/platform-transfers.service.ts:144`
- **Mechanism:** `reviewTransferRequest` validates only the SOURCE user (`sourceRole` lookup at line 102) before the role swap. The TARGET is written straight from the request row with no check that the user exists in that tenant:

```ts
await tx.user_roles.create({
  data: {
    user_id: request.to_principal_id,
    role: 'principal',
    tenant_id: request.tenant_id,
  },
});
```

The upstream creator (`src/owner/owner-billing.service.ts:112`) copies the client value verbatim — `to_principal_id: dto.requestedPrincipalId` — despite its own doc comment claiming "the new/current principals must resolve to staff in the same tenant". Nothing on either side validates it against `staff`/`profiles` for `tenant_id`
- **Failure:** A tenant owner (or anyone who can POST the owner principal-transfer endpoint) submits `requestedPrincipalId` = the UUID of an account that belongs to a DIFFERENT tenant (or to no tenant at all — e.g. a personal/parent account, or a colluding outsider). The platform admin sees a request with a real-looking name and approves it. `user_roles` now holds `{user_id: <outsider>, role: 'principal', tenant_id: <victim tenant>}`, giving a non-member full principal authority in that tenant, bypassing the invite/staff-onboarding path entirely. The same account keeps its role in its original tenant, so it now holds principal in two tenants.
- **Fix:** Before the `user_roles.create`, assert the target is a member of `request.tenant_id` — e.g. `const target = await tx.staff.findFirst({ where: { user_id: request.to_principal_id, tenant_id: request.tenant_id, deleted_at: null }, select: { id: true } })` (or the equivalent `profiles` check) and throw `BadRequestException('Target user is not a member of this tenant')` when absent. Mirror the same validation in `owner-billing.service.ts` at request-creation time, and tenant-scope the `profiles.findMany` in `getTransferRequests` so a foreign id renders as 'Unknown' instead of a plausible name.

## 82. [MEDIUM/CONFIRMED] platform — `role: { contains: 'principal' }` matches vice/deputy/tvet principals — escalates a deputy transfer into a full principal grant and over-revokes roles
`backend/src/platform/platform-transfers.service.ts:102`
- **Mechanism:** Both the eligibility gate and the revocation use a substring match:

```ts
const sourceRole = await this.prisma.user_roles.findFirst({
  where: { user_id: request.from_principal_id, role: { contains: 'principal' }, tenant_id: request.tenant_id },
});
...
await tx.user_roles.deleteMany({
  where: { user_id: request.from_principal_id, role: { contains: 'principal' }, tenant_id: request.tenant_id },
});
```

`contains` matches `vice_principal`, `deputy_principal` and `tvet_principal`. So (a) the "Source user is not currently a principal of this tenant" guard passes for a user who is only a DEPUTY, and the target is then granted the hard-coded full `role: 'principal'` (line 145); and (b) the del
- **Failure:** A tenant owner files a transfer with `currentPrincipalId` = the school's deputy principal and `requestedPrincipalId` = a chosen staff member. The gate passes (deputy_principal contains 'principal'), the platform admin approves, and the target receives FULL `principal` — an authority the source never held. Simultaneously the deputy loses `deputy_principal` (and any `tvet_principal`) role, so a user who was never meant to be part of the transfer is silently demoted and locked out of deputy workflows.
- **Fix:** Match roles exactly instead of by substring: `role: { in: ['principal', 'tvet_principal'] }` for the eligibility check, capture the concrete matched role, and grant/revoke exactly that role (`role: sourceRole.role`) rather than a hard-coded `'principal'`. Same change applies to the mirrored logic in `src/organization/organization-transfer-write.service.ts:83,137`.

## 83. [MEDIUM/CONFIRMED] platform — Platform revenue dashboards sum payments across mixed tenant currencies as if they were one unit
`backend/src/platform/platform-revenue-billing.service.ts:52`
- **Mechanism:** `getTopTenants` aggregates raw `payments.amount` with no currency dimension:

```ts
const grouped = await this.prisma.payments.groupBy({
  by: ['tenant_id'],
  _sum: { amount: true },
  where: { status: 'completed', deleted_at: null },
  orderBy: { _sum: { amount: 'desc' } },
  take: 10,
});
```

Same pattern in `platform-revenue-series.service.ts:151` (`getRevenueByCountry`, which then sums those per-tenant totals into a single `revenue` per country and a cross-country `total` for the percentage), and in `getMonthlyRevenue` (line 78, `Number(p.amount)` added into one bucket). `tenants.currency` is per-tenant (defaults 'KES', explicitly multi-currency per the 54-country product rule), and `p
- **Failure:** With one Kenyan tenant billing 500,000 KES and one US tenant billing 5,000 USD, `/platform/revenue/top-tenants` ranks the KES tenant ~100x above the USD tenant and the ordering/`take: 10` cut is decided by currency magnitude rather than value; `/platform/revenue/by-country` and `/platform/revenue/monthly` report a single meaningless summed figure, and the `percentage` split shown to the platform admin is systematically wrong. Every business decision made off the platform revenue dashboard (top accounts, country prioritisation, month-over-month 'new/churned' revenue) is based on an addition of incompatible units.
- **Fix:** Normalise before aggregating: either group by `(tenant_id, currency)` and convert to a single reporting currency using a stored FX rate, or — minimally — return the currency alongside each figure and refuse to sum across currencies (per-currency buckets), so the portal cannot render a single fabricated total. The plan-price MRR path (`monthly_price_cents`) is already single-currency and can stay as the canonical figure.

## 84. [MEDIUM/CONFIRMED] platform — Plan create/edit writes to `subscription_plans`, but every platform read serves `plan_definitions`/`plan_catalog` — pricing edits silently never take effect
`backend/src/platform/platform-billing.service.ts:68`
- **Mechanism:** `upsertSubscriptionPlan` writes raw SQL against `subscription_plans`:

```ts
await this.prisma.$executeRaw`
  UPDATE subscription_plans SET
    name = ${name}, tier = ${tier},
    monthly_price = ${monthlyPrice}, yearly_price = ${yearlyPrice}, ...
  WHERE id = ${id}`;
```

But `getAllPlans` (line 11) reads `plan_definitions`, `GET /platform/subscription-plans` serves `plan_catalog` rows (the assignable FK targets), tenant billing reads `plan_catalog.monthly_price_cents` (`platform-tenants.service.ts:126`), and entitlements come from `plan_entitlements` keyed on `plan_definitions.tier`. Nothing in the platform module ever reads `subscription_plans`. Worse, the `id` for the UPDATE comes from t
- **Failure:** A platform admin changes a plan's monthly price (or its feature set) in the plans UI. The API returns HTTP 200 `{success: true}`, the UI shows success, but 0 rows are updated in a table nobody reads; the plan list still renders the old `plan_definitions` price, tenants keep being billed at the old `plan_catalog.monthly_price_cents`, and entitlements are unchanged. The pricing change is silently lost with a green confirmation — and if `subscription_plans` is empty/absent the create path likewise inserts an orphan row no surface ever displays.
- **Fix:** Point the write at the tables the reads actually use: update `plan_definitions` (name/tier/monthly_price/yearly_price) and, where the price drives billing, `plan_catalog.monthly_price_cents`, inside one transaction; use the Prisma models rather than `$executeRaw` so a non-existent id raises P2025 instead of a silent 0-row update. At minimum, check the `$executeRaw` return count and throw `NotFoundException` when it is 0 so the admin is told the edit did not apply.

## 85. [MEDIUM/CONFIRMED] portal-finance — Invoice cancel/delete failure is swallowed — only a console log, no toast, dialog left open
`apps/portal/src/components/fees/InvoicesTab.tsx:83`
- **Mechanism:** `confirmDelete` runs `deleteMutation.mutate(id, { onSuccess: () => setDeleteConfirmation({open:false,id:null}), onError: (error) => { prodConsole.error("Failed to delete invoice:", error); } })`. `useDeleteInvoice` (hooks/useFees/invoices-payments.ts:88) can reject from `requirePermission(...)` or from `POST /finance/invoices/{id}/cancel` (the backend fail-closes the cancel when `amount_paid > 0`). Neither the hook nor the component surfaces anything to the user — no toast, no inline error, and the confirmation dialog is not closed or reset.
- **Failure:** A bursar tries to cancel an invoice that already has a payment recorded (or lacks the delete permission). The backend returns 400/403; the UI shows a still-open confirmation dialog and an unchanged invoice row, with zero explanation. The user clicks Delete repeatedly, then reports 'the delete button does nothing'.
- **Fix:** In `onError`, surface the failure: `toast({ title: 'Could not cancel invoice', description: getApiErrorMessage(error), variant: 'destructive' })` (or sonner `toast.error`), and close/reset `deleteConfirmation` so the dialog is not stuck; keep the prodConsole log for diagnostics.

## 86. [MEDIUM/CONFIRMED] portal-grades — Assessment grade export produces a sheet with blank Score and "N/A" for every student name
`apps/portal/src/lib/exportUtils/grades.ts:88`
- **Mechanism:** `exportAssessmentGrades` casts its input to `Array<{ students?: { admission_number?: string; profiles?: { full_name?: string } }; score: number; grade?: string; ... }>` and emits `"Student Name": grade.students?.profiles?.full_name || "N/A"`, `Score: grade.score`, `Grade: grade.grade || ""`. It is called from useGradeEntry.ts:242 with `existingGrades` — rows from `assessments-grades.service.ts:70`, whose include is `students: { select: { admission_number: true, first_name: true, last_name: true } }` (no `profiles` relation) and whose mark column is `marks_obtained`/`letter_grade`, not `score`/`grade`. Every mapped field except admission number is therefore undefined. `exportGrades` (line 8-5
- **Failure:** A teacher clicks Export on the Grade Entry page to hand marks to the exam office. The downloaded .xlsx has correct admission numbers but "N/A" in every Student Name cell and an entirely blank Score and Grade column — plus a Percentage of NaN in exportGrades. The exported record is unusable and the failure is silent (toast still says "Grades exported successfully").
- **Fix:** Map from the real row shape: name from `grade.students?.first_name`/`last_name` (fall back to `profiles?.full_name` for legacy callers), `Score: Number(grade.marks_obtained ?? grade.score)`, `Grade: grade.letter_grade ?? grade.grade`. Apply the same to `exportGrades` (percentage divisor should be `grade.max_marks ?? assessments.max_marks`, since `assessments.total_marks` does not exist either — see helpers.ts resolveMaxMarks note).

## 87. [MEDIUM/CONFIRMED] portal-shared — 401 refresh-and-retry replays the request through the bare `axios` default instance, so the {success,data} unwrap interceptor never runs on the retried response
`apps/portal/src/lib/api/backend-api-client.ts:108`
- **Mechanism:** The response interceptor unwraps the backend envelope:
```ts
if (serverData && typeof serverData === 'object' && 'success' in serverData && 'data' in serverData) {
  return { ...response, data: serverData.data };
}
```
But the 401 handler retries with the GLOBAL axios instance, not `backendApi`:
```ts
const originalRequest = error.config;
originalRequest.headers.Authorization = `Bearer ${session.access_token}`;
return axios(originalRequest);
```
`axios` (the module default) carries none of `backendApi`'s interceptors, so the resolved value for the retried call is the RAW `{ success: true, data: … , meta: … }` envelope. Every caller that assumes the unwrapped shape then reads the wrong object
- **Failure:** A user's access token is rejected by the backend (revoked on another device, rotated secret, or expiry/clock skew). The next portal request 401s; the interceptor refreshes the Supabase session successfully and replays the request. The response comes back as the raw envelope, so the list page renders empty/throws `data.map is not a function` instead of showing the just-authenticated data — the user sees a broken screen right after a successful silent re-auth, and only a hard reload fixes it.
- **Fix:** Replay through the configured instance so both interceptors apply: `return backendApi(originalRequest);` (as the cold-start retry path already correctly does with `return backendApi(error.config)`).

## 88. [MEDIUM/CONFIRMED] portal-shared — When "submit for verification" fails after the grades upsert succeeded, the assessment status is never queued — grades stay in draft while the teacher is told it was saved/queued
`apps/portal/src/hooks/useGradeEntry/useGradeEntry.ts:190`
- **Mechanism:** `handleSaveGrades` performs two sequential mutations and wraps BOTH in one catch:
```ts
await bulkUpsertMutation.mutateAsync(gradesToSave);
...
if (submitForVerification) {
  await updateStatusMutation.mutateAsync({ id: assessmentId, status: "submitted" });
  toast.success("Grades submitted for verification", …);
}
} catch (error: unknown) {
  if (!navigator.onLine || (error instanceof Error && error.message?.includes("fetch"))) {
    queueOperation({ type: "create", table: "grades", data: gradesToSave });
    toast.info("Network error - saved offline");
  } else {
    toast.error(`Failed to save grades: ${errorMessage}`);
  }
}
```
The catch re-queues only the GRADES create — it never queue
- **Failure:** A teacher finishes a class's marks and clicks "Submit for verification". The bulk upsert succeeds; connectivity drops before the PATCH to set workflow_status. The teacher sees "Network error - saved offline" and assumes the submission is queued. Nothing ever transitions the assessment out of draft, so the HOD never sees it for verification and the marks are never released — while a duplicate grades create also sits in the queue.
- **Fix:** Split the two awaits into separate try blocks. On failure of the status update, queue `{ type: 'update', table: 'assessments', data: { id: assessmentId, workflow_status: 'submitted' } }` (mirroring the offline branch) and message the user accurately: "Grades saved — submission will complete when back online." Do not re-queue the grades create when the upsert already succeeded.

## 89. [MEDIUM/PLAUSIBLE] portal-staff-admin — Platform feature-flag toggle writes default_enabled but the list reads the tenant-override-effective value — toggle silently reverts after a success toast
`apps/portal/src/lib/featureFlags.ts:131`
- **Mechanism:** `getAll()` maps the list from the backend's tenant-aware field: `return (data || []).map((flag) => ({ key: flag.key, value: flag.enabled, ... }))` — `enabled` is the OVERRIDE-resolved value (backend `feature-flags-core.service.ts` getAllFlags: `enabled: override !== undefined ? override : defaultVal`). But `toggle()` writes only the global default: `await backendApi.patch(`/feature-flags/${key}`, { default_enabled: value })`, and the admin service sets only `is_enabled`/`default_enabled` on `feature_flags`, never touching `tenant_feature_overrides`. `usePlatformFeatureFlags.toggleMutation.onSuccess` then fires `invalidateQueries(['platform-feature-flags'])` AND toasts "Feature flag updated …
- **Failure:** A platform admin whose session tenant has a row in `tenant_feature_overrides` for key `X` (is_enabled=false) opens the feature-flags manager, flips X on. PATCH succeeds (default_enabled=true), the success toast shows, the query refetches and `enabled` comes back false (override still wins), so the switch snaps back to off. The admin retries repeatedly, believing the platform is broken, or believes the flag is off platform-wide when the global default is now on.
- **Fix:** Render/toggle the same field: have `getAll()` return `value: flag.default_enabled` (plus expose `has_override`/`enabled` so the UI can badge "tenant override active"), or make the admin toggle call the override endpoint when `has_override` is true. Surface the override state in the row instead of silently mixing default and effective values.

## 90. [MEDIUM/CONFIRMED] portal-staff-admin — AI settings toggles permanently freeze in the disabled 'saving' state after any failed save (unhandled mutateAsync rejection)
`apps/portal/src/pages/settings/AISettings.tsx:103`
- **Mechanism:** `const handleToggle = async (key, value) => { setIsSaving(true); await updateSettings.mutateAsync({ [key]: value }); setIsSaving(false); };` (same shape in `handleLanguageChange`, line 109). `mutateAsync` REJECTS on failure, so the `await` throws and `setIsSaving(false)` never executes; `isSaving` is passed straight into `AISettingsFeatureToggles` where it drives `disabled={isSaving}` on every Switch (lines 63 and 94). The rejection is also unhandled (console noise / error-overlay in dev).
- **Failure:** An admin toggles "OCR enabled" while the backend PATCH /settings/ai/detailed returns 403 (plan entitlement) or the request times out on 3G. An error toast appears, but every AI toggle and both language selects stay disabled forever — the admin cannot retry or change anything on the page until a full reload.
- **Fix:** Wrap in try/finally (`try { await updateSettings.mutateAsync(...) } finally { setIsSaving(false) }`), or drop the local `isSaving` state entirely and pass `updateSettings.isPending`, which React Query resets correctly on error.

## 91. [MEDIUM/CONFIRMED] portal-students — Bulk-enroll always reports "Successfully enrolled 0 students" — the API wrapper expects an array, the backend returns an object
`apps/portal/src/lib/api/enrollments/core.ts:103`
- **Mechanism:** `POST /enrollments/bulk-students` returns an OBJECT: `enrollments-bulk.service.ts:146-150` `return { enrolled: created.map(e => ({ id: e.id })), failed: studentIds.filter(...) }`. But `bulkEnrollWithAuth` in `lib/api/enrollments/core.ts` types the response as `Enrollment[]` and computes `const created = Array.isArray(data) ? data.length : 0; return { success: created, failed: studentIds.length - created };` — `Array.isArray({enrolled,failed})` is false, so `success` is ALWAYS 0 and `failed` is always the full input length. `useBulkEnrollStudents` (hooks/useBulkOperations.ts:33) then toasts `Successfully enrolled ${data.success} students`. (The sibling wrapper `enrollments/batch.ts:bulkEnroll
- **Failure:** An admin selects 40 students in BulkEnrollDialog / BulkOperationsManager and enrolls them into a class. The backend creates all 40 rows and commits. The UI toasts "Successfully enrolled 0 students". The admin assumes it failed and re-runs it (the backend is idempotent so no duplicates, but it still reports 0), then files a bug or falls back to enrolling students one by one. The genuinely-failed ids in `failed[]` are never surfaced either, so partial failures are invisible in the opposite direction.
- **Fix:** Type the response as `{ enrolled: { id: string }[]; failed: string[] }` in `bulkEnrollWithAuth` and return `{ success: data.enrolled?.length ?? 0, failed: data.failed?.length ?? 0 }`; surface the failed count in the toast when non-zero. In `hooks/useEnrollments/transfer-bulk.ts` replace `data.length` with `data.enrolled.length` in both the audit guard and the success toast. Add a portal test asserting the object shape so the vacuous `typecheck` gate isn't the only defence.

## 92. [MEDIUM/CONFIRMED] principal-alumni — assignHod never closes the outgoing HOD's open assignment — departed HOD keeps live department authority (docstring claims otherwise)
`backend/src/principal/principal-hod.service.ts:26`
- **Mechanism:** The method's own docstring says it "Closes any existing open assignment for the same user+department, then opens a new one dated today", but no code ever sets `end_date`. It only short-circuits on an identical open row for the SAME user:

```ts
const existing = await this.prisma.hod_assignments.findFirst({
  where: { tenant_id: tenantId, department_id: departmentId, user_id: userId, end_date: null },
});
if (existing) return existing;
return this.prisma.hod_assignments.create({
  data: { tenant_id: tenantId, department_id: departmentId, user_id: userId, start_date: today },
});
```

So POST /principal/assign-hod for department D with a NEW user simply adds a second open row; the previous hol
- **Failure:** Teacher X heads department D. Leadership changes; the principal uses the "HOD Audit & Migration" tool and POSTs /principal/assign-hod {department_id: D, hod_id: Y}. Y is added, but X's open hod_assignments row survives. X (who still carries the `hod` role, e.g. because they head another department or the role was left in place) continues to pass isHodDeptBound/resolveHeadshipDeptIds for department D and keeps reading and acting on D's grades/staff data indefinitely. The UI shows Y as the HOD, so nobody notices the retained access.
- **Fix:** In PrincipalHodService.assignHod (and platform-hod-audit.service.ts assignHod), before creating the new row, close every other open assignment for that department inside the same transaction, e.g. `await tx.hod_assignments.updateMany({ where: { tenant_id, department_id: departmentId, end_date: null, user_id: { not: userId } }, data: { end_date: today } })`, then create. Add a partial unique index on (tenant_id, department_id) WHERE end_date IS NULL so a second open headship cannot exist, and correct/keep the docstring in sync.

## 93. [MEDIUM/CONFIRMED] principal-alumni — Donation stats filter the year on created_at while the donations list filters contribution_date — the totals tile contradicts the list beneath it
`backend/src/alumni/alumni-stats.service.ts:44`
- **Mechanism:** `getDonationStats` scopes the year by the row-insertion timestamp:

```ts
if (year) {
  where.created_at = {
    gte: new Date(`${year}-01-01T00:00:00Z`),
    lt: new Date(`${year + 1}-01-01T00:00:00Z`),
  };
}
```

but the list endpoint that feeds the same page scopes the business date (alumni-contributions.controller.ts:58-63):

```ts
return this.alumniService.findContributions(req.user?.tenant_id ?? '', {
  alumniId,
  fromDate: y ? new Date(`${y}-01-01T00:00:00Z`) : undefined,
  toDate:   y ? new Date(`${y + 1}-01-01T00:00:00Z`) : undefined,
});
```
which maps to `where.contribution_date`. Per backend/prisma/schema.prisma, `contribution_date` is `DateTime @db.Date` (client-supplied, defa
- **Failure:** A pledge received 2025-12-28 is entered by the bursar on 2026-01-05 with contribution_date=2025-12-28. GET /alumni/donations?year=2025 lists it, but GET /alumni/donations/stats?year=2025 excludes it (created_at is in 2026) and instead counts it in the 2026 totals. The 'Total raised / totalAmount' tile under-reports the 2025 campaign by that donation while the list right below shows it — and every backdated or bulk-imported gift compounds the discrepancy, producing fundraising figures that do not reconcile with the donation register.
- **Fix:** Filter `getDonationStats` on `contribution_date` (same column and same UTC day boundaries the list uses), since it is `@db.Date` and the boundaries `${year}-01-01T00:00:00Z` / `${year+1}-01-01T00:00:00Z` are already correct for a date column. Keep `created_at` only if an explicit 'recorded-in' report is wanted, and then expose it as a distinct parameter.

## 94. [MEDIUM/CONFIRMED] prisma-supabase — pg Pool has no 'error' listener — an idle-connection error crashes the whole Node process
`backend/src/prisma/prisma.service.ts:18`
- **Mechanism:** The service constructs `const pool = new Pool({ connectionString, max: ..., idleTimeoutMillis: 10_000, connectionTimeoutMillis: 5_000, allowExitOnIdle: isServerless });` and hands it to `new PrismaPg(pool, { schema: 'public' })` without ever attaching `pool.on('error', ...)`. pg 8.x (`"pg": "^8.22.0"`) emits an `'error'` event **on the Pool object** whenever a client that is currently idle in the pool errors out — the idle-client handler ends with `this.emit('error', err, client)`. Node's EventEmitter throws `ERR_UNHANDLED_ERROR` when an `'error'` event has no listener. A repo-wide grep shows no `pool.on` anywhere and no `process.on('uncaughtException')` / `unhandledRejection` handler in `ba
- **Failure:** Supabase/Supavisor recycles or terminates pooler client connections (routine pooler restart, DB failover, maintenance window, or an admin `pg_terminate_backend`). A connection sitting idle in this Pool receives the termination, pg emits `'error'` on the Pool, nothing is listening, and the Node process aborts. Every in-flight HTTP request to that instance dies with a connection reset / 502 rather than a handled 500, and on a long-lived (non-serverless, `!process.env.VERCEL`) deployment the API stays down until the supervisor restarts it. Because the crash originates outside any request context, the NestJS exception filter never sees it and nothing is logged beyond the process abort.
- **Fix:** Attach a listener before handing the pool to the adapter, e.g. in the constructor after `const pool = new Pool({...})`:

```ts
const logger = new Logger(PrismaService.name);
pool.on('error', (err) => {
  // pg emits this for errors on IDLE clients; without a listener Node
  // throws ERR_UNHANDLED_ERROR and kills the process. The pool already
  // removed the bad client, so log-and-continue is the correct action.
  logger.error(`Postgres idle client error: ${err.message}`, err.stack);
});
```

Add a spec assertion in `prisma.service.spec.ts` (the mock `Pool` class already captures construction) that an `'error'` listener is registered, so the guard cannot be dropped again.

## 95. [MEDIUM/CONFIRMED] queues — Queue status fails OPEN to a global cross-tenant view when the caller's tenant_id is null
`backend/src/queues/queue-status.service.ts:35`
- **Mechanism:** `getStatus` derives global scope from the ABSENCE of a tenant id, not from the platform-admin role:

```ts
const scope = tenantId ? { tenant_id: tenantId } : {};
... this.prisma.job_queue.count({ where: { ...scope, status: 'pending' } })
... this.prisma.job_queue.findMany({ where: { ...scope, status: 'failed' }, take: 20, select: { id, queue, name, attempts, last_error, updated_at } })
```

The controller feeds it straight from the JWT context with no role discrimination:

```ts
@Roles(UserRole.ADMIN, UserRole.OWNER, UserRole.PLATFORM_ADMIN)
getStatus(@Request() req: AuthenticatedRequest) { return this.statusService.getStatus(req.user.tenant_id); }
```

`req.user.tenant_id` comes from `auth/
- **Failure:** A tenant ADMIN or OWNER whose `profiles.tenant_id` is null (standalone signup before tenant provisioning, or any profile whose tenant link was not written) calls `GET /api/v1/queues/status`. They receive platform-wide pending/processing/failed counts plus the 20 most recent permanently-failed jobs of EVERY tenant, including each `last_error` string — which embeds other tenants' student UUIDs (report processor: `storage uploads failed (students: <uuid>, <uuid>)`), SMS recipient/provider failure text, and email delivery errors.
- **Fix:** Scope the global view on the role, not on a missing tenant. Pass the caller's role into the service and only allow `scope = {}` for `UserRole.PLATFORM_ADMIN`; for ADMIN/OWNER require a tenant id and throw `ForbiddenException` (fail closed) when `req.user.tenant_id` is null. Update `queue-status.service.spec.ts` 'omits tenant scoping for platform-level callers' to assert the role gate rather than the null-tenant gate.

## 96. [MEDIUM/CONFIRMED] queues — JOB_DRAIN_BUDGET_MS is only checked between batches, so one batch can overrun the 300s function limit
`backend/src/queues/job-drain.service.ts:84`
- **Mechanism:** ```ts
for (;;) {
  const claimed = await this.claim(limit);        // limit = JOB_DRAIN_BATCH, default 50
  if (!claimed.length) break;
  for (let i = 0; i < claimed.length; i += conc) {
    const outcomes = await Promise.all(claimed.slice(i, i + conc).map((j) => this.runJob(j)));
    ...
  }
  if (deadline === 0 || Date.now() >= deadline) break;   // deadline tested ONLY here
}
```

The deadline is never consulted inside the inner concurrency loop, so once a batch of 50 rows is claimed and flipped to 'processing', the drain runs all 50 to completion regardless of the 50s budget. `vercel.json` caps `api/index.js` at `maxDuration: 300`, and the drain cron fires every minute. Slow jobs make an
- **Failure:** An end-of-term bulk report-card run enqueues 50+ `generate-bulk-reports` jobs. One drain claims all 50, exceeds 300s, and Vercel kills the function mid-batch. All in-flight rows sit 'processing' for the 15-minute `STALE_LOCK_MS`, then `JobReaperService.reclaimOrphaned` reclaims them with `attempts` already incremented (report jobs have `max_attempts: 2`). A second overrun-kill pushes `attempts >= max_attempts`, so the reaper marks them `'failed'` — report cards that were never actually attempted to completion are permanently failed, and any jobs whose side effect had already fired are re-delivered on the reclaim.
- **Fix:** Check the deadline inside the concurrency loop (`if (deadline && Date.now() >= deadline) break;` after each `Promise.all` slice) and, on break, release the not-yet-started claimed rows back to `status: 'pending', locked_at: null` so they are not stranded for 15 minutes. Also clamp the claim size so `limit` cannot exceed what the remaining budget can plausibly drain.

## 97. [MEDIUM/CONFIRMED] security — Login-attempt rows are written with no tenant_id, so the entire login-attempt audit trail is invisible in the security console (and the failed-login counter is permanently 0)
`backend/src/security/security-lockout.service.ts:22`
- **Mechanism:** `SecurityLockoutService.recordLoginAttempt` — the only writer on the real auth path (`POST /auth/session/login` → `auth-session.controller.ts:83  await this.security.recordLoginAttempt(userId, ip, true);`) — inserts:

```ts
await this.prisma.login_attempts.create({
  data: { user_id: userId, ip_address: ip, success },
});
```

`login_attempts.tenant_id` is `String? @db.Uuid` (schema.prisma:5944), so every row written by this path has `tenant_id = NULL`. Both readers hard-require a tenant match (`security-login-attempts.service.ts`):

```ts
const rows = await this.prisma.login_attempts.findMany({
  where: { user_id: userId, tenant_id: tenantId },   // listForUser
...
const count = await this.
- **Failure:** A school admin opens Portal → Security → a user's login history (`GET /security/login-attempts/:userId`). Every user logs in normally (each login writes a `login_attempts` row via `POST /auth/session/login`), yet the endpoint returns `[]` for every user, forever. Likewise `GET /security/login-attempts/failed-count` always returns `{count: 0}`, so the portal's lockout warning never appears. The security console silently shows an empty audit trail while the data exists in the table — an incident responder concludes "no logins recorded".
- **Fix:** Set `tenant_id` when writing: resolve the user's tenant in `recordLoginAttempt` (or pass it from the caller, which already has `req.user.tenant_id`) and include it in the `create` data. Backfill existing NULL rows from `profiles.tenant_id`, or relax the readers to `{ user_id, OR: [{ tenant_id: tenantId }, { tenant_id: null }] }` only after the target user has already been proven a tenant-mate (SameTenantUserGuard already does this on the read route).

## 98. [MEDIUM/CONFIRMED] security — Account lockout after repeated failed logins is dead code, and every tenant security policy saved via POST /security/settings is never enforced anywhere
`backend/src/security/security-lockout.service.ts:27`
- **Mechanism:** Two independent halves of the same false-assurance problem:

1. `checkAndLockAccount(userId, ip)` — which counts failed attempts and sets `profiles.status='locked'` plus terminates all sessions — has **zero callers** anywhere in `backend/src` outside its own passthrough wrapper in `security.service.ts:115`. Nothing in the auth path invokes it. Additionally the only `recordLoginAttempt` call site passes `success: true` hard-coded, so *no failed attempt is ever recorded at all*; the `failedAttempts >= MAX_FAILED_ATTEMPTS` branch (line 67) is unreachable.

2. `SecurityWriteService.updateSettings` persists `require_mfa`, `max_login_attempts`, `lockout_duration_minutes`, `password_min_length`, `p
- **Failure:** A school owner opens Portal → Security Settings, sets `require_mfa: true`, `max_login_attempts: 3`, `password_min_length: 14`, and saves. `GET /security/settings` echoes the values back, so the UI shows the policy as active. In reality: no login is ever blocked for missing MFA, no account is ever locked after any number of failed passwords (the code path is unreachable), and no password rule is enforced. An attacker can password-spray every account in the tenant indefinitely with zero lockout, while the tenant's compliance screen claims a 3-attempt lockout and mandatory MFA.
- **Fix:** Either (a) wire it: call `checkAndLockAccount` from the login path with `success:false` recording on failure, and have `SecurityLockoutService` load `MAX_FAILED_ATTEMPTS`/`LOCKOUT_WINDOW_MINUTES`/`AUTO_UNLOCK_MINUTES` from `tenant_security_settings` for the user's tenant; enforce `require_mfa` in `SupabaseGuard`/session issuance and the password rules in the password-change/signup DTOs; or (b) if enforcement lives in Supabase Auth and cannot be wired, remove the settings from the portal UI/DTO so no operator believes a policy is in force that isn't.

## 99. [MEDIUM/CONFIRMED] staff-hr — GET /staff/leave/balance/:staffId performs 8 unvalidated INSERTs for a staffId that is never checked against the caller's tenant
`backend/src/staff/leave/leave-balance.service.ts:9`
- **Mechanism:** The read endpoint is write-heavy and trusts the path param:

```ts
async getBalance(staffId: string, tenantId: string) {
  const leaveTypes = ['annual','sick','maternity','paternity','unpaid','bereavement','study','other'];
  for (const leaveType of leaveTypes) {
    const balance = await this.getOrCreateBalance(staffId, leaveType, tenantId); // CREATEs on miss
```

`getOrCreateBalance` inserts `staff_leave_balances { staff_id: staffId, tenant_id: tenantId, ... }` whenever the row is absent. The only authz upstream is `LeaveSelfStaffHelper.assertManagerOrSelf`, which short-circuits for ADMIN/PRINCIPAL/HOD (`if (roles.some(r => LEAVE_MANAGER_ROLES.includes(r))) return;`) — it never verifies t
- **Failure:** An admin (or any script with an admin token) of tenant A calls `GET /staff/leave/balance/<uuid-of-tenant-B-staff>`. Eight `staff_leave_balances` rows are created in tenant A carrying tenant B's staff_id, permanently corrupting tenant A's HR ledger and creating rows that later `debitForApproval`/`adjust` upserts will keep mutating. Even with a valid in-tenant id, a mere GET (page refresh, portal poll) issues 8 sequential round-trips and writes — a read endpoint that mutates state and is trivially abusable to bloat the table with arbitrary UUIDs that happen to exist in any tenant.
- **Fix:** Before the loop, resolve the target: `const staff = await prisma.staff.findFirst({ where: { id: staffId, tenant_id: tenantId, deleted_at: null }, select: { id: true } }); if (!staff) throw new NotFoundException('Staff member not found');` (ideally inside `assertManagerOrSelf` so both `balance/:staffId` and `requests/staff/:staffId` are covered). Additionally, make `getBalance` read-only — `findMany` the existing rows and synthesize the default allocation in-memory for missing types — so materialization happens only on the write paths (createRequest/approve).

## 100. [MEDIUM/CONFIRMED] staff-hr — Approver leave queue is hard-truncated at 100 rows with no pagination — the oldest pending requests become permanently unapprovable
`backend/src/staff/leave/leave-requests-query.helper.ts:53`
- **Mechanism:** Both list queries are fixed-window, newest-first, with no page/cursor parameter and no total:

```ts
export function findAllLeaveRequests(prisma, tenantId, status?) {
  const where = { tenant_id: tenantId };
  if (status) where.status = status;
  return prisma.staff_leave_requests.findMany({ where, include: STAFF_INCLUDE, orderBy: { created_at: 'desc' }, take: 100 });
}
```

`LeaveController.findAll` exposes only `@Query('status')` — there is no page/limit to reach row 101. Because the sort is `created_at: 'desc'`, the rows that fall off the end are the OLDEST ones, i.e. exactly the requests that have been waiting longest. `findLeaveRequestsByStaff` has the same `take: 100` cap on a staff me
- **Failure:** A 150-staff secondary school opens the term; staff file leave requests over the first weeks. Once more than 100 requests exist with `status=pending` (or more than 100 total when the approver views the unfiltered queue), the earliest pending requests silently vanish from `GET /staff/leave/requests` and there is no UI affordance to reach them. Those staff never get approved or rejected; the approver sees an apparently-empty backlog and the requests sit in PENDING forever, while the staff member's own history view (`requests/staff/:staffId`) likewise truncates at 100 so they cannot even prove the request exists.
- **Fix:** Give both endpoints a validated `PaginationQueryDto` (page/limit, `@Max(100)`) and return `{ data, meta: { total, page, limit } }` using `Promise.all([findMany({ skip, take }), count({ where })])`, mirroring `StaffCoreCrudService.findAll`. Keep the deterministic tiebreaker `orderBy: [{ created_at: 'desc' }, { id: 'desc' }]` so paging is stable, and surface the total so an approver can see that a backlog exists beyond the first page.

## 101. [MEDIUM/CONFIRMED] storage-files — Soft-delete never removes the storage object; the "background GC job" it relies on does not exist, so deleted PII bytes stay retrievable forever
`backend/src/files/files-storage.service.ts:134`
- **Mechanism:** Both delete paths in scope only stamp `deleted_at` and never touch storage.

`files-storage.service.ts:134`:
```ts
await this.prisma.file_records.update({
  where: { id: fileId },
  data: { deleted_at: new Date() },
});
```
`content/content-documents.service.ts:58`:
```ts
await this.prisma.documents.updateMany({
  where: { id, tenant_id: tenantId, deleted_at: null },
  data: { deleted_at: new Date(), updated_at: new Date() },
});
```
`files-management.controller.ts:89` documents the compensating control that is supposed to make this safe:
> 'The file is not immediately removed from storage — a background job handles garbage collection after a retention period.'

That job does not exist. `gre
- **Failure:** A school admin uploads a student's medical report via POST /documents. The portal/browser (or any recipient of an earlier share) holds `https://<proj>.supabase.co/storage/v1/object/public/uploads/<tenantId>/documents/<uuid>-medical.pdf`. A parent requests erasure and the admin calls DELETE /api/v1/documents/:id, which returns `{deleted:true}` and makes the row invisible everywhere. Pasting the previously-issued URL still returns the PDF — indefinitely, because no GC job exists and no code ever calls `remove([path])` on a delete. Same for DELETE /api/v1/files/:id, where the controller explicitly promises retention-based GC that was never implemented.
- **Fix:** In `FilesStorageService.deleteFile`, after the `deleted_at` update, call `this.supabase.getClient().storage.from(STORAGE_BUCKET).remove([record.path])` and log (do not fail the request on) a storage error. In `ContentDocumentsService.remove`, derive the object path from `file_url` using the existing `deriveStoragePath` logic in `documents-manager.service.ts` (extract it to a shared helper) and issue the same `remove([path])`. If a retention window is genuinely wanted instead, implement the reaper the controller docstring claims — a scheduled task that deletes storage objects for rows with `deleted_at < now() - retention` — and only then keep the current behaviour. Also correct the `files-man

## 102. [MEDIUM/CONFIRMED] subscriptions — Entitlement and quota checks fail OPEN — one Supabase RPC error grants every tenant unlimited access to all gated features
`backend/src/entitlements/entitlements-plans.service.ts:25`
- **Mechanism:** `getTenantEntitlements()` swallows any RPC failure and substitutes a hardcoded all-enabled/unlimited entitlement set:

```ts
const response = await this.supabase.getClient().rpc('get_tenant_entitlements_v2', { p_tenant_id: tenantId });
const { error } = response;
if (error) {
  return [
    { feature_key: 'student_management', is_enabled: true, limit_value: null },
    { feature_key: 'academics', is_enabled: true, limit_value: null },
    { feature_key: 'finance', is_enabled: true, limit_value: null },
    { feature_key: 'communication', is_enabled: true, limit_value: null },
    { feature_key: 'reports', is_enabled: true, limit_value: null },
  ];
}
```

`limit_value: null` is the "unlimite
- **Failure:** The `get_tenant_entitlements_v2` / `check_quota_available` RPCs error — a Supabase blip, a permission change on the function, or the function simply not being present in an environment where migrations lag (both are called via the service_role client, so a single revoked EXECUTE grant does it). Every tenant, including Starter tenants, then reports every gated module enabled with no limit, and every non-student quota check answers `allowed:true`. The portal unlocks finance/communication/reports UI for tenants who never paid for them, and metered spend (SMS/AI) is uncapped until the RPC recovers — with nothing in the logs to say why.
- **Fix:** Fail closed on the entitlement path and make the failure loud: log the RPC error with the tenant id, and either (a) resolve entitlements from `tenant_subscription` → `plan_catalog.features` via Prisma (the same data the RPC reads, already reachable in this service) or (b) return the minimum free-tier entitlement set — never an unlimited one. In `checkQuotaFallback`, return `{ allowed: false, reason: 'Quota service unavailable' }` for counter keys it cannot actually evaluate instead of implicitly approving them, and stop hardcoding `STARTER_LIMIT` as every tenant's limit.

## 103. [MEDIUM/CONFIRMED] sync-offline — Offline clinic-visit sync UPDATE nulls every omitted clinical field (medical-record data loss)
`backend/src/sync/sync-clinic.runner.ts:35`
- **Mechanism:** `upsertClinicVisit` builds one full-record `data` object with `?? null` fallbacks for every optional column and applies it verbatim on the UPDATE branch:

```ts
const data = {
  student_id: dto.student_id,
  complaint: dto.complaint,
  ...
  diagnosis: dto.diagnosis ?? null,
  treatment: dto.treatment ?? null,
  prescription: dto.prescription ?? null,
  temperature: dto.temperature ?? null,
  blood_pressure: dto.blood_pressure ?? null,
  weight: dto.weight ?? null,
  referred_to: dto.referred_to ?? null,
  notes: dto.notes ?? null,
  status: dto.status ?? 'observation',
  attended_by: userId,
};
...
const u = await prisma.clinic_visits.update({ where: { id: existing.id }, data: { ...data, up
- **Failure:** A nurse logs a visit offline for student S (id U, complaint + temperature only); connectivity is flaky so the op stays queued. The visit is already/also on the server — e.g. a clinician online opens id U (created by an earlier successful sync, or the record is edited online while the device is offline) and records `prescription: 'Amoxicillin 250mg TDS'`, `blood_pressure: '130/85'`, `weight: 41.5`, `referred_to: 'District Hospital'`, `status: 'admitted'`. When the device reconnects, the queued op replays to POST /sync/clinic_visits (or PATCH /sync/record/clinic_visits/U). `existing` is found by id, `_base_updated_at` is absent so no 409 is raised, and the UPDATE writes prescription=NULL, bloo
- **Fix:** Apply only the keys the payload explicitly carries, mirroring the grade runner's `points` handling: build the update data from `dto` with a per-key `...(dto.x !== undefined ? { x: dto.x } : {})` spread (keeping the `?? null` full-record shape for the CREATE branch only). Additionally require/propagate `_base_updated_at` on the clinic op builder so `assertNoConflict` can 409 a stale replay instead of letting it win.

## 104. [MEDIUM/CONFIRMED] sync-offline — Sync clinic-visit UPDATE re-attributes attended_by to whoever synced the edit
`backend/src/sync/sync-clinic.runner.ts:56`
- **Mechanism:** The same `data` object sets `attended_by: userId` and is applied on the UPDATE branch, so any sync-side edit rewrites the clinician recorded on an existing visit. The online path is deliberately different: `backend/src/clinic-visits/clinic-visits.service.ts:128` only touches the column when the caller explicitly sends it (`if (dto.attended_by !== undefined) await assertProfileInTenant(...)`), so an online PATCH preserves the original attending clinician. `SyncPushClinicVisitDto` has no `attended_by` field at all, meaning the sync path has no way to preserve it — it always overwrites. There is also no per-record ownership check here (unlike `upsertSecurityRound`, which 403s a non-privileged o
- **Failure:** Nurse A attends student S and the visit is created online with `attended_by = Nurse A`. Nurse B later edits the visit from the offline-capable app (or replays a queued op for that id). The sync update sets `attended_by = Nurse B`. The clinic history, the `attended_by` filter used by `list` (clinic-visits.service.ts:96) and any accountability report now name the wrong clinician for a medical encounter, with no audit trail of the original attendee (the audit entry only records `{ via: 'offline-sync' }`).
- **Fix:** On the UPDATE branch, do not write `attended_by` (leave the stored value); set it to `userId` only in the CREATE branch. If clients need to reassign it, add an explicit optional `attended_by` to `SyncPushClinicVisitDto` and validate it with `assertProfileInTenant`, matching the online service.

## 105. [MEDIUM/CONFIRMED] teacher — createHomework has no object-level authz — any teacher can post homework into any class/subject in the tenant
`backend/src/teacher/teacher-lms.service.ts:78`
- **Mechanism:** `TeacherLmsService.createHomework` validates only that the client-supplied FKs exist in the caller's tenant:

```ts
const [cls, subj] = await Promise.all([
  this.prisma.classes.findFirst({ where: { id: data.class_id, tenant_id: data.tenant_id }, select: { id: true } }),
  this.prisma.subjects.findFirst({ where: { id: data.subject_id, tenant_id: data.tenant_id }, select: { id: true } }),
]);
if (!cls) throw new NotFoundException('Class not found');
if (!subj) throw new NotFoundException('Subject not found');
return this.prisma.lms_assignments.create({ data: { ...class_id, subject_id, created_by, tenant_id } });
```

There is NO check that the caller actually teaches that (class, subject). Th
- **Failure:** A plain TEACHER in tenant A calls `POST /teacher/homework` with `{ title: "Exam cancelled — no need to study", class_id: <any classes.id in tenant A>, subject_id: <any subjects.id in tenant A> }`. Class/subject ids are readily enumerable from `GET /teacher/classes-subjects`, the timetable, and portal dropdowns. The row is created with the attacker's `created_by`, and every student/parent in that unrelated class sees the homework item in the native app's coursework feed with a fabricated due date. The victim class's own teacher cannot see or delete it, because `getHomework` filters `created_by: userId` — so the bogus assignment is invisible to the legitimate owner and to admins using the teac
- **Fix:** Thread the caller into the write and reuse the existing gate. In `teacher-homework.controller.ts` pass `{ userId: req.user.sub, roles: req.userRoles }`, and in `TeacherLmsService.createHomework` call `assertCallerCanMutateAssessment(this.prisma, { class_section_id: data.class_id, subject_id: data.subject_id }, data.tenant_id, caller)` (or `assertClassSubjectAccess` from `teacher-grade-refs.guard.ts`) immediately after the FK-tenant check, so privileged roles bypass and a plain teacher is bound to a (class, subject) they are assigned to.

## 106. [MEDIUM/CONFIRMED] transport — DELETE /transport/vehicles/:id silently CASCADE-destroys all fuel-spend and trip history for that vehicle (no dependency guard)
`backend/src/transport/transport-fleet.service.ts:114`
- **Mechanism:** `deleteVehicle` performs an unguarded hard delete:

```ts
async deleteVehicle(id: string, tenantId: string) {
  await this.findVehicleById(id, tenantId);
  return this.prisma.transport_vehicles.deleteMany({
    where: { id, tenant_id: tenantId },
  });
}
```

The applied DDL (supabase/migrations/20260714091000_create_transport_trips_fuel_logs.sql) declares BOTH dependent tables as ON DELETE CASCADE:

```sql
CREATE TABLE ... public.fuel_logs (
  vehicle_id uuid NOT NULL REFERENCES public.transport_vehicles(id) ON DELETE CASCADE,
  liters numeric(10,2) NOT NULL,
  cost   numeric(12,2) NOT NULL, ...)
CREATE TABLE ... public.transport_trips (
  vehicle_id uuid NOT NULL REFERENCES public.transpor
- **Failure:** A school ADMIN sells/decommissions bus KDA-123X and calls DELETE /transport/vehicles/<id> (the endpoint is @Roles(UserRole.ADMIN), reachable by any tenant admin). Postgres cascades: all 340 fuel_logs rows for that bus (a year of diesel spend, e.g. 340 × ~6,800 KES) and all its transport_trips rows are permanently deleted. The transport expense report and the officer dashboard's fuel totals silently drop that spend; there is no soft-delete and no backup path in the request, so the financial history is unrecoverable.
- **Fix:** Mirror the route-delete guard: before deleting, count dependents in the caller's tenant and refuse when non-zero, e.g. in `deleteVehicle` add `const [fuel, trips] = await Promise.all([this.prisma.fuel_logs.count({ where: { vehicle_id: id, tenant_id: tenantId } }), this.prisma.transport_trips.count({ where: { vehicle_id: id, tenant_id: tenantId } })]); if (fuel + trips > 0) throw new ConflictException(...)`. Better still, retire vehicles via a status change (`status: 'retired'`) instead of a hard delete, and relax the fuel_logs/transport_trips FKs off CASCADE so financial history can never be cascade-erased.

## 107. [MEDIUM/CONFIRMED] transport — deleteRouteStop silently nulls the pickup stop of every student assigned to it (guarded on routes, unguarded on stops)
`backend/src/transport/transport-routes.service.ts:161`
- **Mechanism:** ```ts
async deleteRouteStop(id: string, tenantId: string) {
  const stop = await this.prisma.route_stops.findFirst({
    where: { id, transport_routes: { tenant_id: tenantId } },
  });
  if (!stop) throw new NotFoundException('Route stop not found');
  return this.prisma.route_stops.deleteMany({ where: { id, tenant_id: tenantId } });
}
```

`transport_assignments.route_stops` is declared `onDelete: SetNull` (schema.prisma: `route_stops route_stops? @relation(fields: [stop_id], references: [id], onDelete: SetNull, ...)`). Deleting a stop therefore blanks `stop_id` on every active student assignment that referenced it, with no count check and no response signal — the API returns 200 and the po
- **Failure:** An ADMIN tidies up a route and deletes the stop 'Westlands Junction'. The 12 students actively assigned to that stop have `stop_id` silently set to NULL. The driver's stop-by-stop roster (findRouteById includes `route_stops` and the assignments) no longer shows where those 12 children board; nobody is notified and there is no error to act on. Recovery requires manually re-identifying and re-assigning each affected child.
- **Fix:** Before deleting, count active dependents and refuse (or require an explicit reassignment target): `const riders = await this.prisma.transport_assignments.count({ where: { stop_id: id, is_active: true, tenant_id: tenantId } }); if (riders > 0) throw new ConflictException(...)`. Also drop `tenant_id: tenantId` from the deleteMany where-clause (ownership is already proven via the route relation) or assert `result.count === 1`, so a NULL-tenant legacy stop cannot produce a 200 that deleted nothing.

## 108. [MEDIUM/CONFIRMED] tvet — approveLogbookEntry destroys the supervisor's written feedback by overwriting supervisor_comments with a UUID string
`backend/src/tvet/tvet-logbook.service.ts:160`
- **Mechanism:** `approveLogbookEntry` reuses the free-text feedback column as its approval flag:

```ts
    return this.prisma.attachment_logbooks.update({
      where: { id },
      data: { supervisor_comments: `Approved by ${approverId}` },
    });
```

`supervisor_comments` is the industrial supervisor's substantive assessment of the trainee's week (written via the staff-only branch of `updateLogbookEntry`/`createLogbookEntry`, which explicitly strips it from student callers to protect it as an attestation). There is no separate approved/approved_by/approved_at column on `attachment_logbooks`, so the approval write clobbers it unconditionally. `approverId` is `req.user?.sub` — a raw auth UUID — so the re
- **Failure:** A TVET supervisor PATCHes `/tvet/logbook/:id` with `supervisor_comments: 'Good welding technique but must improve PPE discipline; repeat butt-weld exercise next week.'` Then they (or any TEACHER/ADMIN in the tenant) click Approve, hitting `POST /tvet/logbook/:id/approve`. The narrative feedback is permanently replaced by `Approved by 3f2a…-9c1b`. The trainee's logbook — the artefact used for their industrial-attachment assessment — loses its only qualitative record, unrecoverably. Conversely, any entry that already has comments is invisible to `getPendingLogbooksCount` (non-null), so genuinely unapproved entries never surface on the supervisor's pending queue.
- **Fix:** Stop writing the approval into `supervisor_comments`. Add dedicated columns (`approved_at timestamptz`, `approved_by uuid`) via a migration and set those in `approveLogbookEntry`, leaving `supervisor_comments` untouched; update `getPendingLogbooksCount` to count `approved_at: null` instead of `supervisor_comments: null`. Until the migration lands, at minimum append rather than replace (`supervisor_comments: existing.supervisor_comments ? `${existing.supervisor_comments}\n\n[Approved]` : '[Approved]'`) so no supervisor text is lost.

## 109. [MEDIUM/CONFIRMED] university — createTimetableEntry writes a client-supplied course_offering_id with no tenant guard, unlike every sibling FK in the same method
`backend/src/university/university-exams.service.ts:188`
- **Mechanism:** The method guards two of its three client FKs and silently trusts the third:

```ts
const period = await this.prisma.university_exam_periods.findFirst({
  where: { id: dto.exam_period_id, tenant_id: tenantId }, ... });
if (!period) throw new NotFoundException('Exam period not found for this tenant');
await assertExamVenueInTenant(this.prisma, tenantId, dto.exam_venue_id);
...
return this.prisma.university_exam_timetable.create({
  data: { tenant_id: tenantId, exam_period_id: dto.exam_period_id,
          course_offering_id: dto.course_offering_id,   // never validated
          ... } });
```

`course_offerings` is a tenant-scoped table (`tenant_id String @db.Uuid` in schema.prisma) and Prism
- **Failure:** An EXAM_OFFICER in tenant A (or any of EXAM_ADMIN_ROLES) POSTs /university/exams/timetable with `course_offering_id` set to a UUID belonging to tenant B — or, far more commonly, to a stale/deleted offering. The row is accepted with 201. The dedup key on the next line (`tenant_id + exam_period_id + course_offering_id`) then treats it as a distinct slot, and GET /university/exams/timetable returns a scheduled exam whose course cannot be resolved against the tenant's own offerings, i.e. an exam slot with no course on the published timetable. There is no read-join, so this is corruption/unschedulable-exam rather than PII disclosure.
- **Fix:** Add the missing guard alongside the venue one, e.g. in university-exams.helpers.ts: `const offering = await prisma.course_offerings.findFirst({ where: { id: dto.course_offering_id, tenant_id: tenantId }, select: { id: true } }); if (!offering) throw new NotFoundException('Course offering not found for this tenant');` — called before the dedup lookup.

## 110. [MEDIUM/CONFIRMED] users-profiles — POST /users/me/password-changed clears must_change_password without any proof the password actually changed — forced rotation is bypassable with an empty body
`backend/src/users/users.controller.ts:137`
- **Mechanism:** The handler treats the client's word as proof:

```ts
if (body?.newPassword) {
  const result = PasswordPolicy.validate(body.newPassword);
  ...
}
...
await this.usersService.clearMustChangePassword(user.sub);
return { success: true };
```

`newPassword` is optional, is only policy-checked, and is **never applied** — the backend never calls Supabase to change the credential and never verifies that `auth.users` password/`updated_at` changed. `clearMustChangePassword` unconditionally sets `must_change_password: false`. The route is `@SkipRoles()` + `@AllowPasswordChange()`, so it is explicitly reachable while the `MustChangePasswordGuard` is 403-ing everything else — i.e. reachable by exactly 
- **Failure:** An admin provisions a staff/parent account with a temporary password (commonly handed out on paper or by SMS in this deployment context) and `must_change_password = true`. The holder of that temp credential — the intended user, or anyone who saw the SMS/slip — sends `POST /users/me/password-changed` with `{}` using their bearer token. The flag clears, the MustChangePasswordGuard stops blocking, and the account keeps the shared temporary password indefinitely while the admin UI reports the rotation as completed.
- **Fix:** Make the endpoint perform (or verify) the change rather than record an assertion: require `newPassword`, and either call the Supabase Admin API `updateUserById` server-side inside this handler and only clear the flag when that call succeeds, or re-read `auth_users.updated_at`/`encrypted_password` hash and require it to have changed after the flag was set. Keep `@AllowPasswordChange()` so the route stays reachable, but never clear `must_change_password` on an unverified client claim.

## 111. [LOW/PLAUSIBLE] activities-events — recordSessionAttendance silently discards the entire per-student attendee list and overwrites a session's cancellation marker
`backend/src/activities/activities-sessions.service.ts:130`
- **Mechanism:** The endpoint accepts a fully-validated roster — `RecordSessionAttendanceDto.attendees` is an array of `SessionAttendeeDto { @IsUUID() studentId; @IsBoolean() present }`, capped at 500 — and the service reduces it to two integers before throwing the data away:

```ts
const presentCount = attendees.filter((a) => a.present).length;
const totalCount = attendees.length;
return this.prisma.activity_sessions.update({
  where: { id: sessionId },
  data: {
    attendance_taken: true,
    outcome: `Attendance: ${presentCount}/${totalCount} present`,
  },
});
```

No per-student row is written anywhere — there is no attendance child table for activity_sessions in schema.prisma (the model carries only `
- **Failure:** Two reachable failures. (a) A teacher marks the Chess Club session roster on the native app: 18 students, 4 absent. The API returns 201 and the session row shows 'Attendance: 14/18 present'. A week later the coordinator needs to know WHICH four students missed the session (parental follow-up, activity-credit eligibility, safeguarding record) — the names were never persisted and cannot be reconstructed. Re-submitting is impossible because the source data only ever lived in the request body. (b) A session is cancelled: POST /activities/sessions/:id/cancel with reason 'coach unavailable' sets outcome = 'CANCELLED: coach unavailable'. A teacher who has not refreshed then submits attendance for t
- **Fix:** Persist the roster: add an `activity_session_attendance` table (tenant_id, session_id, student_id, present, recorded_by, recorded_at, @@unique([session_id, student_id])) via supabase/migrations, validate every incoming studentId in-tenant (mirroring `enrollStudent`'s students.findFirst tenant guard, since Prisma bypasses RLS), and upsert the rows plus the `attendance_taken` flag inside one `$transaction` so a partial write can't leave attendance_taken=true with no rows. Stop writing the summary into `outcome`: derive present/total on read, or store it in a dedicated column. Independently, guard the transition — refuse (409) to record attendance on a session whose outcome already starts with 

## 112. [LOW/PLAUSIBLE] activities-events — findSessions: supplying fromDate/toDate silently discards the `upcoming` filter, leaking past sessions into the upcoming list
`backend/src/activities/activities-sessions.service.ts:73`
- **Mechanism:** The two date predicates are built as independent assignments to the same key, and the second one destroys the first:

```ts
if (filters?.upcoming) {
  where.session_date = {
    gte: await startOfTenantLocalDay(this.prisma, tenantId),
  };
}
if (filters?.fromDate || filters?.toDate) {
  where.session_date = {};          // <- wipes the `upcoming` gte
  if (filters?.fromDate) where.session_date.gte = filters.fromDate;
  if (filters?.toDate) where.session_date.lte = filters.toDate;
}
```

The controller populates all three from the same query string — `findSessions(tenantId, { activityId, fromDate: query.fromDate ? new Date(query.fromDate) : undefined, toDate: ..., upcoming: query.upcoming ===
- **Failure:** The portal's activity calendar renders an 'upcoming sessions, next 30 days' widget and issues GET /activities/sessions/list?upcoming=true&toDate=2026-08-23. The `upcoming` branch sets `session_date >= today`, then the `toDate` branch replaces the whole predicate with `{ lte: 2026-08-23 }`. The query now matches every session the tenant has ever held, ordered `session_date: 'asc'`, capped at `take: 100` — so the widget fills entirely with the 100 OLDEST historical sessions and shows zero of the actual upcoming ones. To the user the upcoming-sessions panel simply displays last year's sessions with no error.
- **Fix:** Merge the predicates into a single object instead of reassigning: build `const dateFilter: Prisma.DateTimeFilter = {}`, set `dateFilter.gte` from `startOfTenantLocalDay` when `upcoming`, then apply `fromDate` as `gte: max(existing gte, fromDate)` and `toDate` as `lte`, and assign `where.session_date = dateFilter` once if non-empty. Also reject `fromDate > toDate` with a BadRequestException rather than silently returning an empty page.

## 113. [LOW/CONFIRMED] admin-misc — addAttendees writes a client-supplied user_id onto the event roster without tenant validation
`backend/src/misc/misc-events.service.ts:93`
- **Mechanism:** addAttendees validates the event (`assertEvent(eventId, tenantId)`) but never validates the attendee identities: `tx.event_attendees.create({ data: { tenant_id: tenantId, event_id: eventId, user_id: a.user_id ?? null, attendee_type: a.attendee_type, response_status: a.response_status ?? null, attended: a.attended ?? false } })`. AddEventAttendeesDto carries user_id straight from the body, and with service_role Prisma bypassing RLS nothing checks that the profile belongs to tenantId. Reachable by TEACHER/HOD/PRINCIPAL/ADMIN/DEPUTY_PRINCIPAL via POST /calendar/events/:eventId/attendees (misc-calendar-attendees.controller.ts). The dedup pre-read also only skips rows that already exist for those
- **Failure:** A teacher at tenant A posts a roster containing another tenant's user uuid (harvested from any cross-tenant leak or brute-forced). The attendee row is created in tenant A and returned by GET /calendar/events/:eventId/attendees, so tenant A's roster now permanently references a foreign user; if event notification/roster export work is ever wired to event_attendees.user_id (event_reminders already stores a channel), the foreign user becomes a delivery target for another tenant's event.
- **Fix:** Batch-validate the incoming user ids before the transaction -- `const valid = await this.prisma.profiles.findMany({ where: { id: { in: userIds }, tenant_id: tenantId }, select: { id: true } })` -- and reject (BadRequest/NotFound) any attendee whose user_id is not in the returned set, matching the assertStudentInTenant/assertClass pattern used elsewhere in this module.

## 114. [LOW/CONFIRMED] backup — Last-backup time is held in a per-process in-memory Map, so on serverless the status endpoint reports wrong/never-backed-up state
`backend/src/backup/backup-export.service.ts:49`
- **Mechanism:** ```ts
/** Track last backup time per tenant in memory. */
private readonly lastBackupTimes = new Map<string, Date>();
```

`BackupService.getStatus` reads this Map (`this.exportSvc.getLastBackup(tenantId)`) as the sole source of `lastBackupAt`. The backend is deployed as Vercel serverless functions: each cold start gets a fresh empty Map, and concurrent instances never share it.
- **Failure:** An admin runs an export successfully; the request that served it stamped the Map in instance A. A minute later the status page is served by instance B (or by A after a cold start) and shows `lastBackupAt: null` — 'no backup has ever been taken'. The admin either believes backups are broken and re-exports repeatedly, or — worse in the opposite direction — a stale warm instance keeps reporting a recent successful backup after later exports have been failing. Backup freshness is compliance-relevant state and is currently unreliable.
- **Fix:** Persist backup runs to a table (tenant_id, exported_at, total_records, complete, actor) and have `getStatus` read the latest row for the tenant. This also gives the destructive export/restore operations the audit trail they currently lack.

## 115. [LOW/PLAUSIBLE] boarding — createMessBill has no duplicate/idempotency guard — a retried submit double-bills a boarder
`backend/src/boarding/boarding-exeat.service.ts:155`
- **Mechanism:** ```ts
async createMessBill(data: Prisma.mess_billsUncheckedCreateInput) {
  assertMessBillBounds(data);
  const allocation = await this.prisma.hostel_allocations.findFirst({
    where: { id: data.hostel_allocation_id, tenant_id: data.tenant_id }, select: { id: true },
  });
  if (!allocation) throw new NotFoundException('Hostel allocation not found');
  return this.prisma.mess_bills.create({ data });
}
```

`model mess_bills` in schema.prisma has NO unique constraint (only plain indexes on tenant_id, hostel_allocation_id, payment_status, and the period pair), and the controller (POST /boarding/mess-bills, ADMIN/FINANCE) supplies no idempotency key. The same money-facing write is guarded else
- **Failure:** A finance officer double-clicks Create on the mess-bill dialog, or the mobile/portal request is retried after a timeout on a 3G link. Two mess_bills rows are inserted with identical tenant_id, hostel_allocation_id, billing_period_start/end and total_amount. GET /boarding/mess-bills then lists both, and the boarder's guardian is billed twice for the same feeding period; there is no unique constraint or update path to collapse them, so it must be cleaned up in the database.
- **Fix:** Before the create, short-circuit on the natural key: `findFirst({ where: { tenant_id, hostel_allocation_id, billing_period_start, billing_period_end } })` and return the existing bill if present (matching the R78 exeat pattern). Follow with an owner-gated `CREATE UNIQUE INDEX ... ON mess_bills (tenant_id, hostel_allocation_id, billing_period_start, billing_period_end)` to close the TOCTOU window, as was done for hostel_attendance in docs/audit/proposed-migrations/r77_idempotency_unique_indexes.sql.

## 116. [LOW/PLAUSIBLE] calendar-billing — Academic-year calendar creation is neither atomic nor idempotent — a retry duplicates the whole year
`backend/src/calendar/calendar-academic.service.ts:23`
- **Mechanism:** `createAcademicYearCalendar` issues one awaited insert per term/holiday in a bare loop:

```ts
for (const term of academicYear.terms) {
  events.push(
    await this.eventsService.createEvent({ tenantId, title: term.name, ... type: 'academic', ... }),
  );
}
```

There is no `prisma.$transaction`, no find-then-skip/upsert on `(tenant_id, title, start_date, event_type)`, and no idempotency key on `POST /calendar/academic-year`. `createEvent` wraps every DB error in a `BadRequestException` (calendar-events.service.ts:84-88), so a failure on element N surfaces to the client as a plain 400 while elements 1..N-1 stay committed.
- **Failure:** An admin submits an academic year with 3 terms. Term 1 and Term 2 insert; the third insert hits a pool timeout / connection reset (Vercel serverless + Supabase pooler) and the request returns 400 'Failed to create calendar event'. The admin, seeing an error, resubmits — now the tenant's calendar contains Term 1 and Term 2 twice plus Term 3. The same duplication happens on any double-click or client retry of a request that actually succeeded but timed out at the gateway. Duplicates then propagate into `GET /calendar/events`, the upcoming-events widget and the `.ics` export, and can only be removed one-by-one by an ADMIN/PRINCIPAL via DELETE.
- **Fix:** Wrap the whole loop in `this.prisma.$transaction(async (tx) => ...)` so a partial failure rolls back, and make it idempotent — either `createMany({ skipDuplicates: true })` behind a unique index on `(tenant_id, event_type, title, start_date)`, or an explicit pre-check that skips terms/holidays already present for that tenant and date range.

## 117. [LOW/PLAUSIBLE] clinic-medical — Coverage report silently omits requested vaccines with zero vaccinated students instead of reporting 0%
`backend/src/immunizations/immunizations.service.ts:162`
- **Mechanism:** `coverage` builds the result only by iterating vaccines discovered in the record set:

```ts
for (const [vaccine, students] of byVaccine) {
  const vaccinated = students.size;
  result[vaccine] = { total: totalStudents, vaccinated, rate: ... };
}
```

`vaccineNames` is used purely as a filter (`where.vaccine_name = { in: vaccineNames }`); a requested vaccine with no matching rows — or whose only recipients were all soft-deleted students (filtered out by `if (!liveIds.has(r.student_id)) continue;`) — never becomes a key, so it is absent from the response rather than present with `rate: 0`.
- **Failure:** A nurse checks measles coverage before an outbreak-response campaign: `GET /immunizations/coverage?vaccines=Measles,BCG`. No measles doses have been recorded yet, so the response contains only `BCG` and the portal renders nothing for Measles. The 0%-coverage vaccine — the one that actually needs action — is indistinguishable from a UI/filter glitch, and a nurse can read the absence as 'nothing to do'.
- **Fix:** Seed `result` with a zero entry for every name in `vaccineNames` before the aggregation loop (`{ total: totalStudents, vaccinated: 0, rate: 0 }`), then overwrite with computed values.

## 118. [LOW/PLAUSIBLE] common-cache — Unauthenticated, throttle-exempt /health/detailed issues a DB query — free amplification into the serverless Prisma pool
`backend/src/common/health.controller.ts:38`
- **Mechanism:** HealthController is decorated `@SkipThrottle()` and `@SkipSubscription()` at the class level (lines 12-13). `getDetailedHealth` has NO `@UseGuards(...)` — unlike its siblings `getDatabaseConnectivity` (line 73) and `getDatabaseHealth` (line 89), which both carry `@UseGuards(SupabaseGuard)`. So it is reachable anonymously, and because of the class-level @SkipThrottle the global AppThrottlerGuard never meters it. Each call performs `await this.prisma.$queryRaw`SELECT 1`` (line 42), taking a connection out of the pool.
- **Failure:** An anonymous attacker issues sustained concurrent GETs to /health/detailed. Each one checks out a Prisma connection on a serverless instance with no rate limit at all, so the Postgres connection pool (and Supabase's connection ceiling) can be saturated by unauthenticated traffic, degrading or stalling real authenticated requests. The same response also discloses `version` (npm_package_version) and process `uptime` to anonymous callers.
- **Fix:** Drop the DB round-trip from the anonymous path, or meter it: either move `SELECT 1` behind auth and let the anonymous `detailed` check report a cached/last-known DB status, or remove the blanket class-level @SkipThrottle and apply @SkipThrottle only to the trivial `@Get()` liveness probe while giving `detailed` a dedicated throttle bucket (e.g. @Throttle({ default: { limit: 12, ttl: 60000 } })). Also drop `version` from the unauthenticated payload.

## 119. [LOW/PLAUSIBLE] communication — Delivery tracking writes to an arbitrary recipient row, corrupting per-recipient delivery state
`backend/src/communication/communication-delivery.service.ts:62`
- **Mechanism:** `track()` picks the FIRST recipient row of the communication with no ordering and no recipient identity, then overwrites it:

```ts
const existing = await this.prisma.communication_recipients.findFirst({
  where: { tenant_id: tenantId, communication_id: dto.messageId },
  select: { id: true },
});
...
const row = existing
  ? await this.prisma.communication_recipients.update({ where: { id: existing.id }, data: patch })
  : await this.prisma.communication_recipients.create({
      data: { tenant_id: tenantId, communication_id: dto.messageId, ... },
    });
```

`TrackDeliveryDto` carries no recipient identifier at all, and `getDeliveryStatus` mirrors the same arbitrary-row read (`findFirst ..
- **Failure:** An admin sends a communication to 400 parents. The portal/provider callback posts `{ messageId, status: 'failed', errorMessage }` for a bounced recipient; the write lands on whichever row `findFirst` returns — typically the first-created, entirely different parent — flipping that parent's `delivery_status` from 'sent' to 'failed' while the actually-bounced parent still shows 'sent'. The dashboard (`listRecipients`, and `fetchRecipientCounts` used by the compose list `_count`) then reports the wrong parent as undelivered, and a retry is issued for the wrong recipient. Separately, POSTing `track` with a random UUID as `messageId` inserts a null-recipient row that inflates that tenant's recipie
- **Fix:** Add a required `recipientId` (or `recipient_id`) to `TrackDeliveryDto` and update by `{ id: recipientId, tenant_id, communication_id: dto.messageId }` via `updateMany` (404 when count===0). Drop the blind create branch, or gate it behind a verified `communications.findFirst({ where: { id: dto.messageId, tenant_id } })` existence check so a foreign/nonexistent communication id is rejected with 404 instead of silently creating an orphan row.

## 120. [LOW/CONFIRMED] counseling-disciplinary — scheduleHearing writes a client-supplied presided_by user id without a tenant check (only FK existence is required)
`backend/src/disciplinary/disciplinary-hearings.service.ts:27`
- **Mechanism:** Every other client-supplied FK in this module is tenant-validated before the write — `assertIncidentInTenant`, `assertStudentInTenant`, `assertHearingInTenant`, and counseling's `assertStaffInTenant`/`assertProfileInTenant`, all documented as "the DB role bypasses RLS and a raw FK only requires the parent row to exist in SOME tenant". `presided_by` is exempted:

```ts
await assertIncidentInTenant(this.prisma, data.tenant_id, data.incident_id);
const { hearing_time, ...rest } = data;
return this.prisma.disciplinary_hearings.create({ data: { ...rest, hearing_time: toHearingTime(hearing_time as string) } });
```

CreateHearingDto accepts it as a bare uuid:

```ts
@ApiPropertyOptional({ descript
- **Failure:** A tenant-A admin (or a scripted client replaying a body captured elsewhere) POSTs /disciplinary/hearings with presided_by set to a user id belonging to tenant B. The row is created 201 with tenant_id=A but presided_by pointing at a foreign user. The hearing record now attributes a disciplinary ruling to a person who does not exist in that school — unfalsifiable attribution on a legal record, and any future read that joins the `users` relation (the include is one line away, as findSanctions/findHearings already join students) would surface the foreign user's PII cross-tenant.
- **Fix:** Add a `assertProfileInTenant`-style guard (counseling.helpers.ts already has one for the `users`/profiles id space) in scheduleHearing before the create: `await assertProfileInTenant(this.prisma, data.tenant_id, data.presided_by as string | null)`. Do the same for any future PATCH that starts accepting presided_by.

## 121. [LOW/PLAUSIBLE] edge-auth-onboarding — Role-write failure on the existing-account path leaves the user re-homed into the new tenant with zero roles and their original tenant_id permanently destroyed
`supabase/functions/accept-invitation/index.ts:235`
- **Mechanism:** The profile upsert unconditionally overwrites the existing account's `tenant_id` (line 208):

```ts
const { error: profileError } = await supabase.from("profiles").upsert({
  id: userId,
  tenant_id: invitation.tenant_id,
  email: invitation.email,
  full_name: fullName,
  status: "active",
});
```
If the subsequent `user_roles` upsert fails, the only compensation is `rollbackOrphanUser()`:
```ts
if (roleError) {
  await rollbackOrphanUser();   // line 235
  return ... 500 "Failed to assign role"
}
```
and that helper is an explicit no-op for this branch — `if (!createdNewUserId) return;`, and `createdNewUserId` is only set inside the `else` (new-user) branch at line ~180. So on the existing
- **Failure:** A teacher with an existing account in tenant A accepts an invitation to tenant B. The profile upsert commits (tenant_id A -> B). The `user_roles` upsert then fails (unique/enum/FK constraint on `role`, or a transient error). The endpoint returns 500. The teacher is now in tenant B with no role — every role-gated screen denies them — and their tenant A membership is gone with no record of what it was. Retrying does not help: the invitation is still `pending` and the role write keeps failing, while tenant A's data is unrecoverable without a manual DB fix.
- **Fix:** Read and retain the existing profile's `tenant_id` (and `status`) before the upsert on the existing-account path, and extend the rollback so `roleError`/`acceptError` restores those prior values — mirroring the profile-revert-then-tenant-delete ordering in onboarding-standalone/index.ts.

## 122. [LOW/PLAUSIBLE] edge-comms-cron — Unchecked fee_reminder_logs insert silently destroys the ONLY same-day duplicate-reminder guard
`supabase/functions/process-fee-reminders/index.ts:196`
- **Mechanism:** The function's own comment at line 118-120 states: "fee_reminder_logs has no unique constraint, so this is the only dedup backstop." The dedup read at 136-145 looks for a prior row:
```ts
const { data: priorSent } = await supabase
  .from("fee_reminder_logs")
  .select("id")
  ... .eq("status", "sent").gte("sent_at", todayStartIso)
```
but the write that creates that row is fire-and-forget (line 196):
```ts
await supabase.from("fee_reminder_logs").insert({
  tenant_id: rule.tenant_id,
  rule_id: rule.id,
  ...
});
```
No `{ error }` destructure. supabase-js resolves with `{ error }` and never throws, so a rejected insert (RLS/constraint/transient PostgREST failure) is invisible — `results.re
- **Failure:** The cron tick sends the SMS successfully, then the fee_reminder_logs insert fails (e.g. transient PostgREST/DB error). The run reports success. On the next tick or manual re-trigger the same day, the dedup SELECT finds no 'sent' row, so the identical fee reminder is dispatched again to the same guardian — billable SMS charged twice per re-run, parents receive duplicate 'your fee is overdue' messages, and there is no audit row explaining either send. Because there is no unique index, nothing downstream catches it.
- **Fix:** Destructure and check the insert: `const { error: logErr } = await supabase.from('fee_reminder_logs').insert({...}); if (logErr) { results.errors.push(...); results.reminders_failed++; }` — and, since the log row is load-bearing for idempotency rather than telemetry, add a partial unique index on `(tenant_id, rule_id, invoice_id, date(sent_at)) WHERE status = 'sent'` so a lost log can never authorize a second send.

## 123. [LOW/PLAUSIBLE] edge-comms-cron — Out-of-order/redelivered WhatsApp status callback regresses a delivered message back to 'sent' and NULLs delivered_at
`supabase/functions/whatsapp-webhook/index.ts:168`
- **Mechanism:** The status handler unconditionally overwrites both the status and delivered_at with no ordering guard (lines 166-178):
```ts
const { error } = await supabase
  .from("communication_logs")
  .update({
    status: status.status,
    error_message: errorMessage,
    delivered_at:
      status.status === "delivered" || status.status === "read"
        ? new Date(Number(status.timestamp) * 1000).toISOString()
        : null,
  })
  .eq("provider_message_id", status.id);
```
Meta does not guarantee status ordering, and this function actively manufactures redelivery: it returns 503 for the WHOLE batch whenever any inbound message is unattributed (`inboundPersistFailed` at 253-261), so Meta re-sends
- **Failure:** Batch A carries `status: 'sent'` for wamid X plus an inbound message from a phone_number_id with no whatsapp_settings row -> the function 503s after applying the 'sent' update. Meanwhile batch B arrives with `status: 'delivered'` for X and is applied (delivered_at set). Meta then redelivers batch A; the 'sent' update runs again and writes `delivered_at: null`, reverting X to 'sent'. The comms log and any delivery/compliance reporting built on it now claim a message that WhatsApp confirmed delivered was never delivered — and a 'failed' redelivery would likewise overwrite a real 'read'.
- **Fix:** Make the status write monotonic: rank the statuses (`sent` < `delivered` < `read`, with `failed` terminal only when no later success exists) and apply the update with a guard on the current value, e.g. `.eq('provider_message_id', status.id).in('status', <statuses strictly lower than the incoming one>)`. Never write `delivered_at: null` — omit the key entirely when the incoming status is not `delivered`/`read` so an earlier callback cannot erase a recorded delivery timestamp.

## 124. [LOW/PLAUSIBLE] enrollments-academic — batchWithdraw has no active-status guard — it overwrites terminal enrolments (transferred/completed) and destroys their transfer_details chain
`backend/src/enrollments/enrollments-bulk.service.ts:177`
- **Mechanism:** The single-row path routes through `applyActiveTransition(...)` whose where-clause includes `status: { in: ENROLLED_STATUSES }` so a terminal row yields count===0 → 409. batchWithdraw's updateMany omits that filter entirely: `where: { id: { in: matchedIds }, tenant_id: tenantId, deleted_at: null }, data: { status: 'withdrawn', transfer_details: { withdrawal_reason: reason, withdrawn_at: ... } }`. The ownership findMany above it likewise filters only on `deleted_at: null` and `tenant_id`. `transfer_details` is replaced wholesale, so the `transferred_to` back-pointer written by transfer() is erased.
- **Failure:** A student was transferred from section A to section B: the A row is status='transferred' with transfer_details.transferred_to = <B enrolment>. An admin opens the enrolment list for class A (which lists non-enrolled statuses too — EnrollmentsListsService.findByClass accepts status='transferred'), selects rows and POSTs /enrollments/batch-withdraw. The A row is flipped to 'withdrawn' and its transferred_to link is overwritten with a withdrawal_reason — the student now reads as withdrawn in the history chain while still actively enrolled in B, and the transfer audit trail is unrecoverable. The same call silently re-stamps 'completed' (graduated/promoted) enrolments as withdrawn, corrupting prom
- **Fix:** Add `status: { in: ENROLLED_STATUSES }` to BOTH the ownership findMany and the updateMany in batchWithdraw, and report ids that matched on id+tenant but not on status as `{ success: false, error: 'enrollment is not active' }` — matching the 409 semantics applyActiveTransition already enforces on the single-row path. Merge rather than replace transfer_details if the terminal record must be preserved.

## 125. [LOW/PLAUSIBLE] export-import — Grades export emits no student identifier — an unfiltered export produces an anonymous, unusable grade file
`backend/src/export/export-grades.controller.ts:113`
- **Mechanism:** `studentId` is an optional query param (`export-grades.controller.ts:95-97`), but the flattened row shape carries only subject/score/grade/comments:
```ts
const flattenedGrades = (grades || []).map((g: Record<string, unknown>) => {
  const subjects = g.subjects as Record<string, unknown> | undefined;
  return {
    subject_name: asString(subjects?.name, 'N/A'),
    score: Number(g.marks_obtained) || 0,
    grade: (g.letter_grade as string) || 'N/A',
    comments: (g.remarks as string) || '',
  };
});
```
and the column set in `export.service.ts:123-133` (`exportGrades`) matches — Subject, Score, Grade, Comments only. The controller also never passes `options`, so the PDF title is the bare st
- **Failure:** A principal calls GET /export/grades/xlsx with no studentId (the UI's 'export all grades' action). The workbook contains thousands of rows like `Mathematics | 72 | B | good progress` with no student name, admission number, term or class — rows from different students are interleaved and indistinguishable, so the export cannot be reconciled to any pupil. The same file for a single student is titled generically 'Grade Report' with no name.
- **Fix:** Include student identity in the projection (select `students:students!grades_student_id_fkey(admission_number, first_name, last_name)` plus `terms(name)`), add Admission Number / Student Name / Term columns to the `exportGrades` column set in export.service.ts, and pass `{ studentName, term }` through `options` when a single-student export is requested.

## 126. [LOW/CONFIRMED] financial-legacy — fee_type is accepted by the create DTO but silently dropped on write
`backend/src/financial/fee-structure-dedup.helper.ts:41`
- **Mechanism:** `CreateFeeStructureDto` declares `@IsOptional() @IsString() @MaxLength(50) fee_type?: string;` and `fee_structures.fee_type String? @db.VarChar(50)` is a real column (the PATCH path writes it: `if (data.fee_type !== undefined) updateData.fee_type = data.fee_type;` in fee-structure-update.helper.ts). But `buildFeeStructureCreateData` — the explicit allowlist used by createFeeStructure — never copies `fee_type`, so the value is discarded.
- **Failure:** A bursar creates a fee structure with `fee_type: 'transport'`. The API returns 201 and the UI shows the fee, but the stored row has `fee_type = NULL`. Any report/filter that groups fees by type omits it until someone re-saves via PATCH; the loss is invisible at create time.
- **Fix:** Add `...(data.fee_type !== undefined ? { fee_type: data.fee_type as string } : {})` to the object returned by `buildFeeStructureCreateData`.

## 127. [LOW/CONFIRMED] gdpr-consents — revokeConsent appends a new opt-out marker row on every call and its UPDATE is not tenant-scoped, growing the consent ledger without bound
`backend/src/consents/consents.service.ts:108`
- **Mechanism:** ```ts
const updated = await this.prisma.$executeRaw`
  UPDATE data_processing_consents SET revoked_at = NOW()
  WHERE user_id = ${userId} AND consent_type = ${type} AND revoked_at IS NULL`;
if (updated === 0 && tenantId) {
  await this.prisma.$executeRaw`
    INSERT INTO data_processing_consents (user_id, tenant_id, consent_type, granted, revoked_at, created_at)
    VALUES (${userId}, ${tenantId}, ${type}, false, NOW(), NOW())`;
}
```

The INSERT branch fires whenever no ACTIVE row exists — including when a revoked marker for the same (user, type) already exists — and the table has no `@@unique` (noted in the R72-15 comment). The UPDATE also omits `tenant_id`, unlike the tenant-scoped `batch
- **Failure:** A user (or a retrying offline client) taps "opt out of SMS" five times: the first call updates or inserts a marker, and each of the remaining four inserts an additional duplicate revoked row. An automated retry loop or a double-render in the Flutter app multiplies this indefinitely, bloating the GDPR consent ledger and making the audit trail unreadable ('when did this person actually opt out?').
- **Fix:** Guard the INSERT on the absence of ANY row for (user_id, tenant_id, consent_type) — e.g. `INSERT ... SELECT ... WHERE NOT EXISTS (SELECT 1 FROM data_processing_consents WHERE user_id=$1 AND tenant_id=$2 AND consent_type=$3)` — and add `AND tenant_id = ${tenantId}` to the UPDATE when a tenant is known. Back it with the already-proposed partial unique index.

## 128. [LOW/CONFIRMED] hod-departments — HOD "department statistics" pendingGrades counts every unverified grade in the whole tenant, not the department's
`backend/src/hod/hod-grades.service.ts:185`
- **Mechanism:** `getStats` resolves the department, then counts pending grades with no department/subject predicate at all:

  `this.prisma.grades.count({ where: { deleted_at: null, tenant_id: tenantId, verified_at: null } })`

The department is never applied, unlike the sibling read `findPendingGrades`, which for a plain HOD correctly narrows by `subjects: { is: { category: { in: deptNames } } }` (hod-grades.service.ts:59-69). The same unscoped shape also drives the privileged branch of `findPendingGrades` (line 79-84), which returns school-wide pending grades from a `/department/:id/grades/pending` route.
- **Failure:** School has 400 unverified grades across 8 departments, 12 of them in Science. The Science HOD opens their dashboard: GET /hod/department/<science>/stats returns `pendingGrades: 400`. The HOD's own pending-grade list (GET /hod/department/<science>/grades/pending) shows 12 rows. The badge never clears — after verifying all 12 of their grades the counter still reads 388 — so the HOD either chases work that isn't theirs or stops trusting the number.
- **Fix:** Scope the count the same way the list is scoped: resolve the department name and count `grades` with `subjects: { is: { category: department.name } }` (or the department-id predicate once the staff/department linkage is normalised), and pass `departmentId` into the privileged branch of `findPendingGrades` so a `/department/:id/...` route never returns tenant-wide rows.

## 129. [LOW/PLAUSIBLE] institution — JSS dashboard hardcodes activePathways: 0 on a false premise — student_pathway_selections does exist and is written by this same module
`backend/src/institution/services/institution-stats.service.ts:63`
- **Mechanism:** ```ts
// No subject-pathway-selection table exists → no pathways can be active.
return { activePathways: 0, clubCount };
```

and the class doc at line 38: `JSS activePathways is always 0: there is no subject-pathway-selection table in the schema`.

That premise is false. `backend/prisma/schema.prisma:5436` defines `model student_pathway_selections`, and `backend/src/institution/services/institution-jss-pathway.service.ts:54` writes to it:

```ts
return this.prisma.student_pathway_selections.create({
  data: { tenant_id: tenantId, student_id: dto.student_id, pathway_id: dto.pathway_id,
          academic_year_id: dto.academic_year_id, ..., status: 'pending' },
});
```

The same module theref
- **Failure:** A JSS coordinator uses `POST /institution/junior-secondary/pathways/select` to record pathway selections for an entire Grade 9 cohort (rows land in `student_pathway_selections`, verifiable via `GET /institution/junior-secondary/students/:studentId/pathway`). She then opens the JSS dashboard, which calls `GET /institution/junior-secondary/stats`, and it reports `activePathways: 0`. The stat is permanently and silently wrong — it is a literal, not a query — so it can never reflect the work done, and staff either distrust the dashboard or conclude the selections were lost.
- **Fix:** Replace the literal with a real tenant-scoped count, e.g. `this.prisma.student_pathway_selections.count({ where: { tenant_id: tenantId, status: { in: ['pending','approved'] } } })` (pick the statuses that mean "active" for the product), run it inside the existing `Promise.all`, and delete the stale comment on lines 38-39 and 62. Update `institution-stats.service.spec.ts:51/84`, which currently locks the wrong value in.

## 130. [LOW/PLAUSIBLE] lab-itsupport — Lab equipment/maintenance status is free-form — a TEACHER can silently zero out the lab KPIs and status filters
`backend/src/lab/dto/lab.dto.ts:132`
- **Mechanism:** `UpdateEquipmentStatusDto` accepts any string:
```ts
export class UpdateEquipmentStatusDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  status!: string;
}
```
No `@IsIn`. Same for `UpdateEquipmentDto.status` (lab.dto.ts:108-112) and `CreateMaintenanceDto.status` (lab.dto.ts:158-162). But every read path matches exact literals: `lab-chemicals.service.ts:55` counts `status: 'operational'`, `:58` counts `status: 'pending'`, and `lab.service.ts:43` / `:114` filter `where.status = filters.status` verbatim. The endpoint is reachable by TEACHER (`lab.controller.ts:99 @Roles(ADMIN, PRINCIPAL, TEACHER)` on `PATCH /lab/equipment/:id/status`, and `lab-inventory.controller.ts:41` on `POST /lab/mai
- **Failure:** A science teacher marks a microscope back in service via the app and the client (or a curl/Flutter offline replay) sends `{"status":"Operational"}` or `{"status":"in use"}`. The write succeeds with 200. `GET /lab/stats` then counts it in `totalEquipment` but not in `operational`, and `GET /lab/equipment?status=operational` omits it entirely — the item becomes invisible in the lab dashboard while still existing. Same for a technician creating maintenance with `status: 'scheduled'`: `pendingMaintenance` reports 0 even though work is outstanding, so overdue calibration on hazardous-chemical equipment is never surfaced.
- **Fix:** Mirror the it-support pattern: export `const LAB_EQUIPMENT_STATUSES = ['operational','maintenance','out_of_service','retired'] as const` and `const LAB_MAINTENANCE_STATUSES = ['pending','in_progress','completed','cancelled'] as const` from a shared file, add `@IsIn(...)` to `UpdateEquipmentStatusDto.status`, `UpdateEquipmentDto.status`, `CreateEquipmentDto.status` and `CreateMaintenanceDto.status`, and have `lab-chemicals.service.ts:getStats` plus the `findAllEquipment`/`findAllMaintenance` status filters consume the same constants so the count buckets and the accepted vocabulary can never drift.

## 131. [LOW/CONFIRMED] library — `getLibraryStats` loads every borrowing's borrower_id into memory via unbounded groupBy just to count distinct borrowers
`backend/src/library/library-books.service.ts:151`
- **Mechanism:** ```ts
this.prisma.library_borrowings.groupBy({
  by: ['borrower_id'],
  where: { tenant_id: tenantId },
}),
...
uniqueBorrowers: borrowerGroups.length,
```

Every other item in this `Promise.all` is a `count`/`aggregate` that stays in the database, but this one materialises one JS object per distinct borrower with no `take` and no `_count` projection — the whole point of the query is a single scalar. It also escapes the repo's unbounded-`findMany` CI gate, which only pattern-matches `findMany`.
- **Failure:** A university tenant with a mature library has tens of thousands of distinct historical borrowers. Any ADMIN/LIBRARIAN/PRINCIPAL page load of the Library Statistics tab (`GET /library/stats`) drags the full distinct-borrower set over the wire into the Vercel serverless function's heap on every request, inflating latency and memory on a function that is otherwise all cheap aggregates — and it grows without bound as history accumulates.
- **Fix:** Replace the groupBy with a scalar count-distinct, e.g. `this.prisma.$queryRaw<[{ c: bigint }]>(Prisma.sql\`SELECT COUNT(DISTINCT borrower_id)::int AS c FROM public.library_borrowings WHERE tenant_id = ${tenantId}::uuid\`)`, and read the single returned value into `uniqueBorrowers`.

## 132. [LOW/CONFIRMED] lms — Material progress can be recorded against any material in the tenant, including drafts the student cannot read
`backend/src/lms/material-progress.service.ts:58`
- **Mechanism:** `MaterialProgressService.track` validates the material only by tenant:

```ts
const material = await this.prisma.course_materials.findFirst({
  where: { id: materialId, tenant_id: tenantId },
  select: { id: true },
});
if (!material) throw new NotFoundException('Course material not found');
```

No visibility check ('draft'/teacher-only material is accepted) and no enrolment check on the material's class, unlike every read path for the same table. `time_spent_seconds` is then accumulated with `{ increment: timeSpent }` per call with no ceiling.
- **Failure:** A student enumerates material ids (available from the ungated GET /lms/materials above) and POSTs /lms/materials/<id>/progress for drafts and other classes' materials, creating material_progress rows that show up in teacher/parent progress reports (LmsReadsService.studentProgress) as engagement with content the student never had access to; repeated calls inflate time_spent_seconds without bound.
- **Fix:** Restrict the material lookup for student callers to `visibility: { in: ['students_only','public'] }` and to the student's enrolled class ids (reuse `getEnrolledClassIds`), returning 404 otherwise.

## 133. [LOW/PLAUSIBLE] messages — Server-generated idempotency key defeats the exactly-once index on POST /conversations/:id/messages (duplicates on retry, silent loss on same-ms sends)
`backend/src/messages/conversations-crud.service.ts:125`
- **Mechanism:** The portal/native send path builds its own key: `clientMessageId: `${senderId}:${Date.now()}`` . Because the key is minted server-side per request, a client retry of the same logical send produces a DIFFERENT key, so neither the `findFirst` pre-check nor the partial unique index `(conversation_id, sender_id, client_message_id)` (migration 20260714140000) can suppress it — the whole idempotency mechanism in MessagesSendService is inert for this route. `SendConversationMessageDto` does not even accept a client key. The inverse also bites: two DISTINCT messages from the same sender in the same conversation within the same millisecond collide on the index, MessagesSendService catches P2002 and r
- **Failure:** On 3G a parent taps Send, the response times out, the app retries (or the parent taps again) — two identical messages are persisted and two push notifications fire, despite the documented "Idempotent by clientMessageId" contract. Conversely, a queued offline batch flushed in a tight loop can emit two different messages within one millisecond; the second is silently discarded and the sender is shown the first message as if it were theirs.
- **Fix:** Add an optional `client_message_id` (@IsString @MaxLength(64)) to SendConversationMessageDto, pass it through in ConversationsCrudService.sendMessage, and fall back to a UUID (randomUUID()) rather than `senderId:Date.now()` when the client omits it so distinct sends can never collide.

## 134. [LOW/CONFIRMED] notifications — POST /notifications/bulk mandates a body `tenant_id` the controller deliberately ignores — every well-behaved client gets 400
`backend/src/notifications/dto/notifications.dto.ts:38`
- **Mechanism:** `BulkNotificationItemDto` declares tenant_id as REQUIRED:

```ts
@IsUUID()
tenant_id!: string;
```

while the controller documents and implements the opposite (`notification-broadcast.controller.ts:55`): "Never trust the body's tenant_id: stamp the caller's JWT tenant on every item", and `createBulkNotifications` overwrites it (`...n, tenant_id: tenantId`). With `whitelist: true, forbidNonWhitelisted: true` (backend/src/app-setup.ts:131-132) and nested validation, an item without tenant_id is rejected before the handler runs. The portal client omits it on purpose — apps/portal/src/lib/api/notifications.ts:148: "tenant_id is intentionally excluded — the backend derives it from the JWT". Addit
- **Failure:** Portal calls `createBulkNotifications([{ user_id, title, message, type }])` → POST /notifications/bulk with items lacking tenant_id → ValidationPipe returns 400 'tenant_id must be a UUID'. The admin's bulk notification send fails 100% of the time with an unactionable validation error; the only working bulk path today is the internal broadcast service.
- **Fix:** Drop `tenant_id` from `BulkNotificationItemDto` (or mark it `@IsOptional()` and document that it is ignored) since the JWT tenant is authoritative, and add an optional `@IsEnum(['grade','fee','announcement','attendance']) category?` field so HTTP bulk senders can carry the category the preference gate keys on.

## 135. [LOW/CONFIRMED] onboarding — resend() resurrects cancelled and already-accepted invitations — cancellation is not durable
`backend/src/onboarding/invitations-management.service.ts:118`
- **Mechanism:** `resend` looks the row up only by `{ id, tenant_id }` with no status predicate, then unconditionally writes:

```ts
const invitation = await this.prisma.user_invitations_v2.findFirst({
  where: { id, tenant_id: tenant },
});
...
data: {
  invitation_token: token,
  expires_at: expiresAt,
  status: 'pending',
  accepted_at: null,
  updated_at: new Date(),
},
```

So a row in the terminal `cancelled` state (set by `cancelInvitation`, same file line 165) or `accepted` state is flipped back to `pending` with a fresh 7-day token, and `accepted_at` is erased. `list()` applies the `status` filter only when the caller passes one, so cancelled/accepted invitations are visible in the default listing a
- **Failure:** Admin A cancels the invitation for a staff member whose offer was withdrawn (status → `cancelled`). Admin B, working the unfiltered pending-invitations list, clicks Resend on the same row. The row returns to `pending`, a new token is minted and emailed to the withdrawn candidate's address, and they can now accept and be granted the invited role in the tenant. The audit trail also loses the original `accepted_at` on any previously-accepted row.
- **Fix:** Guard the lookup on non-terminal status — `findFirst({ where: { id, tenant_id: tenant, status: 'pending' } })` (or explicitly reject `status in ('cancelled','accepted','revoked')` with a 409) before rotating the token, and never null out `accepted_at`.

## 136. [LOW/PLAUSIBLE] onboarding — createInvitationProfile blanket-overwrites an existing profile, nulling school_id/organization_id when the optional field is omitted
`backend/src/onboarding/invitations-management.service.ts:83`
- **Mechanism:** The endpoint is `@SkipRoles()` (any authenticated user, keyed to their own `sub`), and the upsert's UPDATE branch reuses the full create payload with unconditional null coalescing:

```ts
const profileData = {
  tenant_id: tenant,
  school_id: data.school_id ?? null,
  organization_id: data.school_id ?? null,
  full_name: data.full_name,
  email: data.email,
  phone: data.phone ?? null,
  gender: data.gender ?? null,
};
return this.prisma.profiles.upsert({
  where: { id: data.id },
  update: profileData,
  create: { id: data.id, ...profileData },
});
```

`school_id`, `phone` and `gender` are `@IsOptional()` in `CreateInvitationProfileDto`, so a body that omits them does not mean "leave unch
- **Failure:** A fully-onboarded staff member re-opens a stale /accept-invitation link (or the portal replays the setup step after a refresh) and the client POSTs only `{id, full_name, email}`. Their existing `profiles.school_id` and `profiles.organization_id` are set to NULL, silently unbinding them from their school — org-scoped rosters, dashboards and any query filtering on `organization_id` stop returning them — and their stored `phone`/`gender` are wiped. Nothing in the response signals the destruction.
- **Fix:** Build the UPDATE payload separately from the CREATE payload, including only keys actually present in the DTO (e.g. `...(data.school_id !== undefined && { school_id: data.school_id, organization_id: data.school_id })`), or refuse the update branch outright when the profile already has a `tenant_id` — this endpoint exists only to create a brand-new invitee's profile.

## 137. [LOW/PLAUSIBLE] owner — principal-transfer target/source user ids are never validated against the tenant, despite the docstring claiming they are
`backend/src/owner/owner-billing.service.ts:116`
- **Mechanism:** The docstring says "the new/current principals must resolve to staff in the same tenant", but no such check exists. `dto.requestedPrincipalId` is written straight through:

```ts
return this.prisma.principal_transfer_requests.create({
  data: {
    tenant_id: tenantId,
    from_principal_id: fromPrincipalId,   // may be dto.currentPrincipalId, unvalidated
    to_principal_id: dto.requestedPrincipalId, // never checked against staff/profiles of tenantId
```

The only referential constraint is the FK to `auth_users`, i.e. any account on the platform. On approval, `platform-transfers.service.ts` grants the role with no re-validation of the target: `await tx.user_roles.create({ data: { user_id: 
- **Failure:** An owner of tenant A creates a throwaway account (or uses a colleague's account) that belongs to tenant B and has no staff record in A. They POST /owner/principal-transfer-requests with `requestedPrincipalId` = that user id. The request is accepted (200/201). When a platform admin approves it — the review UI only shows the target's email, not their tenant — `user_roles` gets a `principal` row for a tenant-B user in tenant A, granting an outside account principal-level access to tenant A's students, grades and finance data.
- **Fix:** In `createPrincipalTransferRequest`, resolve `dto.requestedPrincipalId` (and `dto.currentPrincipalId` when supplied) against `prisma.staff.findFirst({ where: { user_id: …, tenant_id: tenantId, deleted_at: null } })` — ideally also constrained to the target school's `organization_id`, as `getEligiblePrincipals` already does — and throw `BadRequestException`/`NotFoundException` when they do not resolve. Persist the school binding (or drop `schoolId` from the DTO) so the approval path swaps the intended school's principal.

## 138. [LOW/CONFIRMED] portal-staff-admin — Feature-flags fetch swallows both request failures and returns [], so the platform admin sees an empty flag list instead of an error
`apps/portal/src/lib/featureFlags.ts:85`
- **Mechanism:** `getAll()` wraps the primary `/feature-flags` GET in try/catch, falls back to `/platform/feature-flags`, and the inner catch does `prodConsole.error(...); return [];`. Because the promise RESOLVES with `[]`, `useQuery({ queryKey: ['platform-feature-flags'], queryFn: () => featureFlags.getAll() })` in `usePlatformFeatureFlags.ts` never sets `isError` — no retry, no error UI.
- **Failure:** The backend is down or the admin's JWT lacks the platform role (403 on both endpoints). The feature-flags manager renders a clean "no feature flags" empty state. The admin concludes no flags are configured platform-wide rather than that the read failed.
- **Fix:** Let `getAll()` rethrow after the fallback also fails (or return a discriminated `{ok:false}`) so React Query surfaces `isError` and the page renders an ErrorState with a retry, matching the ErrorState pattern already used in the HR pages.

## 139. [LOW/CONFIRMED] portal-staff-admin — Leave-request stat cards are computed from the status-FILTERED list, so 'Approved'/'Rejected'/'Total' read 0 on the default view
`apps/portal/src/pages/hr/StaffLeaveRequests.tsx:142`
- **Mechanism:** The list query is server-filtered: `const { data: requests } = useLeaveRequests({ status: status && status !== "all" ? status : undefined })` with `const [status, setStatus] = useState("pending")`. The cards then count within that same filtered array: `{typedRequests.filter((r) => r.status === "approved").length}` (line 142), `...=== "rejected"` (line 154), and `typedRequests.length` for "Total Requests".
- **Failure:** HR opens Staff Leave Requests (default filter 'pending'). Approved = 0, Rejected = 0, and "Total Requests" equals the pending count, even when the school has dozens of approved/rejected requests this term. HR reports the leave dashboard as broken or under-reports leave taken.
- **Fix:** Fetch the counts independently of the visible filter — either an unfiltered `useLeaveRequests({})` query used solely for the four stat cards, or a dedicated leave-stats endpoint — and leave only the table bound to the selected status.

## 140. [LOW/PLAUSIBLE] principal-alumni — Contribution dedup key silently drops contribution_date when the client omits it, so a second genuine donation is swallowed and reported as created
`backend/src/alumni/alumni-events-tenant-guard.ts:57`
- **Mechanism:** `addContribution` treats any match from the 60-second dedup probe as the created row:

```ts
const dup = await findRecentDuplicateContribution(this.prisma, data);
if (dup) return dup;
return this.prisma.alumni_contributions.create({ data });
```

and the probe builds its key straight from the input:

```ts
where: {
  tenant_id: data.tenant_id, alumni_id: data.alumni_id,
  contribution_type: data.contribution_type,
  amount: data.amount ?? null,
  contribution_date: data.contribution_date,
  created_at: { gte: new Date(Date.now() - 60_000) },
}
```

`contribution_date` is OPTIONAL in CreateContributionDto (the column defaults to CURRENT_DATE). When the client omits it, `data.contribution_date
- **Failure:** At a reunion the bursar records two separate KES 50,000 cash gifts from the same alumnus (an earlier pledge payment and a fresh gift) back to back without setting contribution_date. The second POST /alumni/:alumniId/contributions returns 201 with the first donation's id and no row is written: the school under-records KES 50,000, no receipt exists for the second gift, and the donations list shows a single entry the bursar assumes is the newer one.
- **Fix:** Make the dedup key explicit and total: require `contribution_date` in the probe (default it server-side to the tenant-local date before both the probe and the create, so `undefined` can never drop the predicate), and prefer a real idempotency key (Idempotency-Key header or a unique index on (tenant_id, alumni_id, contribution_type, amount, contribution_date, transaction_reference)). When a duplicate is detected, return 200 with a flag rather than a 201 that looks like a fresh create.

## 141. [LOW/PLAUSIBLE] queues — markCompleted() is inside the dispatch try/catch, so a bookkeeping DB error re-delivers an already-sent email/SMS
`backend/src/queues/job-drain.service.ts:99`
- **Mechanism:** ```ts
private async runJob(job: ClaimedJob): Promise<'done' | 'failed' | 'retry'> {
  try {
    await this.dispatch(job);
    await this.markCompleted(job.id);
  } catch (error) {
    ... return (await this.handleFailure(job, message)) ? 'failed' : 'retry';
  }
}
```

The catch cannot distinguish "the processor threw" from "the side effect succeeded but the status write threw". If `markCompleted` (a `prisma.job_queue.update`) fails — connection-pool exhaustion or a transient Postgres error, routine on serverless — `handleFailure` flips the row back to `status: 'pending'` with a backoff `run_after`, and the next drain re-dispatches it. The processors have no idempotency key: `EmailProcessor.s
- **Failure:** A password-reset / notification email or an SMS is successfully handed to the provider, then the `job_queue` UPDATE to 'completed' fails on a transient DB error. The row returns to 'pending' and the next cron minute re-sends the identical email/SMS — up to `max_attempts` (3 for email/sms), so a parent can receive the same SMS three times and the tenant is billed three times.
- **Fix:** Move `markCompleted` out of the dispatch try/catch: `let ok = false; try { await this.dispatch(job); ok = true; } catch (e) { return (await this.handleFailure(job, msg)) ? 'failed' : 'retry'; }` then complete the row in a separate try whose failure is logged (and left to the reaper) but never routed through `handleFailure`. Since the reaper will also re-queue a stranded 'processing' row, additionally have the reaper/completion path key on a delivered marker, or at minimum log a distinct COMPLETION_WRITE_FAILED error so duplicate delivery is attributable.

## 142. [LOW/CONFIRMED] security — POST /security/login-attempts trusts an arbitrary user_id from the request body — an admin can forge login-history rows against any user, including users in other tenants
`backend/src/security/security-write.service.ts:142`
- **Mechanism:** `SecurityWriteController.logLoginAttempt` (`@Roles(ADMIN, PRINCIPAL, OWNER)`) forwards the whole DTO straight to the service, which resolves only the *caller's* tenant and then FK-connects an arbitrary body-supplied `user_id` with no ownership/tenant validation:

```ts
const tenantId = await this.tenantOf(callerId);
return this.prisma.login_attempts.create({
  data: {
    email: input.email,
    success: input.success,
    ...
    tenant_id: tenantId,
    ...(input.user_id ? { users: { connect: { id: input.user_id } } } : {}),
  },
});
```

`LogLoginAttemptDto.user_id` is only `@IsUUID('4')` — there is no `assertSameTenant(callerId, input.user_id)` here, unlike every sibling method in this s
- **Failure:** An admin of tenant A posts `{email:"victim@tenantB.school", success:true, user_id:"<victim uuid in tenant B>", ip_address:"1.2.3.4"}`. A row is written into `login_attempts` FK'd to tenant B's user but stamped with tenant A's `tenant_id`. Repeated at volume this pollutes the shared table with cross-tenant garbage and, within their own tenant, lets an admin fabricate a "successful login from IP X" for the owner's account — falsifying the security audit trail that an investigation would rely on. It also silently re-arms the (currently dead) `checkAndLockAccount` counter, which counts `login_attempts` by `user_id` with **no tenant filter**, so the moment lockout is wired this becomes a cross-te
- **Fix:** In `logLoginAttempt`, when `input.user_id` is present and differs from `callerId`, call the existing `assertSameTenant(callerId, input.user_id)` before the create (mirroring `SecurityEventsController.logEvent` → `assertUserInTenant`). Also add `tenant_id` to the `login_attempts.count(...)` where-clause in `SecurityLockoutService.checkAndLockAccount`.

## 143. [LOW/PLAUSIBLE] settings-featureflags — Write-only SMTP password / SSO client_secret are destroyed by an empty-string field instead of being preserved
`backend/src/settings/settings-integrations-ext.helper.ts:31`
- **Mechanism:** `mergeDefined` preserves only `undefined` values: `for (const [k, v] of Object.entries(patch)) { if (v !== undefined) out[k] = v; }`. `emailPatch`/`ssoPatch` pass `smtp_password: dto.smtp_password` and `client_secret: dto.client_secret` straight through, and both DTOs are `@IsOptional() @IsString()` with no `@IsNotEmpty()`, so `""` is a valid value. An empty string therefore overwrites the stored secret with `""`. This contradicts the documented contract in the same files — email-settings.dto.ts:19 and settings-integrations-ext.service.ts:34 both state the secret is "preserved when re-saved blank" — and diverges from the sibling SMS/M-Pesa path, which correctly uses `EncryptionService.encryp
- **Failure:** The secret is never echoed on read (`const { smtp_password, ...config } = this.cfg(row)`), so any client that re-submits the form it loaded sends `smtp_password: ""`. A Flutter/dart-sdk or scripted caller that updates only `from_name` or toggles `is_enabled` this way wipes the stored SMTP password: the config is re-encrypted without it, `is_configured` flips to false, and all tenant email (invoice delivery, password resets, notifications) stops until an admin re-enters the credential. Identically, `POST /settings/integrations/sso` with `client_secret: ""` destroys the OAuth secret and breaks SSO login for every user in the tenant.
- **Fix:** Treat blank as absent for the two write-only keys before merging, e.g. in `emailPatch`/`ssoPatch` emit `smtp_password: dto.smtp_password || undefined` and `client_secret: dto.client_secret || undefined` (or have `mergeDefined` skip `''` for a declared secret-key list), matching `encryptIfPresent` semantics used by the SMS/M-Pesa path.

## 144. [LOW/CONFIRMED] storage-files — Presigned upload URLs are minted against a client-declared size and are never reclaimed if the client skips /files/confirm — unbounded storage growth by STUDENT/PARENT
`backend/src/files/files-upload.service.ts:54`
- **Mechanism:** `requestUploadUrl` gates only on numbers the client sends:
```ts
const maxSize = FILE_SIZE_LIMITS[dto.category];
if (dto.fileSize > maxSize) { throw ... }
...
const path = `${tenantId}/${dto.category}/${year}/${fileUuid}${ext ? '.' + ext : ''}`;
const { data, error } = await client.storage
  .from(STORAGE_BUCKET)
  .createSignedUploadUrl(path, { upsert: false });
```
`dto.fileSize` is a claim, not a measurement — the actual bytes are PUT straight to Supabase and never traverse the backend, so `MULTER_UPLOAD_LIMITS` (which protects the multipart routes in `storage.controller.ts` / `documents-upload.controller.ts`) does not apply here at all.

The only check against *real* stored metadata is `
- **Failure:** A student logs in and scripts: POST /api/v1/files/upload-url with `{category:'avatar', fileSize: 1024, mimeType:'image/png', filename:'a.png'}` (passes — 1 KB is under the 5 MB avatar cap), receives `uploadUrl` + `path`, then PUTs a 5 GB file to that signed URL and never calls /files/confirm. Repeating the loop writes unlimited data into the shared `uploads` bucket: no size was ever measured, no row records it, no job reclaims it. Result is Supabase storage-quota exhaustion and an unbounded storage bill affecting every tenant on the project, triggerable by the lowest-privilege authenticated role.
- **Fix:** Enforce the ceiling where the bytes actually land: set `file_size_limit` and `allowed_mime_types` on the `uploads` bucket in Supabase (`supabase/config.toml` / bucket settings) so the signed PUT itself is rejected at 5/25/50 MB rather than trusting `dto.fileSize`. Additionally, add a reaper that lists `uploads/<tenantId>/` objects older than `UPLOAD_URL_EXPIRY_SECONDS` with no matching non-deleted `file_records.path` and removes them (this same reaper closes the soft-delete GC gap above). Optionally rate-limit POST /files/upload-url per user.

## 145. [LOW/PLAUSIBLE] students — importRecord creates a second students row for a profile that already has one; by-profile lookups then resolve a non-deterministic record
`backend/src/students/students-enroll-ops.service.ts:67`
- **Mechanism:** `importRecord` validates the profile is in-tenant, then creates unconditionally:
```ts
const profile = await this.prisma.profiles.findFirst({ where: { id: dto.profile_id, tenant_id: tenantId }, select: { full_name: true } });
if (!profile) throw new NotFoundException('Profile not found for this tenant');
...
return this.prisma.students.create({ data: { tenant_id: tenantId, profile_id: dto.profile_id, admission_number: dto.admission_number, ... } });
```
There is no check for an existing `students` row with that `profile_id`, and `prisma/schema.prisma` puts a unique constraint only on `@@unique([tenant_id, admission_number])` — `profile_id` is a plain nullable column with no unique index. So 
- **Failure:** An admin imports a student via `POST /students/import`, notices the admission number was mistyped, and re-imports the same `profile_id` with the corrected number (the unique constraint only blocks an identical re-run, not a corrected one). Two students rows now share the profile. `PATCH /students/:profileId/class` enrols whichever row findFirst returns, while the student's own app calls `GET /students/by-profile/:profileId/with-enrollments` and can resolve the other row — showing an unenrolled student with no class, no timetable and no grades, while attendance/roster reads target the sibling record.
- **Fix:** In `importRecord`, look up `prisma.students.findFirst({ where: { profile_id: dto.profile_id, tenant_id: tenantId, deleted_at: null } })` first and either update that row or reject with a 409, and add a partial unique index on `(tenant_id, profile_id) where profile_id is not null and deleted_at is null` via a migration; add a deterministic `orderBy: { created_at: 'asc' }` to the four by-profile `findFirst` calls as a belt-and-braces guard.

## 146. [LOW/CONFIRMED] teacher — getTeacherAssessments returns EVERY assessment in the tenant — the resolved staff record is fetched then ignored
`backend/src/teacher/teacher-assessments.service.ts:26`
- **Mechanism:** ```ts
async getTeacherAssessments(userId: string, tenantId: string) {
  const staff = await this.classesService.getStaffRecord(userId, tenantId);
  if (!staff) return [];
  return this.prisma.assessments.findMany({
    where: { tenant_id: tenantId },   // <-- staff/teacher never used in the filter
    orderBy: { created_at: 'desc' },
    include: { classes: { select: { name: true } }, subjects: { select: { name: true } } },
    take: 100,
  });
}
```

`staff` is resolved and then discarded — the only effect of the lookup is a 200-with-`[]` for non-staff. The where-clause carries no teacher/class/subject binding, so the endpoint advertised as "List teacher assessments" (`teacher-assessments.c
- **Failure:** A plain TEACHER calls `GET /teacher/assessments`. Instead of their own assessments they receive the newest 100 assessments school-wide, joined with class and subject names — e.g. unannounced exam titles, types and due dates for classes and departments they have nothing to do with ("Form 4 Physics Final Paper 2", due next Tuesday). Because `take: 100` is ordered by `created_at desc` with no teacher filter, a teacher in a large school also sees NONE of their own older assessments — the list they are supposed to manage is crowded out by colleagues' rows, so the assessment page is both leaky and functionally wrong. The ids harvested here are the input to `/teacher/assessments/:id/roster` and `/g
- **Fix:** Bind the query to the caller. Filter to assessments for (class_section_id, subject_id) pairs the teacher is assigned to via `class_subjects` (`teacher_id: userId`) — or at minimum to the sections resolved from `timetable_entries.teacher_id = staff.id` — and let privileged roles (admin/principal/exam_officer/HOD-dept-bound) keep the tenant-wide view, matching `PRIVILEGED_CLASS_READ_ROLES` in `teacher-class-ownership.ts`. Apply the same gate to `getAssessmentDetail`.

## 147. [LOW/CONFIRMED] teacher — getMyClasses student_count omits the enrolled-status filter, inflating headcount with withdrawn/transferred/graduated students
`backend/src/teacher/teacher-classes.service.ts:97`
- **Mechanism:** ```ts
_count: {
  select: {
    student_enrollments: { where: { deleted_at: null } },   // no status filter
  },
},
```

Every other roster/count read in the module additionally filters `status: { in: ENROLLED_STATUSES }` (`['active','enrolled']`): `getClassRoster` (line 126), `getClassEnrollments` (line 179), `TeacherAssessmentsService.getClassStudentCount` (line 140), `TeacherClassCountsService.getStudentCountForClasses` (line 37), `TeacherStudentsService.getTeacherStats` (line 112), and even the sibling widget `TeacherWidgetsService.classPerformance` (line 53) which uses the same `_count` construct WITH the status filter. `getMyClasses` is the single outlier, and its output feeds both `GE
- **Failure:** A student is withdrawn or transferred mid-term: `student_enrollments.status` becomes `withdrawn`/`transferred` but `deleted_at` stays null (soft-delete deliberately retains history). The teacher's my-classes card then reports `student_count: 32` while opening the same class's roster (`/teacher/classes/:id/roster`) and the batch count endpoint both return 28. Teachers use this figure to reconcile attendance and to know how many scripts to expect, so the mismatch reads as missing students and generates support noise; the same inflated denominator flows into the analytics-classes payload.
- **Fix:** Add `status: { in: ENROLLED_STATUSES }` to the nested `_count` where-clause so it reads `student_enrollments: { where: { deleted_at: null, status: { in: ENROLLED_STATUSES } } }`, matching `TeacherWidgetsService.classPerformance` and the roster endpoints.

## 148. [LOW/CONFIRMED] university — Lecturer dashboard "upcoming classes" compares an auth user id against class_sections.class_teacher_id, which stores staff.id — always 0
`backend/src/university/university-dashboard.service.ts:117`
- **Mechanism:** `getLecturerCourses`/`getLecturerStats` receive `userId = req.user.sub` (the Supabase auth / profiles id — correct for `course_sections.instructor_id`, which FKs `public_users.id`). The fourth aggregate reuses that same id against a different identity space:

```ts
this.prisma.timetable_entries.count({
  where: {
    class_sections: { class_teacher_id: userId, tenant_id: tenantId },
  },
}),
```

`class_sections.class_teacher_id` holds a **staff.id**, not a user id. Proven by the two other code paths that touch the same column: `misc/misc-staff-import-write.service.ts:134-147` resolves `prisma.staff.findFirst({ where: { user_id: dto.teacherId } , select:{id:true}})` and writes `data: { class
- **Failure:** A lecturer with timetabled classes opens GET /university/lecturer/stats. `myCourses`, `totalStudents` and `pendingGrades` are correct (they key off `course_sections.instructor_id`, a real user id), but `upcomingClasses` counts rows where `class_teacher_id` equals the caller's auth uid — a value that column can never contain — so the KPI renders 0 for every lecturer in every tenant, permanently. The existing spec does not catch it: `university.service.spec.ts:1049-1058` asserts the *query shape* against a Prisma mock (`class_teacher_id: 'user-1'`), so the wrong identity is locked in by the test rather than detected.
- **Fix:** Resolve the caller's staff row first and filter on it, e.g. `const staff = await this.prisma.staff.findFirst({ where: { user_id: userId, tenant_id: tenantId, deleted_at: null }, select: { id: true } });` then `class_sections: { class_teacher_id: staff?.id ?? '__none__', tenant_id: tenantId }` (or skip the count and return 0 when the caller has no staff row). Update the spec to assert the staff-id lookup instead of the raw user id.

## 149. [LOW/CONFIRMED] university — Exam registration dedup is an unguarded find-then-create — two concurrent POSTs both insert
`backend/src/university/university-exams.service.ts:133`
- **Mechanism:** ```ts
const existing = await this.prisma.university_exam_registrations.findFirst({
  where: { tenant_id: tenantId, exam_period_id: dto.exam_period_id,
           course_registration_id: dto.course_registration_id }, select: { id: true } });
if (existing) throw new ConflictException('This course is already registered for the exam period');
return this.prisma.university_exam_registrations.create({ ... });
```

The comment claims `unique(exam_period_id, course_registration_id)`, but the `university_exam_registrations` model in backend/prisma/schema.prisma declares only `@@index([tenant_id])` — there is no unique constraint, and unlike the sibling invigilator path (university-exam-venues.service
- **Failure:** A registrar double-clicks "Register" (or the portal retries a timed-out POST): two requests run `findFirst` before either `create` commits, both see no existing row, and both insert. The student is now listed twice for the same course in the same exam period, inflating seat-allocation counts and any per-registration exam fee, with no server-side path to detect the duplicate afterwards (the same findFirst returns only the first row).
- **Fix:** Mirror the invigilator pattern: wrap check+create in `$transaction` and catch `Prisma.PrismaClientKnownRequestError` code `P2002` → the same ConflictException, and add the durable partial unique index `(tenant_id, exam_period_id, course_registration_id) WHERE course_registration_id IS NOT NULL` to the proposed-migrations file (both columns are nullable, so it must be partial).

## 150. [LOW/PLAUSIBLE] university — createCourseOffering has no duplicate guard and course_offerings has no unique constraint
`backend/src/university/university-write.service.ts:68`
- **Mechanism:** After the three FK tenant checks the method creates unconditionally:

```ts
return this.prisma.course_offerings.create({
  data: { tenant_id: tenantId, course_id: dto.course_id,
          academic_year_id: dto.academic_year_id, semester: dto.semester,
          ... current_enrollment: 0, ... } });
```

`course_offerings` in schema.prisma carries only indexes (`@@index([course_id, academic_year_id, semester])`) — no `@@unique` — while its structural sibling `course_sections` does have `@@unique([tenant_id, course_id, academic_year_id, semester, section_number])`. So neither the service nor the DB rejects a repeat.
- **Failure:** A registrar double-submits (or the client retries a 504'd POST) /university/course-offerings for the same course + academic year + semester. Two offering rows exist, each with its own `current_enrollment` counter and its own `lms_assignments`. GET /university/course-offerings lists the course twice, students/lecturers get split across the duplicates, and the exam-timetable dedup key (`tenant_id + exam_period_id + course_offering_id`) treats the pair as two schedulable exams for one course.
- **Fix:** Before the create, `findFirst({ where: { tenant_id, course_id, academic_year_id, semester } })` and either return the existing row (idempotent retry) or throw ConflictException; back it with a unique index on `(tenant_id, course_id, academic_year_id, semester)` in the proposed-migrations file.

## 151. [LOW/PLAUSIBLE] users-profiles — assignRole/setRoles never verify the target user_id is a member of the caller's tenant — a tenant admin can mint role rows for arbitrary platform accounts
`backend/src/users/users-roles-admin.service.ts:73`
- **Mechanism:** Both write paths take `userId` straight from the request (`dto.user_id` / `:id`) and write a row keyed on the caller's tenant, with no lookup that the target has a profile in that tenant:

```ts
const tenant = this.assertTenant(tenantId);
const normalized = this.assertValidRole(role);
await assertInviterCanGrant(this.prisma, tenant, actorUserId ?? '', role);
...
return this.prisma.user_roles.create({
  data: { user_id: userId, tenant_id: tenant, role: normalized },
  ...
});
```

The only guards are the role *ceiling* (which role may be granted) and `assertTenant` (which tenant is written) — neither constrains *whom* the row is attached to. `user_roles.user_id` FKs `auth_users`, so any platf
- **Failure:** An admin of tenant A obtains the auth UUID of an account that has no tenant-bound profile (a self-signed-up user pending onboarding, or a user whose profile was hard-deleted by the DELETE /users/:id path above) and POSTs /user-roles with that `user_id` and role `teacher`. The row is created under tenant A; on that account's next request RolesGuard's null-tenant fallback resolves `request.tenantId` to tenant A, silently enrolling an account that was never provisioned into tenant A into a role-gated tenant context, with no membership record and nothing in the tenant's user directory reflecting it.
- **Fix:** In both `assignRole` and `setRoles`, first resolve the target: `const target = await this.prisma.profiles.findFirst({ where: { id: userId, tenant_id: tenant }, select: { id: true } }); if (!target) throw new NotFoundException('User not found in tenant');` — so roles can only be granted or revoked for profiles that already belong to the caller's JWT tenant.

---

## OPEN (2026-07-25) — comms channel controls: enforcement deliberately NOT wired

`settings-comms.service.ts` — per-channel `is_active` / `is_enabled` and
`daily_limit` (sms_settings, communication_settings) are persisted and echoed
back to the settings screen, but no dispatch path reads them.

A dispatch guard was written and **deleted the same day**. Any retry must solve
these two first, both verified against the real code:

1. **Naive wiring over-blocks every tenant.** The guard's stated safety property
   was "only an EXPLICIT false disables a channel" — but `false` IS the database
   default: `schema.prisma` has `sms_settings.is_active Boolean? @default(false)`
   and `communication_settings.is_enabled Boolean? @default(false)`. Wiring it
   would silence SMS for every tenant that never opened the settings screen.
2. **The obvious wiring point is the wrong layer.** `SmsSenderService.sendSms` is
   also the transport for authentication OTP —
   `misc-auth-otp-challenge.service.ts` and
   `misc-guardian-otp-delivery.service.ts` both call it — so a marketing spend
   cap applied there would lock users out of logging in.

A real implementation needs a dispatch-intent distinction (transactional vs
bulk/marketing) and an "unconfigured => allowed" default.

## OPEN (2026-07-25) — feature flags: enforcement deliberately NOT wired

`feature-flags/feature-flag.guard.ts` is applied to zero endpoints. It is NOT
blanket-wired because `FeatureFlagsCoreService.isEnabled` resolves an unknown key
to `flag?.default_enabled ?? flag?.is_enabled ?? false` — i.e. **false** — and
most seeded flags are disabled (`advanced-analytics`, `bulk-sms`,
`offline_packs`, `analytics_kpis`, `payments_webhooks` all seed false in
migrations 20260207000007 / 20260402000001). Decorating their endpoints would
403 features that work today, and any environment where the seed never ran would
403 every gated route.

Adopting the subsystem is a product decision — which features are genuinely
flag-gated, and what each flag's default should be — not an audit fix.

## OPEN (2026-07-26) — plan student cap: enforcement written, then REVERTED

`entitlements-quota-limit.helper.ts` resolves a cap and
`enforceQuotaForCreate` is ready, but the create-path call was removed the same
day. Enforcing it would have **blocked enrolment at every school**.

Why: `tenants.max_students` is `Int? @default(100)` (schema.prisma model
tenants). Every tenant therefore carries a 100 cap by SCHEMA DEFAULT, not by any
plan decision, and the helper's "no cap configured → fail open" branch only fires
when the column is NULL — which is rare. A 900-student secondary school could not
enrol student #101.

There is no trustworthy per-tenant limit source today: `plan_catalog` exposes
only `features Json? @default("{}")` with no student limit, and nothing else
reads `max_students` except a config screen that echoes it back.

To make the paywall real, someone must first decide WHERE the cap lives —
a structured column on the plan, or a documented key inside `plan_catalog.features`
— and backfill existing tenants so the default no longer reads as a deliberate
100-student limit. That is a product decision, not an audit fix.

## OPEN (2026-07-26) — schema.prisma is missing tables that EXIST in the database

`book_loans` is in the baseline migration with
`book_id -> library_books.id ON DELETE CASCADE` and a `fine_amount DECIMAL(10,2)`,
but has NO model in `backend/prisma/schema.prisma`. Consequence: every typed
Prisma count is blind to it, so the library delete guard reported a book as
"never lent" while deleting it cascade-destroyed real loan history and collected
fine amounts. Patched with a tenant-scoped `$queryRaw` count, but that is a
workaround for one table.

The systemic problem: any cascade-safety reasoning built on schema.prisma is only
as complete as the schema, and the schema does not cover every table the database
actually has. Several guards added in this audit reason explicitly about
`onDelete` relations (backup restore, transport, lab, library, files) — each is
blind to whatever is missing.

Next step: introspect the live database (`prisma db pull` against a copy) and
diff the model list against the migrations, then re-derive the cascade closures
in `backup-restore-guard.helper.ts` from the complete set. Do NOT regenerate
schema.prisma blindly — it is hand-maintained in places and a full overwrite
would churn relation names the code depends on.

---

## R87 — verification-wired-to-nothing sweep (2026-07-26)

Fourteen instances of "a check that exists but never runs" were found by a
dedicated sweep. Most are fixed in the R87 commits; these are the ones that are
NOT code fixes and need an owner decision or infrastructure.

### OWNER ACTION — `DAST_TARGET_URL` repository variable

`zap-scan.yml` and `nuclei-scan.yml` ran weekly and skipped **every** step,
because `github.event.inputs.target_url` is populated only on
`workflow_dispatch` and is empty on a `schedule` run. Both jobs reported green
each Sunday having scanned nothing. They now fail loudly when no target is
configured. Set the repo variable `DAST_TARGET_URL` (Settings → Secrets and
variables → Actions → Variables) to a **staging** URL.

Deliberately not defaulted to production: DAST belongs against local/staging,
and the repo's own `pentest-operator` agent refuses production targets. Until
the variable is set, the weekly runs will fail — that is the intended, visible
state, and strictly better than the silent green they produced before.

### OWNER ACTION — backend for the security E2E suite

`apps/portal/e2e/security.spec.ts` and `tenant-isolation.spec.ts` contain the
auth-bypass, IDOR and tenant-isolation assertions. The CI e2e job starts only
the Vite dev server, never the NestJS backend, and never sets `API_URL` — so
every one of those assertions took a silent skip branch and the job went green
having verified none of the controls it is named after.

The skip is now centralised in `e2e/require-api.ts`: with
`E2E_REQUIRE_API=true` an unreachable API is a FAILURE; otherwise it skips with
a "NOT VERIFIED" annotation instead of a reassuring "skipping". To make these
real, point the e2e job at a reachable API (`API_URL`) and set
`E2E_REQUIRE_API=true`.

Same for `e2e/student-enrollment.spec.ts`: four tests were unconditionally
`.skip`ped with the stated unblock condition "the moment Render is unsuspended".
Render was decommissioned (the backend moved to Vercel), so that condition could
never arrive. They are now gated on `E2E_BACKEND_URL` — set it and they run.

### NOT FIXED BY DESIGN — `packages/dart-sdk/test`

262 generated `*_test.dart` files, 0 containing an `expect()`. Wiring them into
CI would produce a green check that reads as SDK coverage while asserting
nothing. See `packages/dart-sdk/test/README.md` for the measurement and for what
would have to be true before a `dart test` job is worth adding. The SDK contract
is guarded at its source by the `openapi-freshness` gate instead.

### Remaining, lower value

- Portal vitest coverage thresholds run only on a weekly cron
  (`portal-coverage.yml`), never on a PR, so a coverage regression merges freely
  and is reported the following Monday on main where it cannot block anything.
- `flutter analyze` is non-fatal (`|| echo`) in the Android and iOS
  release-artifact workflows; `flutter-ci.yml` does gate on it, but those artifact
  workflows do not. `dart run build_runner build` is `|| echo`'d in four
  workflows, so codegen failure is invisible and the build proceeds against
  stale generated files.
- Dead package.json scripts in apps/portal that no workflow invokes
  (`test:coverage`, `check:env`, `validate:deployment`, `test:web-vitals`,
  `performance:baseline`, `test:e2e:check`/`test:e2e:full`). Two are actively
  misleading: `test:web-vitals` ends in `|| echo "not yet implemented"` so it
  cannot fail, and CI calls the bare `test:e2e` rather than `test:e2e:full`,
  skipping the prerequisite check that would have caught the silent-skip problem
  above.

---

## R91 — `packages/dart-sdk` is an orphaned generated package (ARCHITECTURE DECISION NEEDED)

Measured 2026-07-26, and it is a documented rule being violated rather than a bug:

**CLAUDE.md says** (lines 43, 66, 253): "`packages/dart-sdk/` — Dart package
**consumed by Flutter app**, generated/derived from the same backend API spec",
"Flutter apps use `packages/dart-sdk` (Dio/http + JWT)", and in the Do/Don't
table: "Generate Dart API client from OpenAPI | **Don't** hand-write duplicate
API wrappers".

**Reality:**
- `packages/dart-sdk` is **not listed in `apps/flutter/pubspec.yaml`** at all.
- **Zero** files under `apps/flutter/lib` or `apps/flutter/test` import
  `package:brightpath_api`.
- The app hand-rolls `apps/flutter/lib/core/api/api_client.dart` (Dio + a single
  `AuthInterceptor`) — i.e. exactly the "hand-write duplicate API wrappers"
  the rule forbids.
- The generated package is **~69% stale**: `backend/openapi.json` declares 634
  schemas; `packages/dart-sdk/lib` contains 200 model files. 438 spec schemas
  have no corresponding Dart model.
- Its test directory is 262 generated `*_test.dart` stubs with **zero**
  `expect()` calls (see `packages/dart-sdk/test/README.md`).
- The `openapi-freshness` CI gate only verifies `backend/openapi.json` was
  regenerated when controllers/DTOs change. It does **not** check the SDK, so
  the SDK can rot indefinitely without any signal — the
  "verification-wired-to-nothing" class again.

**Why this surfaced now:** R90 renamed 22 colliding DTO classes and regenerated
the spec (607 -> 634 schemas). That widened the gap by 27, but the drift is
long-standing and predates it. Nothing broke, because nothing consumes the SDK.

**This is a product/architecture call, not an audit fix.** Three coherent options:

1. **Adopt it** — make the Flutter app depend on the SDK and replace the
   hand-rolled `ApiClient`. Honours CLAUDE.md and gives one source of truth for
   the contract, but it is a large refactor of every Flutter data call, and the
   SDK must first be regenerated and its 262 stub tests dealt with.
2. **Retire it** — delete `packages/dart-sdk`, drop the Dart-SDK row from the
   architecture tables in CLAUDE.md/AGENTS.md, and state that the Flutter app
   owns a hand-rolled client. Smallest change; removes a rotting artifact and a
   false claim from the docs. Loses the generated-contract benefit.
3. **Keep it and gate it** — regenerate the SDK in the same step as the spec and
   extend `openapi-freshness` to fail when the SDK is stale. Keeps the option
   open without adopting it yet, at the cost of maintaining a package nothing
   uses.

Recommendation: **(2) or (3)**, not (1) — until the Flutter app actually needs
the generated types, (1) buys a large refactor for no user-visible gain.
Deliberately NOT actioned unilaterally: options 1 and 2 both change a documented
architectural commitment.

---

## R91 — `invoices.balance`: Prisma declares a default the database cannot express (DESIGN DECISION NEEDED)

Found and partially fixed 2026-07-26. The data is repaired; the structural choice is not made.

**The disagreement.** `backend/prisma/schema.prisma` declares:

```prisma
balance Decimal? @default(dbgenerated("(total_amount - amount_paid)"))
```

`dbgenerated` tells Prisma "the DATABASE produces this value", so Prisma **omits
the column from its INSERT statements**. But the live column was verified as
`is_generated = NEVER`, `column_default = NULL` — the database produces nothing.
Every Prisma-created invoice therefore landed as `balance = NULL`.

**That annotation can never be satisfied by a column DEFAULT**: Postgres DEFAULT
expressions cannot reference other columns. So the schema is describing something
that does not and cannot exist as written.

**Why it cost money.** `supabase/functions/process-fee-reminders` selects overdue
invoices with `.gt("balance", 0)`. In SQL `NULL > 0` evaluates to NULL, not true,
so every NULL-balance row was **excluded** from the reminder query. Measured live:
all 10 invoices had `balance IS NULL`, including **6 with `status='pending'` owing
100.00–5000.00** — families who would silently never have been reminded.

**Already done:** backfilled all 10 rows to `total_amount - COALESCE(amount_paid,0)`
(migration `20260726170000`). 6 rows are now visible to the reminder query; 1 is
legitimately negative (an over-credited fixture: total 0.00, paid 5000.00).
Deliberately did **not** add a literal column DEFAULT — a default of 0 would be
actively worse, making a new unpaid invoice report a ZERO balance, which both looks
settled in the UI and still fails `.gt("balance", 0)`.

**Still open — pick one.** Eight backend files write `balance:` explicitly
(`invoice-balance.helper`, `payment-recredit`, `reconciliation-credit`,
`finance-gateway-invoice`, `invoice-create.helper`, `financial-mpesa-charge.guard`,
`finance-bank-accounts`, `integrations-messaging-test`), which constrains the options:

1. **`GENERATED ALWAYS AS (total_amount - COALESCE(amount_paid,0)) STORED`** —
   semantically correct and always accurate on INSERT *and* UPDATE. But a generated
   column cannot be written, so all eight explicit writers must be removed first.
   Largest change, best end state.
2. **A `BEFORE INSERT OR UPDATE` trigger** computing the same expression. Keeps
   `balance` correct through updates and tolerates the existing writers (it
   overrides them, which is arguably right — any explicit value that differs from
   total − paid is a bug). Adds hidden behaviour, which this codebase otherwise
   avoids.
3. **Drop the misleading `dbgenerated` annotation** so Prisma stops omitting the
   column, and require every write path to set it. Smallest schema change; relies on
   discipline, which is exactly what failed here.

Recommendation: **(2)**, with the trigger documented in the migration — it is the
only option that keeps the column correct on UPDATE without a large refactor. Note
that a DEFAULT alone would NOT have fixed updates even if it were expressible.

**Independently of the choice above**, readers should stop trusting the column:
`invoices-analytics.service.ts` already derives `total - paid` and carries the
comment "`balance` is a NULL-heavy generated column". The fee-reminder cron and
`send-payment-reminder` should do the same, so a future NULL or stale value cannot
suppress a reminder again. That code change is tracked with the R91 fix batch.

---

## R91 — the backend Lint CI step has been failing, so eslint/prettier enforce NOTHING (wired-to-nothing #6)

Measured 2026-07-26 with the exact CI command, real exit code (no pipe):

```
cd backend && ./node_modules/.bin/eslint "{src,apps,libs,test}/**/*.ts" --max-warnings=0
→ REAL EXIT: 1
→ 412 problems (408 errors, 4 warnings) across 169 files
→ 401 errors auto-fixable with --fix
```

`.github/workflows/backend-deploy.yml:50` runs `npm run lint:ci`, which is exactly
that command. So the step has been red, and no PR has been gated on backend lint or
formatting for a long time. Memory records `lint 0/0` back in May
(`handoff_session_2026-05-04`), so this rotted after that point.

This is the **sixth** instance of the highest-yield class in this audit, after:
portal vitest wired to nothing, `--frozen-lockfile` not enforced, semgrep custom
rules never run, the entire Deno edge suite unrun (5 red tests), and
`.husky/pre-commit` skipped for want of a +x bit.

**Attribution, measured not assumed:** of the 169 dirty files, **158 were not
touched by the last 6 commits** — the rot is overwhelmingly pre-existing. 11 were
touched by this session's rounds and are mine to clean.

### Why this is NOT a one-command fix

`npm run lint` is `eslint --fix`, and prettier reflows long lines into multi-line
form, which ADDS lines. Ten files sit close enough to their god-file cap that
formatting pushes them over, converting a lint error into a CI **gate** failure:

| file | now | after --fix | cap | over |
|---|---|---|---|---|
| `enrollments/enrollments-mutations.service.ts` | 200 | 210 | 200 | +10 |
| `boarding/boarding-exeat.service.ts` | 200 | 206 | 200 | +6 |
| `departments/departments.service.ts` | 200 | 204 | 200 | +4 |
| `entitlements/entitlements-quota.service.ts` | 200 | 204 | 200 | +4 |
| `grades/grades-enrollments.service.ts` | 199 | 202 | 200 | +2 |
| `institution/services/jss-clubs.service.ts` | 199 | 202 | 200 | +2 |
| `finance/payments-gateway.service.ts` | 199 | 202 | 200 | +2 |
| `communication/communication-broadcast-dispatch.service.ts` | 199 | 202 | 200 | +2 |
| `assets/assets.service.ts` | 200 | 202 | 200 | +2 |
| `students/students-profile.service.ts` | 198 | 201 | 200 | +1 |

So a naive `npm run lint` today turns a dead check into a broken build. Each of
those ten needs the CLAUDE.md extraction treatment (move a cohesive block into a new
uncapped `-helper.ts`), NOT comment deletion — several of those comments document
live invariants.

### Recommended sequence

1. Extract the ten files above so each has headroom, verifying gate [1] of
   `scripts/ci-local-gates.sh` after each.
2. Run one `prettier --write` sweep over `backend/src`, then re-check every
   `*.service.ts`/`*.controller.ts` line count (more files may land at their cap
   once formatting shifts).
3. Fix the ~7 non-prettier errors individually (including
   `timetable-conflict-guard.ts` `excludeId` — see the separate note below).
4. Only then is `lint:ci` a real gate. Add it to `scripts/ci-local-gates.sh` so it
   is checked locally too, since a CI-only check is how this rotted unnoticed.

### Related, smaller, and worth fixing with it

`backend/src/timetable/timetable-conflict-guard.ts` declares an `excludeId`
parameter that the function body never reads, while its own docstring claims
"`excludeId` is the UPDATE path's own row — it must not be counted as a conflict
against itself (a no-op save would otherwise 409)." That claim is false for this
function. The real self-exclusion lives in
`timetable-update-conflict-guard.ts` (`id: { not: excludeId }`), so there is **no
live bug** — but a future caller passing `excludeId` here would reasonably believe
self-exclusion happens and it would not. Either thread the parameter into
`overlapWhere` or delete it and the false docstring sentence. Predates R90
(present at HEAD~2).

## R23-LIB-1 — `organizationRecordScopeWhere` null arm on NOT NULL columns (INV-VERIFY-013 sweep, 2026-10-10)

**Defect class.** `common/organization-scope.helper.ts#organizationRecordScopeWhere`
returns `AND[OR[{organization_id:{in:[...]}}, {organization_id:null}]]` for a
school-bound caller. The `null` arm exists for NULLABLE legacy columns (a record
with no school is tenant-wide content). On a column that is declared `NOT NULL`
Prisma rejects a `null` filter with `PrismaClientValidationError`, which the global
filter answers as HTTP 400 "The request contains invalid data." for a legitimate
actor - and Sentry never alerts, because a validation error is mapped to a client
fault. It only shows for a caller whose capability row names a school
(`user_roles.organization_id` set, the ADR-006 shape); a tenant-wide caller
(`organization_id IS NULL` role row) takes the `{}` branch and works, so
single-school tenants and every test that seeds NULL-school role rows stay green.

**Found by.** The BPA-LIBRARY (feature 23) converge review replayed the migration
corpus on PostgreSQL 17 and ran the real services as a school-bound actor: 14 of 19
operations failed. All 236 anchor tests passed because the in-memory fakes accepted
`null` on required columns.

**Closed in this slice.** The 13 BPA-LIBRARY tables and the legacy library catalogue
(`library_books`, whose reads failed identically on base) now use
`library-organization-scope.helper.ts#libraryRecordScopeWhere`
(`{ organization_id: { in: [...] } }`, no null arm). The shared in-memory library
database (`backend/test/support/library-fake-db.ts`) now rejects a null filter on a
column that `prisma/schema.prisma` declares required, so reinstating the arm fails 67
of the 137 D4/D5 tests.

**OPEN - same helper, other callers** (column nullability read from
`prisma/schema.prisma` on 2026-10-10; none is touched by the library slice):

| call site | model.column | verdict |
|---|---|---|
| `academic/programs.service.ts:131` | `programs.organization_id` | NOT NULL - same defect |
| `students/students-list-page.helper.ts:47` | `students.organization_id` | NOT NULL - same defect |
| `students/students-transcript.service.ts:47,99` | `students.organization_id` | NOT NULL - same defect |
| `students/student-atomic-update.helper.ts:47` | `students.organization_id` | NOT NULL - same defect |
| `common/health-admin.controller.ts:72` | `students.organization_id` (also `invoices`, nullable) | NOT NULL on the students count - same defect |
| `offline/offline-preload.service.ts:111,129` | `students`, `classes` | NOT NULL - same defect |
| `offline/offline-preload-attendance.util.ts:31,38` | `students`, `classes` (relation filters) | NOT NULL - same defect |
| `staff/staff-organization-scope.helper.ts:62` (`staffOrganizationScopeWhere`) | `staff.organization_id` | NOT NULL - same defect |
| `staff/staff-hod.service.ts:169` | `organizations` has NO `organization_id` column | different defect: unknown field for a school-bound caller |
| `calendar/calendar-events-complete-read.helper.ts:33`, `classes/classes-grade-levels.service.ts:49`, `academic/grade-levels.service.ts:89,116`, `academic/grade-level-reparent.helper.ts:54`, `lab/*` (`lab_chemicals`, `lab_equipment`), `institution/services/jss-directory-pages.helper.ts:35` (`student_clubs`), `users/users-roles-admin.service.ts:81` and `staff/staff-hod-complete-read.helper.ts:64` (`user_roles`), `communication/communication-broadcast-scope.helper.ts:29` (`broadcast_logs`), `communication/communication-templates-read.service.ts:68` | nullable | null arm is valid |

**Fix shape.** Give the common helper a per-column nullability argument (or a
sibling `organizationRequiredRecordScopeWhere`) and make each NOT NULL caller above use
it; prove each with a real-PostgreSQL case for a school-bound actor, because the unit
fakes elsewhere in the repo still accept `null` on required columns (the library fake
is the only one that models the Prisma column contract).
