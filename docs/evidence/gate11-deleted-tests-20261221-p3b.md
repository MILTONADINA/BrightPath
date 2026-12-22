# Gate [11] deleted-test ledger — continuation p3b

Status: PARTIAL. 2 of 20 supplied files reviewed in order. Audit base 6743a871c1499c1cf7385fac111bff9083cc9f2e; launch e0d561a051. No floor, gate-pass, canonical coverage or release claim.

Counts are AST declarations, including loop-generated declarations once, not expanded runtime cases. Retained matching uses full describe/test path plus occurrence, then unique same/extended title, following the earlier probe. Every unmatched declaration receives a manual disposition. Absence of a fictitious method at the audit base is not described as a product retirement. DTO/id differences in refusal rows are disclosed rather than presented as byte-identical calls.

Totals: FOLDED 5; RENAMED 4; DELETED WITH REASON 19; DELETED WITHOUT REASON 0; restored scenarios 0. Detector after: None.

## 1. backend/src/finance/payments.service.spec.ts

Base → launch → after declarations: 88 → 76 → 76; retained unchanged/changed 71/1.

- Base :142 PaymentsService > should be defined (occurrence 0)
  DELETED WITH REASON. Construction-only presence is subsumed by a live create result tenant_id and exact tenant-stamped write assertion.
  Current backend/src/finance/payments.service.spec.ts:158: PaymentsService > create succeeds with unique reference.
- Base :550 PaymentsService > findOne > should return null when user has no tenant (occurrence 0)
  RENAMED. Same findOne(null-tenant) invocation now asserts opaque 404 Payment not found instead of obsolete null result; 69eb014964 updates this contract.
  Current backend/src/finance/payments.service.spec.ts:546: PaymentsService > findOne > should refuse detail when user has no tenant.
- Base :1265 PaymentsService > getPaymentsByMethod — branch edge cases (occurrence 0)
  RENAMED. Same omitted-argument call now asserts the aggregate projection and exact undefined-id tenant lookup; this mock test does not prove Prisma accepts undefined.
  Current backend/src/finance/payments.service.spec.ts:1277: PaymentsService > getPaymentsByMethod — forwards the caller id verbatim to the tenant lookup (undefined here; Prisma refuses an undefined unique key at runtime).
- Base :1273 PaymentsService > payments — null field fallbacks > recordPayment handles null amount_paid and total_amount on invoice (occurrence 0)
  DELETED WITH REASON. recordPayment has no method implementation in PaymentsService at audit base or launch; removed in f22010800a. The named real create API tests the intended boundary, not the swallowed TypeError from a fictitious method. No method retirement is claimed.
  Current backend/src/finance/payments.service.spec.ts:1290: PaymentsService > branch coverage — fallback arms > create with invoice.amount_paid=null and total_amount=null (L34,L35 ?? arms): a zero payment is written in the caller tenant with the invoice currency.
- Base :1300 PaymentsService > payments — null field fallbacks > recordPayment handles overpayment (amount > outstanding) (occurrence 0)
  DELETED WITH REASON. recordPayment has no method implementation in PaymentsService at audit base or launch; removed in f22010800a. The named real create API tests the intended boundary, not the swallowed TypeError from a fictitious method. No method retirement is claimed.
  Current backend/src/finance/payments.service.spec.ts:1322: PaymentsService > branch coverage — fallback arms > create overpayment guard throws when amount > outstanding (L37 if arm1).
- Base :1326 PaymentsService > payments — null field fallbacks > recordPayment handles existing receipt_number (occurrence 0)
  DELETED WITH REASON. recordPayment has no method implementation in PaymentsService at audit base or launch; removed in f22010800a. The named real create API tests the intended boundary, not the swallowed TypeError from a fictitious method. No method retirement is claimed.
  Current backend/src/finance/payments.service.spec.ts:1340: PaymentsService > branch coverage — fallback arms > create throws on duplicate receipt_number (L49 if arm1).
