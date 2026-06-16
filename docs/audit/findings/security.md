# Security & Performance Audit Findings

| id | severity | owasp_or_asvs | file:line | evidence_command | root_cause | proposed_fix |
|----|----------|---------------|-----------|------------------|------------|--------------|
| PERF-GRADES-001 | MEDIUM | ASVS V11.1 (Business Logic / resource consumption); OWASP A05:2021 Security Misconfiguration (inefficient resource handling) | backend/src/grades/grades-student-report.service.ts:130-145, 157 | `grep -n "for (const \[subjectId, e\] of bySubject)\|position: await this.classPosition\|grades.groupBy({" backend/src/grades/grades-student-report.service.ts` | `subjectPerformance()` loops `bySubject` and `await`s `classPosition()` once per subject; each call issues a separate sequential `prisma.grades.groupBy({ by:['student_id'], where:{ tenant_id, subject_id, class_section_id } })`. No `Promise.all`/batching/memoization. N (= subjects the student takes, 8-15 secondary/university) sequential round-trips per request on the parent/student/teacher-facing `GET /grades/student/:studentId/subject-performance`. Per-call query IS index-supported (`idx_grades_class_subject` on (class_section_id, subject_id, assessment_id)) so it is selective, not a full-table scan, but the round-trip multiplication is real and amplified during exam-result-release bursts. | Replace per-subject loop with a single `prisma.grades.groupBy({ by:['subject_id','class_section_id','student_id'], where:{ deleted_at:null, tenant_id }, _avg:{ percentage:true } })` (filtered to the subject/section set present in `bySubject`), build an in-memory map of classmate averages keyed by (subject_id, class_section_id), then compute each subject's 1-based position from that map. Collapses N sequential queries to 1. (Owner approval not required — file is outside auth/payment/RLS guarded zones.) |

## Notes
- Evidence output (verified on branch audit/launch-final, service last modified 253d9b30 2026-06-10):
  - Line 130: `for (const [subjectId, e] of bySubject) {`
  - Line 139: `position: await this.classPosition(`
  - Line 157: `const rows = await this.prisma.grades.groupBy({`
- Reachability confirmed: grades-student-report.controller.ts:52-62, `@Roles(...REPORT_ROLES)` = TEACHER/ADMIN/SCHOOL_ADMIN/PRINCIPAL/HOD/PARENT/STUDENT, guarded by SupabaseGuard+RolesGuard+ParentChildGuard.
- Magnitude caveat: the prior lens claimed each groupBy scans "the large grades table"; the predicate (tenant_id+subject_id+class_section_id) is index-backed (idx_grades_class_subject), so each call is selective. The real cost is N sequential round-trips, not N full scans — severity held at MEDIUM (lower end).

---

## SEC-COMM-NOTIF-01 — markNotificationsRead: N+1 fan-out + uncapped `ids` array (no @ArrayMaxSize)

- **id:** SEC-COMM-NOTIF-01
- **severity:** MEDIUM
- **owasp_or_asvs:** A04:2021 Insecure Design (resource-exhaustion / unbounded input) / ASVS V5.1.2 (input length bounds) & V12.1 / V11.1.4 anti-automation
- **file:line:** backend/src/communication/communication.service.ts:165-169 (Promise.all over ids.map); backend/src/notifications/notification-records.service.ts:49,63 (2 queries per id); backend/src/communication/dto/comm-notifications.dto.ts:9-12 (@ArrayMinSize(1) only, no @ArrayMaxSize); backend/src/communication/communication-broadcasts.controller.ts:49-57 (endpoint reachable by STUDENT/PARENT/TEACHER)
- **evidence_command:**
  ```
  grep -n "ids.map(" backend/src/communication/communication.service.ts; \
  grep -n "ArrayMinSize\|ArrayMaxSize\|ids!: string" backend/src/communication/dto/comm-notifications.dto.ts; \
  grep -n "findFirst\|\.update(\|updateMany" backend/src/notifications/notification-records.service.ts; \
  grep -n "ArrayMaxSize" backend/src/assets/dto/assets.dto.ts
  ```