- Base :1353 PaymentsService > payments — null field fallbacks > recordPayment handles payment_reference provided (occurrence 0)
  DELETED WITH REASON. recordPayment has no method implementation in PaymentsService at audit base or launch; removed in f22010800a. The named real create API tests the intended boundary, not the swallowed TypeError from a fictitious method. No method retirement is claimed.
  Current backend/src/finance/payments.service.spec.ts:1353: PaymentsService > branch coverage — fallback arms > create throws on duplicate payment_reference (L55 if arm1).
- Base :1381 PaymentsService > payments — null field fallbacks > createPaymentPlan handles termly frequency (occurrence 0)
  DELETED WITH REASON. The live termly plan test asserts exact four-month due dates, split amounts, tenant stamps and end date. Old reversed-signature or unlinked-invoice fixtures could fail before schedule creation; their intended frequency behavior is covered by this valid linked plan, not their malformed argument bytes.
  Current backend/src/finance/payments.service.spec.ts:1169: PaymentsService > createPaymentPlan > should create termly installments.
- Base :1407 PaymentsService > branch coverage — fallback arms > create with invoice.amount_paid=null and total_amount=null (L34,L35 ?? arms) (occurrence 0)
  RENAMED. Same zero create fixture remains and now asserts the payment write fields as well as the inherited presence assertion.
  Current backend/src/finance/payments.service.spec.ts:1290: PaymentsService > branch coverage — fallback arms > create with invoice.amount_paid=null and total_amount=null (L34,L35 ?? arms): a zero payment is written in the caller tenant with the invoice currency.
- Base :1475 PaymentsService > branch coverage — fallback arms > confirmPayment with amount_paid=0 and total_amount=0 (L312,L314 || arms) (occurrence 0)
  DELETED WITH REASON. confirmPayment has no method implementation in PaymentsService at audit base or launch; removed in f22010800a. The real reconcile assertion checks credit and balance; not equivalent to the nonexistent call or non-schema null payment amount.
  Current backend/src/finance/payments.service.spec.ts:1373: PaymentsService > reconcile branch: null invoice amounts (L312/314) > reconciles a pending payment whose invoice amount_paid is null: credits 200 atomically and recomputes partial from the re-read (schema: amount_paid is the only nullable amount).
- Base :1491 PaymentsService > branch coverage — fallback arms > createPaymentPlan with frequency=termly (L402 else-if arm1) (occurrence 0)
  DELETED WITH REASON. The live termly plan test asserts exact four-month due dates, split amounts, tenant stamps and end date. Old reversed-signature or unlinked-invoice fixtures could fail before schedule creation; their intended frequency behavior is covered by this valid linked plan, not their malformed argument bytes.
  Current backend/src/finance/payments.service.spec.ts:1169: PaymentsService > createPaymentPlan > should create termly installments.
- Base :1523 PaymentsService > confirmPayment — null amount fallbacks > should handle null amount_paid and total_amount (L312,L314) (occurrence 0)
  DELETED WITH REASON. confirmPayment has no method implementation in PaymentsService at audit base or launch; removed in f22010800a. The real reconcile assertion checks credit and balance; not equivalent to the nonexistent call or non-schema null payment amount.
  Current backend/src/finance/payments.service.spec.ts:1373: PaymentsService > reconcile branch: null invoice amounts (L312/314) > reconciles a pending payment whose invoice amount_paid is null: credits 200 atomically and recomputes partial from the re-read (schema: amount_paid is the only nullable amount).
- Base :1551 PaymentsService > reconcile branch: null invoice amounts (L312/314) > should handle null amount_paid and total_amount on invoice (occurrence 0)
  RENAMED. Same reconcile entry point now checks atomic credit, partial status, 300 balance, audit and exact success. Invalid null payment amount/total are replaced by schema-conforming amounts; only amount_paid is nullable.
  Current backend/src/finance/payments.service.spec.ts:1373: PaymentsService > reconcile branch: null invoice amounts (L312/314) > reconciles a pending payment whose invoice amount_paid is null: credits 200 atomically and recomputes partial from the re-read (schema: amount_paid is the only nullable amount).
- Base :1573 PaymentsService > createPaymentPlan branch: termly frequency (L402) > should handle termly payment frequency (occurrence 0)
  DELETED WITH REASON. The live termly plan test asserts exact four-month due dates, split amounts, tenant stamps and end date. Old reversed-signature or unlinked-invoice fixtures could fail before schedule creation; their intended frequency behavior is covered by this valid linked plan, not their malformed argument bytes.
  Current backend/src/finance/payments.service.spec.ts:1169: PaymentsService > createPaymentPlan > should create termly installments.
- Base :1593 PaymentsService > createPaymentPlan — termly frequency > should create installments with 4-month intervals for termly (occurrence 0)
  DELETED WITH REASON. The live termly plan test asserts exact four-month due dates, split amounts, tenant stamps and end date. Old reversed-signature or unlinked-invoice fixtures could fail before schedule creation; their intended frequency behavior is covered by this valid linked plan, not their malformed argument bytes.
  Current backend/src/finance/payments.service.spec.ts:1169: PaymentsService > createPaymentPlan > should create termly installments.
- Base :1615 PaymentsService > createPaymentPlan — termly frequency > should space installments 4 months apart for termly frequency (occurrence 0)
  DELETED WITH REASON. The live termly plan test asserts exact four-month due dates, split amounts, tenant stamps and end date. Old reversed-signature or unlinked-invoice fixtures could fail before schedule creation; their intended frequency behavior is covered by this valid linked plan, not their malformed argument bytes.
  Current backend/src/finance/payments.service.spec.ts:1169: PaymentsService > createPaymentPlan > should create termly installments.

## 2. backend/src/medical-records/medical-records.controller.spec.ts

Base → launch → after declarations: 31 → 21 → 21; retained unchanged/changed 19/0.

- Base :66 MedicalRecordsController > should be defined (occurrence 0)
  DELETED WITH REASON. Construction-only presence is replaced by the named create result and tenant-stamp assertions.
  Current backend/src/medical-records/medical-records.controller.spec.ts:86: MedicalRecordsController > create > should create a medical record with tenant.
- Base :351 MedicalRecordsController > create — user absent (occurrence 0)
  FOLDED. Same mutation handler and absent/falsy principal now runs in the loop matrix, with exact exception class, no service call and no audit. Empty DTO construction preserves the refusal path before DTO/service use.
  Current backend/src/medical-records/medical-records.controller.spec.ts:420: MedicalRecordsController > missing or falsy identity is refused before any read, write or audit > `${name} — user absent → ${refusal.name}`. Row {"method": "create", "shape": "user absent", "table_line": 381, "callback_line": 420}.
- Base :357 MedicalRecordsController > findAll — user absent (occurrence 0)
  DELETED WITH REASON. The removed declaration invoked the stale MedicalRecordsController receiver for a read method owned by MedicalRecordsReadController at the audit base. The named loop row now calls the real read handler and asserts the typed refusal plus no service/audit call; no behavioral credit is claimed for the old swallowed missing-method TypeError.
  Current backend/src/medical-records/medical-records.controller.spec.ts:420: MedicalRecordsController > missing or falsy identity is refused before any read, write or audit > `${name} — user absent → ${refusal.name}`. Row {"method": "findAll", "shape": "user absent", "table_line": 387, "callback_line": 420}.
- Base :363 MedicalRecordsController > findAll — falsy tenant/sub (occurrence 0)
  DELETED WITH REASON. The removed declaration invoked the stale MedicalRecordsController receiver for a read method owned by MedicalRecordsReadController at the audit base. The named loop row now calls the real read handler and asserts the typed refusal plus no service/audit call; no behavioral credit is claimed for the old swallowed missing-method TypeError.
  Current backend/src/medical-records/medical-records.controller.spec.ts:426: MedicalRecordsController > missing or falsy identity is refused before any read, write or audit > `${name} — falsy tenant/sub → ${refusal.name}`. Row {"method": "findAll", "shape": "falsy tenant/sub", "table_line": 387, "callback_line": 426}.
- Base :373 MedicalRecordsController > findByStudent — user absent (occurrence 0)
  DELETED WITH REASON. The removed declaration invoked the stale MedicalRecordsController receiver for a read method owned by MedicalRecordsReadController at the audit base. The named loop row now calls the real read handler and asserts the typed refusal plus no service/audit call; no behavioral credit is claimed for the old swallowed missing-method TypeError.
  Current backend/src/medical-records/medical-records.controller.spec.ts:420: MedicalRecordsController > missing or falsy identity is refused before any read, write or audit > `${name} — user absent → ${refusal.name}`. Row {"method": "findByStudent", "shape": "user absent", "table_line": 393, "callback_line": 420}.