- **evidence_output:** communication.service.ts:166 `ids.map((id) =>` inside `await Promise.all(...)`. comm-notifications.dto.ts:10 `@ArrayMinSize(1)`, line 11 `@IsUUID('4', { each: true })`, no `@ArrayMaxSize` anywhere (import line 2 only imports `IsArray, IsUUID, ArrayMinSize`). notification-records.service.ts:49 `findFirst` + :63 `update` per id (2N queries); the sibling `markAllAsRead` (:73) already proves a single `updateMany` is feasible. assets/dto/assets.dto.ts:240 `@ArrayMaxSize(100, ...)` — project convention to cap array inputs, absent here.
- **root_cause:** `markNotificationsRead` iterates the request-supplied `ids` array and dispatches `markAsRead` (a `findFirst` then `update`, 2 queries) per element with no upper bound on array length. The DTO validates element *content* (`@IsUUID('4', { each: true })`) and a minimum (`@ArrayMinSize(1)`) but never the array *length*. The global ValidationPipe imposes no default array-length cap.
- **impact:** Any authenticated low-tier user (STUDENT/PARENT/TEACHER per the @Roles on communication-broadcasts.controller.ts:50-56) can POST `{"ids":[<thousands of valid v4 uuids>]}`; the handler fires 2*N DB round-trips dispatched concurrently via Promise.all against the finite Prisma connection pool, queuing/blocking other requests (pool exhaustion / latency amplification). Tenant isolation itself is NOT broken — `markAsRead` correctly scopes by `recipient_id: userId` + `tenant_id` — so this is an availability/efficiency defect, not a data-leak/IDOR. Even normal use is an N+1 (50 ids = 100 queries where one `updateMany` suffices).
- **proposed_fix:** (1) Add `@ArrayMaxSize(<N, e.g. 100>)` to `MarkNotificationsReadDto.ids` (and import it), mirroring assets.dto.ts:240. (2) Replace the per-id loop with a single tenant-scoped bulk update — `prisma.notifications.updateMany({ where: { id: { in: ids }, recipient_id: userId, tenant_id: tenantId, deleted_at: null }, data: { status: 'read' } })` — exactly as `markAllAsRead` (notification-records.service.ts:72-83) already does; return the `count`. (Verification-gatekeeper to re-verify; not marking resolved.)

## F-InvoiceDetail-ShapeDrift — InvoiceDetail reads a shape the backend never returns (silent dead data)

- id: F-INVOICEDETAIL-SHAPEDRIFT
- severity: MEDIUM
- owasp_or_asvs: ASVS V13.1 (API/data integrity) — not a security/authz hole; data-correctness defect on a money-facing screen. (No OWASP Top-10 category; closest is A04 Insecure Design re: contract drift.)
- file:line: apps/portal/src/pages/InvoiceDetail.tsx:151,174,199 (also guardian 160,163); backend backend/src/finance/invoices-query.service.ts:62-71 (findOne include)
- evidence_command:
  - `grep -n 'invoiceItems' backend/src/finance/invoices-query.service.ts`
  - `grep -n 'invoice_items\|terms?\.name\|profiles?\.full_name' apps/portal/src/pages/InvoiceDetail.tsx`
  - `grep -n 'fetchInvoiceById' apps/portal/src/lib/api/financial/invoices.ts` (returns `data` verbatim, no transform)
  - `awk '/^model invoices /{f=1} f{print} /^}/{if(f)exit}' backend/prisma/schema.prisma | grep -niE 'invoiceItems|terms'` (relation is `invoiceItems`; `terms` exists but not included by findOne)
- evidence_output: backend findOne includes `invoiceItems: true` (camelCase Prisma relation) + a `students` select of only `{id, first_name, last_name, admission_number}`; it does NOT include `terms`, nested `students.profiles`, or `guardian_name`/`guardian_phone`. Controller (finance-invoices.controller.ts:73-80) returns the service object raw; portal `fetchInvoiceById` returns `data` verbatim; backend-api-client only unwraps the `{success,data,meta}` envelope (no case conversion). Component reads `invoice.invoice_items` (snake) → undefined → zero item rows; `invoice.students.profiles.full_name` → blank student; `invoice.terms.name` → "N/A"; guardian fields → "N/A".
- root_cause: Frontend↔backend contract drift. Portal binds to a Supabase-era invoice shape (snake_case `invoice_items`, nested `students.profiles.full_name`, `terms`, guardian fields) that the NestJS/Prisma findOne does not produce. All reads are optional-chained, so the drift is silent (no crash), surfacing as blank/N-A/empty financial data on every invoice.
- proposed_fix: Backend findOne should return the shape the portal consumes (preferred, since this is a read endpoint outside the protected auth/payment/RLS zones): add `terms: { select: { name: true } }`, expand `students.select` to include `profiles: { select: { full_name: true } }`, `guardian_name`, `guardian_phone`, and alias `invoiceItems` to `invoice_items` (or map in the controller). Alternatively fix the component to read `invoice.invoiceItems`, build the student name from `first_name`/`last_name`, drop `terms`/guardian until the backend provides them. Either way add a hook/component test asserting line items render and student name is non-blank. Do NOT weaken any control. (Note: backend/src/finance is NOT in a constrained zone, so a direct service edit is permitted; verification-gatekeeper to re-verify.)