- Base :384 MedicalRecordsController > findByStudent — falsy tenant/sub (occurrence 0)
  DELETED WITH REASON. The removed declaration invoked the stale MedicalRecordsController receiver for a read method owned by MedicalRecordsReadController at the audit base. The named loop row now calls the real read handler and asserts the typed refusal plus no service/audit call; no behavioral credit is claimed for the old swallowed missing-method TypeError.
  Current backend/src/medical-records/medical-records.controller.spec.ts:426: MedicalRecordsController > missing or falsy identity is refused before any read, write or audit > `${name} — falsy tenant/sub → ${refusal.name}`. Row {"method": "findByStudent", "shape": "falsy tenant/sub", "table_line": 393, "callback_line": 426}.
- Base :394 MedicalRecordsController > getEmergencyInfo — user absent (occurrence 0)
  DELETED WITH REASON. The removed declaration invoked the stale MedicalRecordsController receiver for a read method owned by MedicalRecordsReadController at the audit base. The named loop row now calls the real read handler and asserts the typed refusal plus no service/audit call; no behavioral credit is claimed for the old swallowed missing-method TypeError.
  Current backend/src/medical-records/medical-records.controller.spec.ts:420: MedicalRecordsController > missing or falsy identity is refused before any read, write or audit > `${name} — user absent → ${refusal.name}`. Row {"method": "getEmergencyInfo", "shape": "user absent", "table_line": 399, "callback_line": 420}.
- Base :405 MedicalRecordsController > getEmergencyInfo — falsy tenant/sub (occurrence 0)
  DELETED WITH REASON. The removed declaration invoked the stale MedicalRecordsController receiver for a read method owned by MedicalRecordsReadController at the audit base. The named loop row now calls the real read handler and asserts the typed refusal plus no service/audit call; no behavioral credit is claimed for the old swallowed missing-method TypeError.
  Current backend/src/medical-records/medical-records.controller.spec.ts:426: MedicalRecordsController > missing or falsy identity is refused before any read, write or audit > `${name} — falsy tenant/sub → ${refusal.name}`. Row {"method": "getEmergencyInfo", "shape": "falsy tenant/sub", "table_line": 399, "callback_line": 426}.
- Base :415 MedicalRecordsController > update — user absent (occurrence 0)
  FOLDED. Same mutation handler and absent/falsy principal now runs in the loop matrix, with exact exception class, no service call and no audit. Empty DTO construction preserves the refusal path before DTO/service use.
  Current backend/src/medical-records/medical-records.controller.spec.ts:420: MedicalRecordsController > missing or falsy identity is refused before any read, write or audit > `${name} — user absent → ${refusal.name}`. Row {"method": "update", "shape": "user absent", "table_line": 405, "callback_line": 420}.
- Base :427 MedicalRecordsController > update — falsy tenant/sub (occurrence 0)
  FOLDED. Same mutation handler and absent/falsy principal now runs in the loop matrix, with exact exception class, no service call and no audit. Empty DTO construction preserves the refusal path before DTO/service use.
  Current backend/src/medical-records/medical-records.controller.spec.ts:426: MedicalRecordsController > missing or falsy identity is refused before any read, write or audit > `${name} — falsy tenant/sub → ${refusal.name}`. Row {"method": "update", "shape": "falsy tenant/sub", "table_line": 405, "callback_line": 426}.
- Base :439 MedicalRecordsController > remove — user absent (occurrence 0)
  FOLDED. Same mutation handler and absent/falsy principal now runs in the loop matrix, with exact exception class, no service call and no audit. Empty DTO construction preserves the refusal path before DTO/service use.
  Current backend/src/medical-records/medical-records.controller.spec.ts:420: MedicalRecordsController > missing or falsy identity is refused before any read, write or audit > `${name} — user absent → ${refusal.name}`. Row {"method": "remove", "shape": "user absent", "table_line": 411, "callback_line": 420}.
- Base :447 MedicalRecordsController > remove — falsy tenant/sub (occurrence 0)
  FOLDED. Same mutation handler and absent/falsy principal now runs in the loop matrix, with exact exception class, no service call and no audit. Empty DTO construction preserves the refusal path before DTO/service use.
  Current backend/src/medical-records/medical-records.controller.spec.ts:426: MedicalRecordsController > missing or falsy identity is refused before any read, write or audit > `${name} — falsy tenant/sub → ${refusal.name}`. Row {"method": "remove", "shape": "falsy tenant/sub", "table_line": 411, "callback_line": 426}.

## Verification

Command: cd "/Users/milton/Projects/BrightPath-runtime/work/w-g11-p3b-1222/backend" && nice -n 10 "/opt/homebrew/Cellar/node/26.14.0_2/bin/node" "/Users/milton/Projects/BrightPath-runtime/work/w-g11-p3b-1222/node_modules/.pnpm/jest@30.5.2_@types+node@25.9.9_babel-plugin-macros@3.1.0_ts-node@10.9.2_@swc+core@1.16.18_@sw_z2jyg7gvmvdued7gk2bj53juza/node_modules/jest/bin/jest.js" "--runTestsByPath" "src/finance/payments.service.spec.ts" "--maxWorkers=2" "--colors=false"
Exit 0; Ran all test suites within paths "src/finance/payments.service.spec.ts".

Command: cd "/Users/milton/Projects/BrightPath-runtime/work/w-g11-p3b-1222/backend" && nice -n 10 "/opt/homebrew/Cellar/node/26.14.0_2/bin/node" "/Users/milton/Projects/BrightPath-runtime/work/w-g11-p3b-1222/node_modules/.pnpm/jest@30.5.2_@types+node@25.9.9_babel-plugin-macros@3.1.0_ts-node@10.9.2_@swc+core@1.16.18_@sw_z2jyg7gvmvdued7gk2bj53juza/node_modules/jest/bin/jest.js" "--runTestsByPath" "src/medical-records/medical-records.controller.spec.ts" "--maxWorkers=2" "--colors=false"
Exit 0; Ran all test suites within paths "src/medical-records/medical-records.controller.spec.ts".

## Folded mutation sample

First twenty FOLDED declarations in supplied file order, then original declaration line; each scenario gets a scratch production wrong-return mutation.

## Files left

- backend/src/finance/invoices.service.spec.ts
- backend/src/assessments/assessments.service.spec.ts
- backend/src/staff/staff.service.spec.ts
- backend/src/timetable/timetable-entries.controller.spec.ts
- backend/src/institution/services/primary.service.spec.ts
- backend/src/boarding/boarding.service.spec.ts
- backend/src/grades/grades-read.controller.spec.ts
- backend/src/academic/terms.service.spec.ts
- backend/src/classes/classes.service.spec.ts
- backend/src/search/indexers/student.indexer.spec.ts
- backend/src/auth/roles.controller.spec.ts
- backend/src/calendar/calendar.controller.spec.ts
- backend/src/feature-flags/feature-flag.guard.spec.ts
- backend/src/institution/institution.controller.spec.ts
- backend/src/onboarding/onboarding.service.spec.ts
- backend/src/search/search.controller.spec.ts
- backend/src/teacher/teacher.controller.spec.ts
- backend/src/tvet/tvet.controller.spec.ts

## Follow-ups / unrun

{
  "follow_ups": [],
  "unrun": []
}

## LESSONS

Terminal TMPDIR resolved to the macOS system temporary directory, unlike the runtime description. | Moved the two owned inventory artifacts into the Hermes scratch directory and removed the empty old directory. | Terminal initialization does not export the documented TMPDIR. | Explicit export TMPDIR=/Users/milton/.hermes/cache/scratch; use absolute scratch outputs. | G11_SCRATCH /Users/milton/.hermes/cache/scratch/g11-p3b.DnhCfg

File-tool pagination truncated long JSON source strings, causing JSONDecodeError. | Encode multiline source as arrays before reading the scratch inventory; reject truncated_lines and use next_offset. | read_file truncates long individual lines. | fullread refuses truncated_lines; JSON parse succeeds only for complete source arrays. | read inventory backend/src/finance/payments.service.spec.ts 16

