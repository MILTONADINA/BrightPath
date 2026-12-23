# Gate [11] deleted-test ledger — continuation p3b

Status: DONE. 20 of 20 supplied files reviewed in order. Audit base 6743a871c1499c1cf7385fac111bff9083cc9f2e; launch e0d561a051. No floor, gate-pass, canonical coverage or release claim.

Counts are AST declarations, including loop-generated declarations once, not expanded runtime cases. Retained matching uses full describe/test path plus occurrence, then unique same/extended title, following the earlier probe. Every unmatched declaration receives a manual disposition. Absence of a fictitious method at the audit base is not described as a product retirement. DTO/id differences in refusal rows are disclosed rather than presented as byte-identical calls.

Totals: FOLDED 23; RENAMED 14; DELETED WITH REASON 54; DELETED WITHOUT REASON 9; restored declarations 9. Detector after: 175.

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

## 3. backend/src/finance/invoices.service.spec.ts

Base → launch → after declarations: 72 → 63 → 66; retained unchanged/changed 61/1.

- Base :188 InvoicesService > should be defined (occurrence 0)
  DELETED WITH REASON. Construction-only presence is subsumed by actual invoice result and tenant/item write assertions.
  Current backend/src/finance/invoices.service.spec.ts:193: InvoicesService > create > should create an invoice with items scoped to tenant.
- Base :1407 InvoicesService > findOne > should return null when user has no tenant (occurrence 0)
  RENAMED. Same null-tenant detail call now asserts the opaque 404 Invoice not found contract introduced by 69eb014964.
  Current backend/src/finance/invoices.service.spec.ts:1403: InvoicesService > findOne > should refuse detail when user has no tenant.
- Base :1742 InvoicesService > getStats — branch edge cases (occurrence 0)
  DELETED WITHOUT REASON. RESTORED. No current test exercised the omitted-argument call. Assert the exact empty result, undefined-id lookup and no aggregate. Mock behavior is not Prisma runtime admission.
  Current backend/src/finance/invoices.service.spec.ts:1895: InvoicesService > restored omitted-argument and collection boundaries > getStats with no arguments returns empty stats after the undefined-id lookup.
- Base :1748 InvoicesService > getCollectionByGrade — branch edge cases (occurrence 0)
  DELETED WITHOUT REASON. RESTORED. No current test exercised this omitted-argument call. Assert [] plus the exact undefined-id lookup and no aggregate; not evidence Prisma accepts undefined.
  Current backend/src/finance/invoices.service.spec.ts:1916: InvoicesService > restored omitted-argument and collection boundaries > getCollectionByGrade with no arguments returns no collection after the undefined-id lookup.
- Base :1756 InvoicesService > branch coverage — fallback arms > getCollectionByGrade with missing gradeId (L285 || arm) (occurrence 0)
  DELETED WITH REASON. The optional call used no grade/money fixture and the claimed client-side gradeId/amount_paid arms do not exist in the SQL-backed implementation at the audit base. The named live test asserts grade/currency/money projection; the restored zero aggregate test additionally asserts zero money. No SQL-execution proof is claimed.
  Current backend/src/finance/invoices.service.spec.ts:1705: InvoicesService > getCollectionByGrade > should group collections by grade name.
- Base :1762 InvoicesService > branch coverage — fallback arms > getCollectionByGrade with amount_paid=0 (L289 || arm) (occurrence 0)
  DELETED WITH REASON. The optional call used no grade/money fixture and the claimed client-side gradeId/amount_paid arms do not exist in the SQL-backed implementation at the audit base. The named live test asserts grade/currency/money projection; the restored zero aggregate test additionally asserts zero money. No SQL-execution proof is claimed.
  Current backend/src/finance/invoices.service.spec.ts:1705: InvoicesService > getCollectionByGrade > should group collections by grade name.
- Base :1775 InvoicesService > getCollectionByGrade — missing grade and null amounts > should use Unknown when gradeId not in map, and 0 for null amount_paid (L285,L289) (occurrence 0)
  DELETED WITHOUT REASON. RESTORED intended null/zero collection projection with two SQL aggregate rows. The old findMany mocks no longer fed this SQL API. New rows assert Unknown/KES/0.00 for null and zero amounts and no bounded invoice scan; SQL evaluation itself is not claimed.
  Current backend/src/finance/invoices.service.spec.ts:1928: InvoicesService > restored omitted-argument and collection boundaries > projects an Unknown grade aggregate amount %s as exact zero money.
- Base :1803 InvoicesService > getCollectionSummary branch: unknown grade > should handle unknown grade_id in invoice collection (occurrence 0)
  DELETED WITH REASON. getCollectionSummary has no implementation in InvoicesService at audit base or launch; f22010800a removes the swallowed missing-method call. The intended Unknown-grade output is asserted by the named real getCollectionByGrade test. No product-method retirement is claimed.
  Current backend/src/finance/invoices.service.spec.ts:1705: InvoicesService > getCollectionByGrade > should group collections by grade name.
- Base :1829 InvoicesService > getCollectionByGrade — missing grade mapping > should use Unknown when gradeMap has no entry for gradeId (occurrence 0)
  DELETED WITH REASON. getCollectionSummary has no implementation in InvoicesService at audit base or launch; f22010800a removes the swallowed missing-method call. The intended Unknown-grade output is asserted by the named real getCollectionByGrade test. No product-method retirement is claimed.
  Current backend/src/finance/invoices.service.spec.ts:1705: InvoicesService > getCollectionByGrade > should group collections by grade name.
- Base :1859 InvoicesService > getCollectionByGrade — unknown grade and first accumulation > should use Unknown fallback when grade not in gradeMap (occurrence 0)
  DELETED WITH REASON. The old findMany/gradeMap fixture does not feed the SQL aggregate API at the audit base. The named test checks the intended Unknown grade with its currency and exact money projection, not obsolete client-side accumulation.
  Current backend/src/finance/invoices.service.spec.ts:1705: InvoicesService > getCollectionByGrade > should group collections by grade name.

## 4. backend/src/assessments/assessments.service.spec.ts

Base → launch → after declarations: 85 → 77 → 80; retained unchanged/changed 77/0.

- Base :209 AssessmentsService > should be defined (occurrence 0)
  DELETED WITH REASON. Construction-only presence is subsumed by an actual tenant-predicated assessment query.
  Current backend/src/assessments/assessments.service.spec.ts:210: AssessmentsService > findAll scopes to tenant.
- Base :1486 AssessmentsService > create — branch edge cases (occurrence 0)
  DELETED WITHOUT REASON. RESTORED the omitted-argument invocation with an observable typed rejection or exact aggregate projection and exact query/no-write assertions. The SQL mock result is not proof that PostgreSQL admits undefined UUID parameters.
  Current backend/src/assessments/assessments.service.spec.ts:1481: AssessmentsService > restored no-argument boundaries > create with no arguments rejects the missing DTO before any lookup or write.
- Base :1492 AssessmentsService > getStatistics — branch edge cases (occurrence 0)
  DELETED WITHOUT REASON. RESTORED the omitted-argument invocation with an observable typed rejection or exact aggregate projection and exact query/no-write assertions. The SQL mock result is not proof that PostgreSQL admits undefined UUID parameters.
  Current backend/src/assessments/assessments.service.spec.ts:1489: AssessmentsService > restored no-argument boundaries > getStatistics with no arguments projects an empty aggregate without inventing a pass threshold.
- Base :1498 AssessmentsService > updateStatus — branch edge cases (occurrence 0)
  DELETED WITHOUT REASON. RESTORED the omitted-argument invocation with an observable typed rejection or exact aggregate projection and exact query/no-write assertions. The SQL mock result is not proof that PostgreSQL admits undefined UUID parameters.
  Current backend/src/assessments/assessments.service.spec.ts:1516: AssessmentsService > restored no-argument boundaries > updateStatus with no arguments rejects a missing assessment without a write.
- Base :1506 AssessmentsService > branch coverage — fallback arms > create with due_date provided (L27 arm0) (occurrence 0)
  DELETED WITH REASON. The intended due_date behavior is asserted directly at the canonical write path by assessment-calendar-date-paths.spec.ts. The old create fixture omitted required fields and two update fixtures reversed the tenant/DTO parameters; the replacement asserts a concrete Nairobi calendar day in the write, not those malformed signatures.
  Current backend/src/assessments/assessment-calendar-date-paths.spec.ts:49: assessment calendar-date write paths > create stores the Nairobi due day, not the prior UTC day.
- Base :1541 AssessmentsService > branch coverage — fallback arms > update with due_date provided (L184 arm0) (occurrence 0)
  DELETED WITH REASON. The intended due_date behavior is asserted directly at the canonical write path by assessment-calendar-date-paths.spec.ts. The old create fixture omitted required fields and two update fixtures reversed the tenant/DTO parameters; the replacement asserts a concrete Nairobi calendar day in the write, not those malformed signatures.
  Current backend/src/assessments/assessment-calendar-date-paths.spec.ts:64: assessment calendar-date write paths > update carries the resolved Nairobi due day into the locked write.
- Base :1554 AssessmentsService > update — due_date truthy > should convert due_date to Date when provided (L184 arm=0) (occurrence 0)
  DELETED WITH REASON. The intended due_date behavior is asserted directly at the canonical write path by assessment-calendar-date-paths.spec.ts. The old create fixture omitted required fields and two update fixtures reversed the tenant/DTO parameters; the replacement asserts a concrete Nairobi calendar day in the write, not those malformed signatures.
  Current backend/src/assessments/assessment-calendar-date-paths.spec.ts:64: assessment calendar-date write paths > update carries the resolved Nairobi due day into the locked write.
- Base :1576 AssessmentsService > update: due_date provided (L184 arm=0) > should use provided due_date in update (occurrence 0)
  DELETED WITH REASON. The intended due_date behavior is asserted directly at the canonical write path by assessment-calendar-date-paths.spec.ts. The old create fixture omitted required fields and two update fixtures reversed the tenant/DTO parameters; the replacement asserts a concrete Nairobi calendar day in the write, not those malformed signatures.
  Current backend/src/assessments/assessment-calendar-date-paths.spec.ts:64: assessment calendar-date write paths > update carries the resolved Nairobi due day into the locked write.

## 5. backend/src/staff/staff.service.spec.ts

Base → launch → after declarations: 53 → 46 → 46; retained unchanged/changed 43/3.

- Base :218 StaffService > should be defined (occurrence 0)
  DELETED WITH REASON. Construction-only presence is subsumed by real returned staff data and persistence assertions.
  Current backend/src/staff/staff.service.spec.ts:220: StaffService > create > should create a staff member with auth user and profile.
- Base :1170 StaffService > findAll edge case > should throw for invalid user (occurrence 0)
  DELETED WITH REASON. Despite its invalid-user title, the old declaration only asserted that findAll existed. The live named test calls findAll and checks the paginated result.
  Current backend/src/staff/staff.service.spec.ts:506: StaffService > findAll > should return paginated staff list.
- Base :1177 StaffService > branch coverage — fallback arms > create with dateOfBirth (L97 arm0) (occurrence 0)
  FOLDED. The duplicate provided-birthday create scenario is consolidated into one valid hire fixture and an exact persisted Date/tenant/organization assertion. Literal dates and malformed firstName/first_name fixtures are not byte-identical; the shared behavior is conversion of the supplied birthday, not admission of malformed DTOs.
  Current backend/src/staff/staff.service.spec.ts:1204: StaffService > create — dateOfBirth and failure mapping > should convert dateOfBirth to Date when provided (L97 arm=0). Row {"method": "create", "input": "provided dateOfBirth", "callback_line": 1204}.
- Base :1266 StaffService > create — non-Error catch > should handle string error in catch (L123) (occurrence 0)
  FOLDED. Duplicate string transaction-rejection create scenario now asserts BackendProvisioningPending and reconciliation-required 202. The old expected Failed to create staff records message was stale under the provisioning saga.
  Current backend/src/staff/staff.service.spec.ts:1227: StaffService > create — dateOfBirth and failure mapping > create catches non-Error (L123 arm1). Row {"method": "create", "input": "transaction rejects string error", "callback_line": 1227}.
- Base :1301 StaffService > create: dateOfBirth provided (L97 arm=0) > should use provided dateOfBirth (occurrence 0)
  FOLDED. The duplicate provided-birthday create scenario is consolidated into one valid hire fixture and an exact persisted Date/tenant/organization assertion. Literal dates and malformed firstName/first_name fixtures are not byte-identical; the shared behavior is conversion of the supplied birthday, not admission of malformed DTOs.
  Current backend/src/staff/staff.service.spec.ts:1204: StaffService > create — dateOfBirth and failure mapping > should convert dateOfBirth to Date when provided (L97 arm=0). Row {"method": "create", "input": "provided dateOfBirth", "callback_line": 1204}.
- Base :1333 StaffService > create — with dateOfBirth > should use provided dateOfBirth when truthy (occurrence 0)
  FOLDED. The duplicate provided-birthday create scenario is consolidated into one valid hire fixture and an exact persisted Date/tenant/organization assertion. Literal dates and malformed firstName/first_name fixtures are not byte-identical; the shared behavior is conversion of the supplied birthday, not admission of malformed DTOs.
  Current backend/src/staff/staff.service.spec.ts:1204: StaffService > create — dateOfBirth and failure mapping > should convert dateOfBirth to Date when provided (L97 arm=0). Row {"method": "create", "input": "provided dateOfBirth", "callback_line": 1204}.
- Base :1392 StaffService > createStaff — with dateOfBirth provided > should use provided dateOfBirth (occurrence 0)
  DELETED WITH REASON. createStaff is not a StaffService method at audit base or launch. The named real create test proves the intended birthday write; no credit is claimed for a swallowed missing-method TypeError.
  Current backend/src/staff/staff.service.spec.ts:1204: StaffService > create — dateOfBirth and failure mapping > should convert dateOfBirth to Date when provided (L97 arm=0).

## 6. backend/src/timetable/timetable-entries.controller.spec.ts

Base → launch → after declarations: 22 → 17 → 17; retained unchanged/changed 15/0.

- Base :30 TimetableEntriesController > should be defined (occurrence 0)
  DELETED WITH REASON. Construction-only presence is subsumed by the exact returned schedule and delegated arguments.
  Current backend/src/timetable/timetable-entries.controller.spec.ts:45: TimetableEntriesController > getTeacherSchedule > should return teacher schedule.
- Base :281 TimetableEntriesController > checkSlotConflicts — hasConflict true branch (occurrence 0)
  DELETED WITH REASON. The old purported true-branch request lacked an actor and therefore could not reach conflict projection. The named valid-principal test asserts the true result exactly; the actor-missing matrix separately asserts 401 and no service.
  Current backend/src/timetable/timetable-entries.controller.spec.ts:114: TimetableEntriesController > checkSlotConflicts > should return conflict description when conflict exists.
- Base :294 TimetableEntriesController > getTeacherSchedule — falsy tenant/sub (occurrence 0)
  FOLDED. Same handler with empty-string tenant/sub is in the CLAIMLESS × identityRoutes matrix. It asserts ForbiddenException and no downstream call. UUIDs are retained; new DTO instances are equivalent empty inputs for this pre-service refusal.
  Current backend/src/timetable/timetable-entries.controller.spec.ts:350: TimetableEntriesController > request with %s > %s is refused and never reaches the service. Row {"method": "getTeacherSchedule", "shape": "falsy tenant/sub", "shape_line": 344, "table_line": 304, "callback_line": 350}.
- Base :304 TimetableEntriesController > getClassSchedule — falsy tenant/sub (occurrence 0)
  FOLDED. Same handler with empty-string tenant/sub is in the CLAIMLESS × identityRoutes matrix. It asserts ForbiddenException and no downstream call. UUIDs are retained; new DTO instances are equivalent empty inputs for this pre-service refusal.
  Current backend/src/timetable/timetable-entries.controller.spec.ts:350: TimetableEntriesController > request with %s > %s is refused and never reaches the service. Row {"method": "getClassSchedule", "shape": "falsy tenant/sub", "shape_line": 344, "table_line": 311, "callback_line": 350}.
- Base :314 TimetableEntriesController > checkConflict — falsy tenant/sub (occurrence 0)
  FOLDED. Same handler with empty-string tenant/sub is in the CLAIMLESS × identityRoutes matrix. It asserts ForbiddenException and no downstream call. UUIDs are retained; new DTO instances are equivalent empty inputs for this pre-service refusal.
  Current backend/src/timetable/timetable-entries.controller.spec.ts:350: TimetableEntriesController > request with %s > %s is refused and never reaches the service. Row {"method": "checkConflict", "shape": "falsy tenant/sub", "shape_line": 344, "table_line": 318, "callback_line": 350}.
- Base :325 TimetableEntriesController > checkSlotConflicts — falsy tenant/sub (occurrence 0)
  FOLDED. Same handler with empty-string tenant/sub is in the CLAIMLESS × identityRoutes matrix. It asserts ForbiddenException and no downstream call. UUIDs are retained; new DTO instances are equivalent empty inputs for this pre-service refusal.
  Current backend/src/timetable/timetable-entries.controller.spec.ts:350: TimetableEntriesController > request with %s > %s is refused and never reaches the service. Row {"method": "checkSlotConflicts", "shape": "falsy tenant/sub", "shape_line": 344, "table_line": 325, "callback_line": 350}.
- Base :336 TimetableEntriesController > getAvailableSlots — falsy tenant/sub (occurrence 0)
  FOLDED. Same handler with empty-string tenant/sub is in the CLAIMLESS × identityRoutes matrix. It asserts ForbiddenException and no downstream call. UUIDs are retained; new DTO instances are equivalent empty inputs for this pre-service refusal.
  Current backend/src/timetable/timetable-entries.controller.spec.ts:350: TimetableEntriesController > request with %s > %s is refused and never reaches the service. Row {"method": "getAvailableSlots", "shape": "falsy tenant/sub", "shape_line": 344, "table_line": 332, "callback_line": 350}.

## 7. backend/src/institution/services/primary.service.spec.ts

Base → launch → after declarations: 45 → 40 → 40; retained unchanged/changed 37/0.

- Base :62 PrimaryService > should be defined (occurrence 0)
  DELETED WITH REASON. Duplicate construction-only presence is subsumed by a real tenant-predicated module query.
  Current backend/src/institution/services/primary.service.spec.ts:62: PrimaryService > findAllModules scopes to tenant.
- Base :724 PrimaryService > instance > should be defined (occurrence 0)
  DELETED WITH REASON. Duplicate construction-only presence is subsumed by a real tenant-predicated module query.
  Current backend/src/institution/services/primary.service.spec.ts:62: PrimaryService > findAllModules scopes to tenant.
- Base :738 PrimaryService > updateProgress — branch edge cases (occurrence 0)
  RENAMED. Same omitted-argument call now asserts ForbiddenException, Tenant not found and exact undefined-id profile lookup.
  Current backend/src/institution/services/primary.service.spec.ts:728: PrimaryService > updateProgress without a caller tenant is refused (Tenant not found).
- Base :746 PrimaryService > branch coverage — fallback arms > getDashboard with studentId provided (L39 arm0) (occurrence 0)
  DELETED WITH REASON. getDashboard has no method implementation in PrimaryService at audit base or launch. Optional call therefore did nothing; the real getProgress test asserts the intended student predicate.
  Current backend/src/institution/services/primary.service.spec.ts:746: PrimaryService > getProgress — studentId provided > getProgress with a studentId reads that student progress inside the caller tenant.
- Base :761 PrimaryService > getProgress — studentId provided > should use studentId when provided (L39 arm=0) (occurrence 0)
  RENAMED. Same supplied-student call now asserts [] and exact tenant/student query plus actor role lookup.
  Current backend/src/institution/services/primary.service.spec.ts:746: PrimaryService > getProgress — studentId provided > getProgress with a studentId reads that student progress inside the caller tenant.
- Base :779 PrimaryService > getStudentProfile branch: studentId provided > should use provided studentId instead of userId (occurrence 0)
  DELETED WITH REASON. getStudentProfile has no method implementation in PrimaryService at audit base or launch. The real supplied-student progress test proves the intended tenant/student predicates, not the old swallowed TypeError.
  Current backend/src/institution/services/primary.service.spec.ts:746: PrimaryService > getProgress — studentId provided > getProgress with a studentId reads that student progress inside the caller tenant.
- Base :791 PrimaryService > getProgress — studentId provided > should use studentId in where clause when provided (occurrence 0)
  FOLDED. Duplicate supplied-student getProgress scenario is consolidated into the exact returned [] and complete tenant/student/include/take query assertion. Literal tenant/student ids differ; the scoped provided-student branch is preserved.
  Current backend/src/institution/services/primary.service.spec.ts:746: PrimaryService > getProgress — studentId provided > getProgress with a studentId reads that student progress inside the caller tenant. Row {"method": "getProgress", "input": "explicit student id", "callback_line": 746}.
- Base :803 PrimaryService > getProgress — studentId provided > should compute _targetStudentId from profile when studentId absent (occurrence 0)
  RENAMED. Same omitted-student call now asserts [] and tenant-only where/take:100; the old title incorrectly claimed an own-student filter.
  Current backend/src/institution/services/primary.service.spec.ts:795: PrimaryService > getProgress — studentId provided > getProgress without a studentId reads the tenant progress rows (no student filter), capped at 100.

## 8. backend/src/boarding/boarding.service.spec.ts

Base → launch → after declarations: 82 → 78 → 78; retained unchanged/changed 72/4.

- Base :160 BoardingService > should be defined (occurrence 0)
  DELETED WITH REASON. Construction-only presence is subsumed by real tenant-scoped dormitory results and query assertions.
  Current backend/src/boarding/boarding.service.spec.ts:167: BoardingService > findAllDormitories > should return all dormitories for a tenant.
- Base :1575 BoardingService > branch coverage — fallback arms > allocateBed with room.capacity=null (L169 ?? arm) (occurrence 0)
  FOLDED. Duplicate null-capacity allocation scenario now uses a complete active-room/placement world and asserts BadRequestException at zero occupancy. Literal ids and dates differ; the preserved behavior is null capacity refusal, not acceptance of incomplete room doubles. Isolated proof exposed missing student/year fixtures hidden by clearAllMocks retaining earlier implementations. Those fixtures are now explicit. The typed error is also matched to the bed-boundary message, with no allocation write. This is not evidence that null capacity reaches the later occupancy-count branch.
  Current backend/src/boarding/boarding.service.spec.ts:1624: BoardingService > allocateBed — room at full capacity > should throw when room is at capacity with null capacity (L169). Row {"method": "allocateBed", "input": "null room capacity, zero occupancy", "callback_line": 1624}.
- Base :1588 BoardingService > branch coverage — fallback arms > getLeaveRequests without date filters (L263,L264 if arm1) (occurrence 0)
  FOLDED. Duplicate unfiltered exeat listing is consolidated into the exact tenant/live-student where assertion. Empty filters and omitted filters select the same no-date predicate; the exact old tenant literals are not preserved.
  Current backend/src/boarding/boarding.service.spec.ts:632: BoardingService > findExeatRequests > should return all exeat requests for a tenant. Row {"method": "findExeatRequests", "input": "no date filters", "callback_line": 632}.
- Base :1600 BoardingService > no date filter branches > getExeatRequests without dates (L263,L264) (occurrence 0)
  FOLDED. Duplicate unfiltered exeat listing is consolidated into the exact tenant/live-student where assertion. Empty filters and omitted filters select the same no-date predicate; the exact old tenant literals are not preserved.
  Current backend/src/boarding/boarding.service.spec.ts:632: BoardingService > findExeatRequests > should return all exeat requests for a tenant. Row {"method": "findExeatRequests", "input": "no date filters", "callback_line": 632}.
- Base :1643 BoardingService > getExeatRequests — with date filters > should apply fromDate and toDate (L263, L264) (occurrence 0)
  FOLDED. Duplicate two-sided exeat date range now asserts exact gte/lte dates in leave_start. Dates differ, but both-boundary filtering is directly asserted.
  Current backend/src/boarding/boarding.service.spec.ts:665: BoardingService > findExeatRequests > should filter by date range. Row {"method": "findExeatRequests", "input": "fromDate and toDate", "callback_line": 665}.
- Base :1658 BoardingService > allocateBed branch: null capacity > should treat null capacity as 0 via ?? fallback (occurrence 0)
  FOLDED. Duplicate null-capacity allocation scenario now uses a complete active-room/placement world and asserts BadRequestException at zero occupancy. Literal ids and dates differ; the preserved behavior is null capacity refusal, not acceptance of incomplete room doubles. Isolated proof exposed missing student/year fixtures hidden by clearAllMocks retaining earlier implementations. Those fixtures are now explicit. The typed error is also matched to the bed-boundary message, with no allocation write. This is not evidence that null capacity reaches the later occupancy-count branch.
  Current backend/src/boarding/boarding.service.spec.ts:1624: BoardingService > allocateBed — room at full capacity > should throw when room is at capacity with null capacity (L169). Row {"method": "allocateBed", "input": "null room capacity, zero occupancy", "callback_line": 1624}.

## 9. backend/src/grades/grades-read.controller.spec.ts

Base → launch → after declarations: 14 → 11 → 11; retained unchanged/changed 10/0.

- Base :58 GradesReadController > should be defined (occurrence 0)
  DELETED WITH REASON. Construction-only presence is subsumed by the exact grade-list delegation assertion.
  Current backend/src/grades/grades-read.controller.spec.ts:70: GradesReadController > findAll > should list grades with filters and pagination from a single query DTO.
- Base :224 GradesReadController > findAll — empty user object (occurrence 0)
  FOLDED. Same handler, ids, empty query and empty user claims now execute in it.each, asserting the exact ForbiddenException message and no service call. The added authorizedRoles does not bypass the tenant-first refusal.
  Current backend/src/grades/grades-read.controller.spec.ts:225: GradesReadController > %s — empty user object is 403 Tenant context required. Row {"method": "findAll", "shape": "empty user object", "table_line": 226, "callback_line": 225}.
- Base :230 GradesReadController > findByStudent — empty user object (occurrence 0)
  FOLDED. Same handler, ids, empty query and empty user claims now execute in it.each, asserting the exact ForbiddenException message and no service call. The added authorizedRoles does not bypass the tenant-first refusal.
  Current backend/src/grades/grades-read.controller.spec.ts:225: GradesReadController > %s — empty user object is 403 Tenant context required. Row {"method": "findByStudent", "shape": "empty user object", "table_line": 227, "callback_line": 225}.
- Base :238 GradesReadController > calculateAverage — empty user object (occurrence 0)
  FOLDED. Same handler, ids, empty query and empty user claims now execute in it.each, asserting the exact ForbiddenException message and no service call. The added authorizedRoles does not bypass the tenant-first refusal.
  Current backend/src/grades/grades-read.controller.spec.ts:225: GradesReadController > %s — empty user object is 403 Tenant context required. Row {"method": "calculateAverage", "shape": "empty user object", "table_line": 228, "callback_line": 225}.

## 10. backend/src/academic/terms.service.spec.ts

Base → launch → after declarations: 30 → 28 → 29; retained unchanged/changed 28/0.

- Base :49 TermsService > should be defined (occurrence 0)
  DELETED WITH REASON. Construction-only presence is subsumed by actual successful term creation and the tenant/date write assertions.
  Current backend/src/academic/terms.service.spec.ts:159: TermsService > create > should create term successfully when no overlap.
- Base :594 TermsService > update — branch edge cases (occurrence 0)
  DELETED WITHOUT REASON. RESTORED the omitted-argument call, asserting TypeError and no term lookup, write or transaction.
  Current backend/src/academic/terms.service.spec.ts:588: TermsService > update with no arguments rejects the missing patch before any lookup or write.

## 11. backend/src/classes/classes.service.spec.ts

Base → launch → after declarations: 52 → 50 → 51; retained unchanged/changed 50/0.

- Base :126 ClassesService > should be defined (occurrence 0)
  DELETED WITH REASON. Construction-only presence is subsumed by exact subject query and returned rows.
  Current backend/src/classes/classes.service.spec.ts:130: ClassesService > getSubjects > queries class_subjects scoped by class section and tenant.
- Base :1239 ClassesService > getStudentCount — branch edge cases (occurrence 0)
  DELETED WITHOUT REASON. RESTORED the omitted-argument call in the existing tenant-wide scope fixture. A missing-section double yields NotFoundException, exact undefined id/tenant lookup and no enrollment count. This does not establish Prisma runtime acceptance of undefined ids.
  Current backend/src/classes/classes.service.spec.ts:1235: ClassesService > branch coverage — fallback arms > getStudentCount with no arguments rejects a missing section before counting.

## 12. backend/src/search/indexers/student.indexer.spec.ts

Base → launch → after declarations: 11 → 9 → 9; retained unchanged/changed 9/0.

- Base :42 StudentIndexer > should be defined (occurrence 0)
  DELETED WITH REASON. Construction-only presence is subsumed by actual transformed document/index delegation.
  Current backend/src/search/indexers/student.indexer.spec.ts:43: StudentIndexer > indexStudent > should call searchService.indexDocuments with transformed student data.
- Base :138 StudentIndexer > indexStudents — branch edge cases (occurrence 0)
  DELETED WITH REASON. Omitting the only argument supplies undefined, exactly the value in the named existing test. StudentIndexer checks the value and not arguments.length; the assertion proves no indexDocuments call.
  Current backend/src/search/indexers/student.indexer.spec.ts:103: StudentIndexer > indexStudents > should return early for undefined input.

## 13. backend/src/auth/roles.controller.spec.ts

Base → launch → after declarations: 55 → 54 → 54; retained unchanged/changed 51/3.

- Base :98 RolesController > should be defined (occurrence 0)
  DELETED WITH REASON. Construction-only presence is subsumed by exact returned effective-role rows and actor/tenant/school-scoped database arguments.
  Current backend/src/auth/roles.controller.spec.ts:108: RolesController > getEffectiveRoles > returns effective roles scoped to the caller tenant.

## 14. backend/src/calendar/calendar.controller.spec.ts

Base → launch → after declarations: 22 → 21 → 21; retained unchanged/changed 20/0.

- Base :98 CalendarController > should be defined (occurrence 0)
  DELETED WITH REASON. Construction-only presence is subsumed by the real event result and tenant/actor-stamped delegated write.
  Current backend/src/calendar/calendar.controller.spec.ts:124: CalendarController > createEvent > should create a calendar event.
- Base :488 CalendarController > createEvent branch: no sub, uses id > should use user.id when user.sub is undefined (occurrence 0)
  DELETED WITH REASON. The old block reversed DTO/user arguments and claimed a nested user.id fallback absent from the implementation already at the audit base. The named valid-signature test asserts UnauthorizedException, exact subject-profile lookup and no event write. It does not claim user.id is accepted.
  Current backend/src/calendar/calendar.controller.spec.ts:489: CalendarController > createEvent tenant resolution > refuses a subject with no tenant profile with 401 and writes nothing.

## 15. backend/src/feature-flags/feature-flag.guard.spec.ts

Base → launch → after declarations: 9 → 8 → 9; retained unchanged/changed 6/1.

- Base :41 FeatureFlagGuard > should be defined (occurrence 0)
  DELETED WITH REASON. Construction-only presence is subsumed by the actual undecorated-context allow result.
  Current backend/src/feature-flags/feature-flag.guard.spec.ts:43: FeatureFlagGuard > when no @FeatureFlag decorator is present > should allow request through (default open).
- Base :136 FeatureFlagGuard > canActivate — branch edge cases (occurrence 0)
  DELETED WITHOUT REASON. RESTORED the genuinely omitted execution context, distinct from the existing empty-object context. Assert TypeError before reflector metadata or feature lookup.
  Current backend/src/feature-flags/feature-flag.guard.spec.ts:133: FeatureFlagGuard > canActivate with no arguments rejects before metadata or flag lookup.

## 16. backend/src/institution/institution.controller.spec.ts

Base → launch → after declarations: 312 → 311 → 311; retained unchanged/changed 152/159.

- Base :181 InstitutionController > should be defined (occurrence 0)
  DELETED WITH REASON. Construction-only presence is subsumed by an actual pre-primary read with exact actor/student delegation.
  Current backend/src/institution/institution.controller.spec.ts:183: InstitutionController > getPrePrimaryAssessments > should call service with user sub and optional studentId.

## 17. backend/src/onboarding/onboarding.service.spec.ts

Base → launch → after declarations: 39 → 38 → 38; retained unchanged/changed 34/3.

- Base :123 OnboardingService > should be defined (occurrence 0)
  DELETED WITH REASON. Construction-only presence is subsumed by the actual invitation creation result, persisted data and email delegation.
  Current backend/src/onboarding/onboarding.service.spec.ts:162: OnboardingService > createInvitation > should create an invitation and send email.
- Base :568 OnboardingService > getOnboardingStatus edge case > should return null for nonexistent user (occurrence 0)
  RENAMED. Retitled the same edge-case block and replaced its presence-only assertion with a real ghost-user status read. It asserts empty data, total/hasMore and exact user_id scope; the old block never exercised nonexistent-user behavior.
  Current backend/src/onboarding/onboarding.service.spec.ts:564: OnboardingService > getOnboardingStatus edge case > returns an empty page, read only for that user, when the user has no onboarding state (formerly: should return null for nonexistent user).

## 18. backend/src/search/search.controller.spec.ts

Base → launch → after declarations: 13 → 12 → 12; retained unchanged/changed 7/0.

- Base :28 SearchController > should be defined (occurrence 0)
  DELETED WITH REASON. Construction-only presence is subsumed by the actual structured global-search result.
  Current backend/src/search/search.controller.spec.ts:66: SearchController > endpoint methods > globalSearch returns structured results.
- Base :147 SearchController > branch coverage with working mocks > globalSearch with limit=0 (L43/49/55 arm=1) (occurrence 0)
  RENAMED. Same query/request values and real handler remain under a descriptive title. The replacement asserts exact tenant/school-scope/query/paging delegation, or the explicit 400 Invalid tenant context refusal and no search, instead of swallowing the outcome.
  Current backend/src/search/search.controller.spec.ts:153: SearchController > branch coverage with working mocks > globalSearch keeps an explicit limit=0 and binds the JWT tenant and a closed scope.
- Base :159 SearchController > branch coverage with working mocks > globalSearch with limit=undefined (L43/49/55 arm=1) (occurrence 0)
  RENAMED. Same query/request values and real handler remain under a descriptive title. The replacement asserts exact tenant/school-scope/query/paging delegation, or the explicit 400 Invalid tenant context refusal and no search, instead of swallowing the outcome.
  Current backend/src/search/search.controller.spec.ts:166: SearchController > branch coverage with working mocks > globalSearch defaults an absent limit to 10.
- Base :171 SearchController > branch coverage with working mocks > searchStudents with offset provided (L87 arm=0) (occurrence 0)
  RENAMED. Same query/request values and real handler remain under a descriptive title. The replacement asserts exact tenant/school-scope/query/paging delegation, or the explicit 400 Invalid tenant context refusal and no search, instead of swallowing the outcome.
  Current backend/src/search/search.controller.spec.ts:178: SearchController > branch coverage with working mocks > searchStudents forwards status, limit and offset under the JWT tenant.
- Base :183 SearchController > branch coverage with working mocks > searchStudents with offset=undefined (L87 arm=0 else) (occurrence 0)
  RENAMED. Same query/request values and real handler remain under a descriptive title. The replacement asserts exact tenant/school-scope/query/paging delegation, or the explicit 400 Invalid tenant context refusal and no search, instead of swallowing the outcome.
  Current backend/src/search/search.controller.spec.ts:193: SearchController > branch coverage with working mocks > searchStudents leaves absent paging to the service.
- Base :195 SearchController > branch coverage with working mocks > searchStudents with null tenant_id (L84 arm=1) (occurrence 0)
  RENAMED. Same query/request values and real handler remain under a descriptive title. The replacement asserts exact tenant/school-scope/query/paging delegation, or the explicit 400 Invalid tenant context refusal and no search, instead of swallowing the outcome.
  Current backend/src/search/search.controller.spec.ts:205: SearchController > branch coverage with working mocks > searchStudents with no tenant claim is 400 Invalid tenant context and never searches.

## 19. backend/src/teacher/teacher.controller.spec.ts

Base → launch → after declarations: 235 → 234 → 234; retained unchanged/changed 126/108.

- Base :125 TeacherController > should be defined (occurrence 0)
  DELETED WITH REASON. Construction-only presence is subsumed by the exact staff-record result and actor/tenant service arguments.
  Current backend/src/teacher/teacher.controller.spec.ts:130: TeacherController > getStaffRecord > should call teacherService.getStaffRecord with user sub and tenant.

## 20. backend/src/tvet/tvet.controller.spec.ts

Base → launch → after declarations: 318 → 317 → 317; retained unchanged/changed 152/165.

- Base :208 TvetController > should be defined (occurrence 0)
  DELETED WITH REASON. Construction-only presence is subsumed by exact DTO fields, server-stamped tenant and actor inputs delegated to the real competency-unit handler.
  Current backend/src/tvet/tvet.controller.spec.ts:212: TvetController > createCompetencyUnit > should call service with tenant_id merged.

## Verification

Command: cd "/Users/milton/Projects/BrightPath-runtime/work/w-g11-p3b-1222/backend" && nice -n 10 "/opt/homebrew/Cellar/node/26.14.0_2/bin/node" "/Users/milton/Projects/BrightPath-runtime/work/w-g11-p3b-1222/node_modules/.pnpm/jest@30.5.2_@types+node@25.9.9_babel-plugin-macros@3.1.0_ts-node@10.9.2_@swc+core@1.16.18_@sw_z2jyg7gvmvdued7gk2bj53juza/node_modules/jest/bin/jest.js" "--runTestsByPath" "src/finance/payments.service.spec.ts" "--maxWorkers=2" "--colors=false"
Exit 0; Ran all test suites within paths "src/finance/payments.service.spec.ts".
Tests:       77 passed, 77 total

Command: cd "/Users/milton/Projects/BrightPath-runtime/work/w-g11-p3b-1222/backend" && nice -n 10 "/opt/homebrew/Cellar/node/26.14.0_2/bin/node" "/Users/milton/Projects/BrightPath-runtime/work/w-g11-p3b-1222/node_modules/.pnpm/jest@30.5.2_@types+node@25.9.9_babel-plugin-macros@3.1.0_ts-node@10.9.2_@swc+core@1.16.18_@sw_z2jyg7gvmvdued7gk2bj53juza/node_modules/jest/bin/jest.js" "--runTestsByPath" "src/medical-records/medical-records.controller.spec.ts" "--maxWorkers=2" "--colors=false"
Exit 0; Ran all test suites within paths "src/medical-records/medical-records.controller.spec.ts".
Tests:       31 passed, 31 total

Command: cd "/Users/milton/Projects/BrightPath-runtime/work/w-g11-p3b-1222/backend" && nice -n 10 "/opt/homebrew/Cellar/node/26.14.0_2/bin/node" "/Users/milton/Projects/BrightPath-runtime/work/w-g11-p3b-1222/node_modules/.pnpm/jest@30.5.2_@types+node@25.9.9_babel-plugin-macros@3.1.0_ts-node@10.9.2_@swc+core@1.16.18_@sw_z2jyg7gvmvdued7gk2bj53juza/node_modules/jest/bin/jest.js" "--runTestsByPath" "src/finance/invoices.service.spec.ts" "--maxWorkers=2" "--colors=false" "--coverage" "--coverageDirectory=/Users/milton/.hermes/cache/scratch/g11-p3b.DnhCfg/coverage-current-2" "--coverageReporters=json" "--coverageReporters=json-summary" "--coverageReporters=text-summary" "--collectCoverageFrom=finance/**/*.ts" "--collectCoverageFrom=!**/*.spec.ts" "--collectCoverageFrom=!**/*.test.ts" "--collectCoverageFrom=!**/*.spec-helper.ts" "--collectCoverageFrom=!**/*.d.ts" "--coverageThreshold={}"
Exit 0; Ran all test suites within paths "src/finance/invoices.service.spec.ts".
Statements   : 5.63% ( 843/14969 )
Branches     : 4.31% ( 428/9928 )
Functions    : 6.53% ( 146/2233 )
Lines        : 5.75% ( 794/13789 )
Tests:       68 passed, 68 total

Command: cd "/Users/milton/Projects/BrightPath-runtime/work/w-g11-p3b-1222/backend" && nice -n 10 "/opt/homebrew/Cellar/node/26.14.0_2/bin/node" "/Users/milton/Projects/BrightPath-runtime/work/w-g11-p3b-1222/node_modules/.pnpm/jest@30.5.2_@types+node@25.9.9_babel-plugin-macros@3.1.0_ts-node@10.9.2_@swc+core@1.16.18_@sw_z2jyg7gvmvdued7gk2bj53juza/node_modules/jest/bin/jest.js" "--runTestsByPath" "src/assessments/assessments.service.spec.ts" "--maxWorkers=2" "--colors=false" "--coverage" "--coverageDirectory=/Users/milton/.hermes/cache/scratch/g11-p3b.DnhCfg/coverage-current-3" "--coverageReporters=json" "--coverageReporters=json-summary" "--coverageReporters=text-summary" "--collectCoverageFrom=assessments/**/*.ts" "--collectCoverageFrom=!**/*.spec.ts" "--collectCoverageFrom=!**/*.test.ts" "--collectCoverageFrom=!**/*.spec-helper.ts" "--collectCoverageFrom=!**/*.d.ts" "--coverageThreshold={}"
Exit 0; Ran all test suites within paths "src/assessments/assessments.service.spec.ts".
Statements   : 53.86% ( 1442/2677 )
Branches     : 40.17% ( 605/1506 )
Functions    : 50.74% ( 205/404 )
Lines        : 56.07% ( 1375/2452 )
Tests:       80 passed, 80 total

Command: cd "/Users/milton/Projects/BrightPath-runtime/work/w-g11-p3b-1222/backend" && nice -n 10 "/opt/homebrew/Cellar/node/26.14.0_2/bin/node" "/Users/milton/Projects/BrightPath-runtime/work/w-g11-p3b-1222/node_modules/.pnpm/jest@30.5.2_@types+node@25.9.9_babel-plugin-macros@3.1.0_ts-node@10.9.2_@swc+core@1.16.18_@sw_z2jyg7gvmvdued7gk2bj53juza/node_modules/jest/bin/jest.js" "--runTestsByPath" "src/staff/staff.service.spec.ts" "--maxWorkers=2" "--colors=false"
Exit 0; Ran all test suites within paths "src/staff/staff.service.spec.ts".
Tests:       46 passed, 46 total

Command: cd "/Users/milton/Projects/BrightPath-runtime/work/w-g11-p3b-1222/backend" && nice -n 10 "/opt/homebrew/Cellar/node/26.14.0_2/bin/node" "/Users/milton/Projects/BrightPath-runtime/work/w-g11-p3b-1222/node_modules/.pnpm/jest@30.5.2_@types+node@25.9.9_babel-plugin-macros@3.1.0_ts-node@10.9.2_@swc+core@1.16.18_@sw_z2jyg7gvmvdued7gk2bj53juza/node_modules/jest/bin/jest.js" "--runTestsByPath" "src/timetable/timetable-entries.controller.spec.ts" "--maxWorkers=2" "--colors=false"
Exit 0; Ran all test suites within paths "src/timetable/timetable-entries.controller.spec.ts".
Tests:       35 passed, 35 total

Command: cd "/Users/milton/Projects/BrightPath-runtime/work/w-g11-p3b-1222/backend" && nice -n 10 "/opt/homebrew/Cellar/node/26.14.0_2/bin/node" "/Users/milton/Projects/BrightPath-runtime/work/w-g11-p3b-1222/node_modules/.pnpm/jest@30.5.2_@types+node@25.9.9_babel-plugin-macros@3.1.0_ts-node@10.9.2_@swc+core@1.16.18_@sw_z2jyg7gvmvdued7gk2bj53juza/node_modules/jest/bin/jest.js" "--runTestsByPath" "src/institution/services/primary.service.spec.ts" "--maxWorkers=2" "--colors=false"
Exit 0; Ran all test suites within paths "src/institution/services/primary.service.spec.ts".
Tests:       40 passed, 40 total

Command: cd "/Users/milton/Projects/BrightPath-runtime/work/w-g11-p3b-1222/backend" && nice -n 10 "/opt/homebrew/Cellar/node/26.14.0_2/bin/node" "/Users/milton/Projects/BrightPath-runtime/work/w-g11-p3b-1222/node_modules/.pnpm/jest@30.5.2_@types+node@25.9.9_babel-plugin-macros@3.1.0_ts-node@10.9.2_@swc+core@1.16.18_@sw_z2jyg7gvmvdued7gk2bj53juza/node_modules/jest/bin/jest.js" "--runTestsByPath" "src/boarding/boarding.service.spec.ts" "--maxWorkers=2" "--colors=false" "--coverage" "--coverageDirectory=/Users/milton/.hermes/cache/scratch/g11-p3b.DnhCfg/coverage-current-7-repair" "--coverageReporters=json" "--coverageReporters=json-summary" "--coverageReporters=text-summary" "--collectCoverageFrom=boarding/**/*.ts" "--collectCoverageFrom=!**/*.spec.ts" "--collectCoverageFrom=!**/*.test.ts" "--collectCoverageFrom=!**/*.spec-helper.ts" "--collectCoverageFrom=!**/*.d.ts" "--coverageThreshold={}"
Exit 0; Ran all test suites within paths "src/boarding/boarding.service.spec.ts".
Statements   : 24.06% ( 720/2992 )
Branches     : 21.58% ( 314/1455 )
Functions    : 30.84% ( 124/402 )
Lines        : 24.2% ( 669/2764 )
Tests:       78 passed, 78 total

Command: cd "/Users/milton/Projects/BrightPath-runtime/work/w-g11-p3b-1222/backend" && nice -n 10 "/opt/homebrew/Cellar/node/26.14.0_2/bin/node" "/Users/milton/Projects/BrightPath-runtime/work/w-g11-p3b-1222/node_modules/.pnpm/jest@30.5.2_@types+node@25.9.9_babel-plugin-macros@3.1.0_ts-node@10.9.2_@swc+core@1.16.18_@sw_z2jyg7gvmvdued7gk2bj53juza/node_modules/jest/bin/jest.js" "--runTestsByPath" "src/grades/grades-read.controller.spec.ts" "--maxWorkers=2" "--colors=false"
Exit 0; Ran all test suites within paths "src/grades/grades-read.controller.spec.ts".
Tests:       13 passed, 13 total

Command: cd "/Users/milton/Projects/BrightPath-runtime/work/w-g11-p3b-1222/backend" && nice -n 10 "/opt/homebrew/Cellar/node/26.14.0_2/bin/node" "/Users/milton/Projects/BrightPath-runtime/work/w-g11-p3b-1222/node_modules/.pnpm/jest@30.5.2_@types+node@25.9.9_babel-plugin-macros@3.1.0_ts-node@10.9.2_@swc+core@1.16.18_@sw_z2jyg7gvmvdued7gk2bj53juza/node_modules/jest/bin/jest.js" "--runTestsByPath" "src/academic/terms.service.spec.ts" "--maxWorkers=2" "--colors=false" "--coverage" "--coverageDirectory=/Users/milton/.hermes/cache/scratch/g11-p3b.DnhCfg/coverage-current-9" "--coverageReporters=json" "--coverageReporters=json-summary" "--coverageReporters=text-summary" "--collectCoverageFrom=academic/**/*.ts" "--collectCoverageFrom=!**/*.spec.ts" "--collectCoverageFrom=!**/*.test.ts" "--collectCoverageFrom=!**/*.spec-helper.ts" "--collectCoverageFrom=!**/*.d.ts" "--coverageThreshold={}"
Exit 0; Ran all test suites within paths "src/academic/terms.service.spec.ts".
Statements   : 4.96% ( 171/3446 )
Branches     : 4.08% ( 74/1813 )
Functions    : 5.81% ( 32/550 )
Lines        : 5.2% ( 165/3169 )
Tests:       29 passed, 29 total

Command: cd "/Users/milton/Projects/BrightPath-runtime/work/w-g11-p3b-1222/backend" && nice -n 10 "/opt/homebrew/Cellar/node/26.14.0_2/bin/node" "/Users/milton/Projects/BrightPath-runtime/work/w-g11-p3b-1222/node_modules/.pnpm/jest@30.5.2_@types+node@25.9.9_babel-plugin-macros@3.1.0_ts-node@10.9.2_@swc+core@1.16.18_@sw_z2jyg7gvmvdued7gk2bj53juza/node_modules/jest/bin/jest.js" "--runTestsByPath" "src/classes/classes.service.spec.ts" "--maxWorkers=2" "--colors=false" "--coverage" "--coverageDirectory=/Users/milton/.hermes/cache/scratch/g11-p3b.DnhCfg/coverage-current-10" "--coverageReporters=json" "--coverageReporters=json-summary" "--coverageReporters=text-summary" "--collectCoverageFrom=classes/**/*.ts" "--collectCoverageFrom=!**/*.spec.ts" "--collectCoverageFrom=!**/*.test.ts" "--collectCoverageFrom=!**/*.spec-helper.ts" "--collectCoverageFrom=!**/*.d.ts" "--coverageThreshold={}"
Exit 0; Ran all test suites within paths "src/classes/classes.service.spec.ts".
Statements   : 59.59% ( 205/344 )
Branches     : 46.25% ( 68/147 )
Functions    : 70.49% ( 43/61 )
Lines        : 59.3% ( 188/317 )
Tests:       51 passed, 51 total

Command: cd "/Users/milton/Projects/BrightPath-runtime/work/w-g11-p3b-1222/backend" && nice -n 10 "/opt/homebrew/Cellar/node/26.14.0_2/bin/node" "/Users/milton/Projects/BrightPath-runtime/work/w-g11-p3b-1222/node_modules/.pnpm/jest@30.5.2_@types+node@25.9.9_babel-plugin-macros@3.1.0_ts-node@10.9.2_@swc+core@1.16.18_@sw_z2jyg7gvmvdued7gk2bj53juza/node_modules/jest/bin/jest.js" "--runTestsByPath" "src/search/indexers/student.indexer.spec.ts" "--maxWorkers=2" "--colors=false"
Exit 0; Ran all test suites within paths "src/search/indexers/student.indexer.spec.ts".
Tests:       9 passed, 9 total

Command: cd "/Users/milton/Projects/BrightPath-runtime/work/w-g11-p3b-1222/backend" && nice -n 10 "/opt/homebrew/Cellar/node/26.14.0_2/bin/node" "/Users/milton/Projects/BrightPath-runtime/work/w-g11-p3b-1222/node_modules/.pnpm/jest@30.5.2_@types+node@25.9.9_babel-plugin-macros@3.1.0_ts-node@10.9.2_@swc+core@1.16.18_@sw_z2jyg7gvmvdued7gk2bj53juza/node_modules/jest/bin/jest.js" "--runTestsByPath" "src/auth/roles.controller.spec.ts" "--maxWorkers=2" "--colors=false"
Exit 0; Ran all test suites within paths "src/auth/roles.controller.spec.ts".
Tests:       55 passed, 55 total

Command: cd "/Users/milton/Projects/BrightPath-runtime/work/w-g11-p3b-1222/backend" && nice -n 10 "/opt/homebrew/Cellar/node/26.14.0_2/bin/node" "/Users/milton/Projects/BrightPath-runtime/work/w-g11-p3b-1222/node_modules/.pnpm/jest@30.5.2_@types+node@25.9.9_babel-plugin-macros@3.1.0_ts-node@10.9.2_@swc+core@1.16.18_@sw_z2jyg7gvmvdued7gk2bj53juza/node_modules/jest/bin/jest.js" "--runTestsByPath" "src/calendar/calendar.controller.spec.ts" "--maxWorkers=2" "--colors=false"
Exit 0; Ran all test suites within paths "src/calendar/calendar.controller.spec.ts".
Tests:       21 passed, 21 total

Command: cd "/Users/milton/Projects/BrightPath-runtime/work/w-g11-p3b-1222/backend" && nice -n 10 "/opt/homebrew/Cellar/node/26.14.0_2/bin/node" "/Users/milton/Projects/BrightPath-runtime/work/w-g11-p3b-1222/node_modules/.pnpm/jest@30.5.2_@types+node@25.9.9_babel-plugin-macros@3.1.0_ts-node@10.9.2_@swc+core@1.16.18_@sw_z2jyg7gvmvdued7gk2bj53juza/node_modules/jest/bin/jest.js" "--runTestsByPath" "src/feature-flags/feature-flag.guard.spec.ts" "--maxWorkers=2" "--colors=false" "--coverage" "--coverageDirectory=/Users/milton/.hermes/cache/scratch/g11-p3b.DnhCfg/coverage-current-14" "--coverageReporters=json" "--coverageReporters=json-summary" "--coverageReporters=text-summary" "--collectCoverageFrom=feature-flags/**/*.ts" "--collectCoverageFrom=!**/*.spec.ts" "--collectCoverageFrom=!**/*.test.ts" "--collectCoverageFrom=!**/*.spec-helper.ts" "--collectCoverageFrom=!**/*.d.ts" "--coverageThreshold={}"
Exit 0; Ran all test suites within paths "src/feature-flags/feature-flag.guard.spec.ts".
Statements   : 19.72% ( 43/218 )
Branches     : 20.61% ( 27/131 )
Functions    : 4.16% ( 2/48 )
Lines        : 18.04% ( 35/194 )
Tests:       9 passed, 9 total

Command: cd "/Users/milton/Projects/BrightPath-runtime/work/w-g11-p3b-1222/backend" && nice -n 10 "/opt/homebrew/Cellar/node/26.14.0_2/bin/node" "/Users/milton/Projects/BrightPath-runtime/work/w-g11-p3b-1222/node_modules/.pnpm/jest@30.5.2_@types+node@25.9.9_babel-plugin-macros@3.1.0_ts-node@10.9.2_@swc+core@1.16.18_@sw_z2jyg7gvmvdued7gk2bj53juza/node_modules/jest/bin/jest.js" "--runTestsByPath" "src/institution/institution.controller.spec.ts" "--maxWorkers=2" "--colors=false"
Exit 0; Ran all test suites within paths "src/institution/institution.controller.spec.ts".
Tests:       311 passed, 311 total

Command: cd "/Users/milton/Projects/BrightPath-runtime/work/w-g11-p3b-1222/backend" && nice -n 10 "/opt/homebrew/Cellar/node/26.14.0_2/bin/node" "/Users/milton/Projects/BrightPath-runtime/work/w-g11-p3b-1222/node_modules/.pnpm/jest@30.5.2_@types+node@25.9.9_babel-plugin-macros@3.1.0_ts-node@10.9.2_@swc+core@1.16.18_@sw_z2jyg7gvmvdued7gk2bj53juza/node_modules/jest/bin/jest.js" "--runTestsByPath" "src/onboarding/onboarding.service.spec.ts" "--maxWorkers=2" "--colors=false"
Exit 0; Ran all test suites within paths "src/onboarding/onboarding.service.spec.ts".
Tests:       39 passed, 39 total

Command: cd "/Users/milton/Projects/BrightPath-runtime/work/w-g11-p3b-1222/backend" && nice -n 10 "/opt/homebrew/Cellar/node/26.14.0_2/bin/node" "/Users/milton/Projects/BrightPath-runtime/work/w-g11-p3b-1222/node_modules/.pnpm/jest@30.5.2_@types+node@25.9.9_babel-plugin-macros@3.1.0_ts-node@10.9.2_@swc+core@1.16.18_@sw_z2jyg7gvmvdued7gk2bj53juza/node_modules/jest/bin/jest.js" "--runTestsByPath" "src/search/search.controller.spec.ts" "--maxWorkers=2" "--colors=false"
Exit 0; Ran all test suites within paths "src/search/search.controller.spec.ts".
Tests:       12 passed, 12 total

Command: cd "/Users/milton/Projects/BrightPath-runtime/work/w-g11-p3b-1222/backend" && nice -n 10 "/opt/homebrew/Cellar/node/26.14.0_2/bin/node" "/Users/milton/Projects/BrightPath-runtime/work/w-g11-p3b-1222/node_modules/.pnpm/jest@30.5.2_@types+node@25.9.9_babel-plugin-macros@3.1.0_ts-node@10.9.2_@swc+core@1.16.18_@sw_z2jyg7gvmvdued7gk2bj53juza/node_modules/jest/bin/jest.js" "--runTestsByPath" "src/teacher/teacher.controller.spec.ts" "--maxWorkers=2" "--colors=false"
Exit 0; Ran all test suites within paths "src/teacher/teacher.controller.spec.ts".
Tests:       234 passed, 234 total

Command: cd "/Users/milton/Projects/BrightPath-runtime/work/w-g11-p3b-1222/backend" && nice -n 10 "/opt/homebrew/Cellar/node/26.14.0_2/bin/node" "/Users/milton/Projects/BrightPath-runtime/work/w-g11-p3b-1222/node_modules/.pnpm/jest@30.5.2_@types+node@25.9.9_babel-plugin-macros@3.1.0_ts-node@10.9.2_@swc+core@1.16.18_@sw_z2jyg7gvmvdued7gk2bj53juza/node_modules/jest/bin/jest.js" "--runTestsByPath" "src/tvet/tvet.controller.spec.ts" "--maxWorkers=2" "--colors=false"
Exit 0; Ran all test suites within paths "src/tvet/tvet.controller.spec.ts".
Tests:       317 passed, 317 total

Command: cd "/Users/milton/.hermes/cache/scratch/g11-p3b.DnhCfg/base/backend" && nice -n 10 "/opt/homebrew/Cellar/node/26.14.0_2/bin/node" "/Users/milton/Projects/BrightPath-runtime/work/w-g11-p3b-1222/node_modules/.pnpm/jest@30.5.2_@types+node@25.9.9_babel-plugin-macros@3.1.0_ts-node@10.9.2_@swc+core@1.16.18_@sw_z2jyg7gvmvdued7gk2bj53juza/node_modules/jest/bin/jest.js" "--runTestsByPath" "src/finance/invoices.service.spec.ts" "--maxWorkers=2" "--colors=false" "--coverage" "--coverageDirectory=/Users/milton/.hermes/cache/scratch/g11-p3b.DnhCfg/coverage-base-2" "--coverageReporters=json" "--coverageReporters=json-summary" "--coverageReporters=text-summary" "--collectCoverageFrom=finance/**/*.ts" "--collectCoverageFrom=!**/*.spec.ts" "--collectCoverageFrom=!**/*.test.ts" "--collectCoverageFrom=!**/*.spec-helper.ts" "--collectCoverageFrom=!**/*.d.ts" "--coverageThreshold={}"
Exit 0; Ran all test suites within paths "src/finance/invoices.service.spec.ts".
Statements   : 5.63% ( 843/14969 )
Branches     : 4.3% ( 427/9928 )
Functions    : 6.53% ( 146/2233 )
Lines        : 5.75% ( 794/13789 )
Tests:       64 passed, 64 total

Command: cd "/Users/milton/.hermes/cache/scratch/g11-p3b.DnhCfg/base/backend" && nice -n 10 "/opt/homebrew/Cellar/node/26.14.0_2/bin/node" "/Users/milton/Projects/BrightPath-runtime/work/w-g11-p3b-1222/node_modules/.pnpm/jest@30.5.2_@types+node@25.9.9_babel-plugin-macros@3.1.0_ts-node@10.9.2_@swc+core@1.16.18_@sw_z2jyg7gvmvdued7gk2bj53juza/node_modules/jest/bin/jest.js" "--runTestsByPath" "src/assessments/assessments.service.spec.ts" "--maxWorkers=2" "--colors=false" "--coverage" "--coverageDirectory=/Users/milton/.hermes/cache/scratch/g11-p3b.DnhCfg/coverage-base-3" "--coverageReporters=json" "--coverageReporters=json-summary" "--coverageReporters=text-summary" "--collectCoverageFrom=assessments/**/*.ts" "--collectCoverageFrom=!**/*.spec.ts" "--collectCoverageFrom=!**/*.test.ts" "--collectCoverageFrom=!**/*.spec-helper.ts" "--collectCoverageFrom=!**/*.d.ts" "--coverageThreshold={}"
Exit 0; Ran all test suites within paths "src/assessments/assessments.service.spec.ts".
Statements   : 53.6% ( 1435/2677 )
Branches     : 39.17% ( 590/1506 )
Functions    : 50.49% ( 204/404 )
Lines        : 55.87% ( 1370/2452 )
Tests:       77 passed, 77 total

Command: cd "/Users/milton/.hermes/cache/scratch/g11-p3b.DnhCfg/base/backend" && nice -n 10 "/opt/homebrew/Cellar/node/26.14.0_2/bin/node" "/Users/milton/Projects/BrightPath-runtime/work/w-g11-p3b-1222/node_modules/.pnpm/jest@30.5.2_@types+node@25.9.9_babel-plugin-macros@3.1.0_ts-node@10.9.2_@swc+core@1.16.18_@sw_z2jyg7gvmvdued7gk2bj53juza/node_modules/jest/bin/jest.js" "--runTestsByPath" "src/academic/terms.service.spec.ts" "--maxWorkers=2" "--colors=false" "--coverage" "--coverageDirectory=/Users/milton/.hermes/cache/scratch/g11-p3b.DnhCfg/coverage-base-9" "--coverageReporters=json" "--coverageReporters=json-summary" "--coverageReporters=text-summary" "--collectCoverageFrom=academic/**/*.ts" "--collectCoverageFrom=!**/*.spec.ts" "--collectCoverageFrom=!**/*.test.ts" "--collectCoverageFrom=!**/*.spec-helper.ts" "--collectCoverageFrom=!**/*.d.ts" "--coverageThreshold={}"
Exit 0; Ran all test suites within paths "src/academic/terms.service.spec.ts".
Statements   : 4.96% ( 171/3446 )
Branches     : 4.08% ( 74/1813 )
Functions    : 5.81% ( 32/550 )
Lines        : 5.2% ( 165/3169 )
Tests:       28 passed, 28 total

Command: cd "/Users/milton/.hermes/cache/scratch/g11-p3b.DnhCfg/base/backend" && nice -n 10 "/opt/homebrew/Cellar/node/26.14.0_2/bin/node" "/Users/milton/Projects/BrightPath-runtime/work/w-g11-p3b-1222/node_modules/.pnpm/jest@30.5.2_@types+node@25.9.9_babel-plugin-macros@3.1.0_ts-node@10.9.2_@swc+core@1.16.18_@sw_z2jyg7gvmvdued7gk2bj53juza/node_modules/jest/bin/jest.js" "--runTestsByPath" "src/classes/classes.service.spec.ts" "--maxWorkers=2" "--colors=false" "--coverage" "--coverageDirectory=/Users/milton/.hermes/cache/scratch/g11-p3b.DnhCfg/coverage-base-10" "--coverageReporters=json" "--coverageReporters=json-summary" "--coverageReporters=text-summary" "--collectCoverageFrom=classes/**/*.ts" "--collectCoverageFrom=!**/*.spec.ts" "--collectCoverageFrom=!**/*.test.ts" "--collectCoverageFrom=!**/*.spec-helper.ts" "--collectCoverageFrom=!**/*.d.ts" "--coverageThreshold={}"
Exit 0; Ran all test suites within paths "src/classes/classes.service.spec.ts".
Statements   : 59.59% ( 205/344 )
Branches     : 46.25% ( 68/147 )
Functions    : 70.49% ( 43/61 )
Lines        : 59.3% ( 188/317 )
Tests:       50 passed, 50 total

Command: cd "/Users/milton/.hermes/cache/scratch/g11-p3b.DnhCfg/base/backend" && nice -n 10 "/opt/homebrew/Cellar/node/26.14.0_2/bin/node" "/Users/milton/Projects/BrightPath-runtime/work/w-g11-p3b-1222/node_modules/.pnpm/jest@30.5.2_@types+node@25.9.9_babel-plugin-macros@3.1.0_ts-node@10.9.2_@swc+core@1.16.18_@sw_z2jyg7gvmvdued7gk2bj53juza/node_modules/jest/bin/jest.js" "--runTestsByPath" "src/feature-flags/feature-flag.guard.spec.ts" "--maxWorkers=2" "--colors=false" "--coverage" "--coverageDirectory=/Users/milton/.hermes/cache/scratch/g11-p3b.DnhCfg/coverage-base-14" "--coverageReporters=json" "--coverageReporters=json-summary" "--coverageReporters=text-summary" "--collectCoverageFrom=feature-flags/**/*.ts" "--collectCoverageFrom=!**/*.spec.ts" "--collectCoverageFrom=!**/*.test.ts" "--collectCoverageFrom=!**/*.spec-helper.ts" "--collectCoverageFrom=!**/*.d.ts" "--coverageThreshold={}"
Exit 0; Ran all test suites within paths "src/feature-flags/feature-flag.guard.spec.ts".
Statements   : 19.72% ( 43/218 )
Branches     : 20.61% ( 27/131 )
Functions    : 4.16% ( 2/48 )
Lines        : 18.04% ( 35/194 )
Tests:       8 passed, 8 total

Command: cd "/Users/milton/.hermes/cache/scratch/g11-p3b.DnhCfg/base/backend" && nice -n 10 "/opt/homebrew/Cellar/node/26.14.0_2/bin/node" "/Users/milton/Projects/BrightPath-runtime/work/w-g11-p3b-1222/node_modules/.pnpm/jest@30.5.2_@types+node@25.9.9_babel-plugin-macros@3.1.0_ts-node@10.9.2_@swc+core@1.16.18_@sw_z2jyg7gvmvdued7gk2bj53juza/node_modules/jest/bin/jest.js" "--runTestsByPath" "src/boarding/boarding.service.spec.ts" "--maxWorkers=2" "--colors=false" "--coverage" "--coverageDirectory=/Users/milton/.hermes/cache/scratch/g11-p3b.DnhCfg/coverage-base-7" "--coverageReporters=json" "--coverageReporters=json-summary" "--coverageReporters=text-summary" "--collectCoverageFrom=boarding/**/*.ts" "--collectCoverageFrom=!**/*.spec.ts" "--collectCoverageFrom=!**/*.test.ts" "--collectCoverageFrom=!**/*.spec-helper.ts" "--collectCoverageFrom=!**/*.d.ts" "--coverageThreshold={}"
Exit 0; Ran all test suites within paths "src/boarding/boarding.service.spec.ts".
Statements   : 23.99% ( 718/2992 )
Branches     : 21.44% ( 312/1455 )
Functions    : 30.59% ( 123/402 )
Lines        : 24.13% ( 667/2764 )
Tests:       78 passed, 78 total

Command: pnpm --filter backend exec eslint src/finance/invoices.service.spec.ts --max-warnings=0 && printf 'G11_ESLINT invoices.service.spec.ts PASS\n'
Exit 0; G11_ESLINT invoices.service.spec.ts PASS

Command: pnpm --filter backend exec eslint src/assessments/assessments.service.spec.ts --max-warnings=0 && printf 'G11_ESLINT assessments.service.spec.ts PASS\n'
Exit 0; G11_ESLINT assessments.service.spec.ts PASS

Command: pnpm --filter backend exec eslint src/academic/terms.service.spec.ts --max-warnings=0 && printf 'G11_ESLINT terms.service.spec.ts PASS\n'
Exit 0; G11_ESLINT terms.service.spec.ts PASS

Command: pnpm --filter backend exec eslint src/classes/classes.service.spec.ts --max-warnings=0 && printf 'G11_ESLINT classes.service.spec.ts PASS\n'
Exit 0; G11_ESLINT classes.service.spec.ts PASS

Command: pnpm --filter backend exec eslint src/feature-flags/feature-flag.guard.spec.ts --max-warnings=0 && printf 'G11_ESLINT feature-flag.guard.spec.ts PASS\n'
Exit 0; G11_ESLINT feature-flag.guard.spec.ts PASS

Command: pnpm --filter backend exec eslint src/boarding/boarding.service.spec.ts --max-warnings=0 && printf 'G11_ESLINT boarding.service.spec.ts PASS\n'
Exit 0; G11_ESLINT boarding.service.spec.ts PASS

Command: python3 scripts/count-assertion-free-specs.py --selftest
Exit 0; PASS: assertion-free detector selftest (3 positive, 2 negative shapes)

Command: python3 scripts/count-assertion-free-specs.py backend/src 800 0
Exit 0; 175

Command: node scripts/check-backend-jest-mount-scope.mjs
Exit 0; PASS: 7056 backend jest specs read only inside backend/ (INV-VERIFY-097)

Command: node --test scripts/script-tests-registered.test.mjs
Exit 0; ℹ duration_ms 171.116792

Command: TMPDIR=/Users/milton/.hermes/cache/scratch SCAN_ROOT=backend/src TEST_SUFFIXES=.spec.ts LABEL=backend EXCLUDE_CATCH_SWALLOW=1 BASELINE_FILE=backend/.vacuous-test-baseline MIN_FILES=1300 MIN_BLOCKS=19000 nice -n 10 sh scripts/portal-vacuous-test-ratchet.sh
Exit 0; PASS (improved — tighten with: sh scripts/portal-vacuous-test-ratchet.sh --update)

Command: cd backend && nice -n 10 env NODE_OPTIONS=--max-old-space-size=16384 npx tsc --noEmit --incremental false && printf 'G11_TYPECHECK PASS noEmit incremental=false\n'
Exit 0; G11_TYPECHECK PASS noEmit incremental=false

Command: node /Users/milton/.hermes/cache/scratch/g11-p3b.DnhCfg/mutate.mjs --selftest
Exit 0; G11_SHARED_SELFTEST PASS duplicate declarations retain their actual execution sample; missing execution log refused

Command: node /Users/milton/.hermes/cache/scratch/g11-p3b.DnhCfg/verify-proofs.mjs
Exit 0; G11_P3B_SCOPE PASS 8 changed paths are in lane; no production source, floor, detector, baseline or gate script edited

Command: cd backend && nice -n 10 npm run lint:ci && printf 'G11_LINT_CI PASS\n'
Exit 0; G11_LINT_CI PASS

Command: node /Users/milton/.hermes/cache/scratch/g11-p3b.DnhCfg/validate-ledger.mjs
Exit 0; G11_P3B_COVERAGE 6 paired single-spec diagnostics have no statement regression; changed non-test lines=0; full-module coverage unrun

## Coverage (diagnostic selection)

[
  {
    "spec": "backend/src/finance/invoices.service.spec.ts",
    "selection": "Identical single-spec selector at launch and current, collecting finance/**/*.ts. Diagnostic only: the task prohibits folder/whole-suite runs. No non-test source changed.",
    "base": {
      "lines": {
        "total": 13789,
        "covered": 794,
        "skipped": 0,
        "pct": 5.75
      },
      "statements": {
        "total": 14969,
        "covered": 843,
        "skipped": 0,
        "pct": 5.63
      },
      "functions": {
        "total": 2233,
        "covered": 146,
        "skipped": 0,
        "pct": 6.53
      },
      "branches": {
        "total": 9928,
        "covered": 427,
        "skipped": 0,
        "pct": 4.3
      },
      "branchesTrue": {
        "total": 0,
        "covered": 0,
        "skipped": 0,
        "pct": 100
      }
    },
    "current": {
      "lines": {
        "total": 13789,
        "covered": 794,
        "skipped": 0,
        "pct": 5.75
      },
      "statements": {
        "total": 14969,
        "covered": 843,
        "skipped": 0,
        "pct": 5.63
      },
      "functions": {
        "total": 2233,
        "covered": 146,
        "skipped": 0,
        "pct": 6.53
      },
      "branches": {
        "total": 9928,
        "covered": 428,
        "skipped": 0,
        "pct": 4.31
      },
      "branchesTrue": {
        "total": 0,
        "covered": 0,
        "skipped": 0,
        "pct": 100
      }
    },
    "base_command": "cd \"/Users/milton/.hermes/cache/scratch/g11-p3b.DnhCfg/base/backend\" && nice -n 10 \"/opt/homebrew/Cellar/node/26.14.0_2/bin/node\" \"/Users/milton/Projects/BrightPath-runtime/work/w-g11-p3b-1222/node_modules/.pnpm/jest@30.5.2_@types+node@25.9.9_babel-plugin-macros@3.1.0_ts-node@10.9.2_@swc+core@1.16.18_@sw_z2jyg7gvmvdued7gk2bj53juza/node_modules/jest/bin/jest.js\" \"--runTestsByPath\" \"src/finance/invoices.service.spec.ts\" \"--maxWorkers=2\" \"--colors=false\" \"--coverage\" \"--coverageDirectory=/Users/milton/.hermes/cache/scratch/g11-p3b.DnhCfg/coverage-base-2\" \"--coverageReporters=json\" \"--coverageReporters=json-summary\" \"--coverageReporters=text-summary\" \"--collectCoverageFrom=finance/**/*.ts\" \"--collectCoverageFrom=!**/*.spec.ts\" \"--collectCoverageFrom=!**/*.test.ts\" \"--collectCoverageFrom=!**/*.spec-helper.ts\" \"--collectCoverageFrom=!**/*.d.ts\" \"--coverageThreshold={}\"",
    "current_command": "cd \"/Users/milton/Projects/BrightPath-runtime/work/w-g11-p3b-1222/backend\" && nice -n 10 \"/opt/homebrew/Cellar/node/26.14.0_2/bin/node\" \"/Users/milton/Projects/BrightPath-runtime/work/w-g11-p3b-1222/node_modules/.pnpm/jest@30.5.2_@types+node@25.9.9_babel-plugin-macros@3.1.0_ts-node@10.9.2_@swc+core@1.16.18_@sw_z2jyg7gvmvdued7gk2bj53juza/node_modules/jest/bin/jest.js\" \"--runTestsByPath\" \"src/finance/invoices.service.spec.ts\" \"--maxWorkers=2\" \"--colors=false\" \"--coverage\" \"--coverageDirectory=/Users/milton/.hermes/cache/scratch/g11-p3b.DnhCfg/coverage-current-2\" \"--coverageReporters=json\" \"--coverageReporters=json-summary\" \"--coverageReporters=text-summary\" \"--collectCoverageFrom=finance/**/*.ts\" \"--collectCoverageFrom=!**/*.spec.ts\" \"--collectCoverageFrom=!**/*.test.ts\" \"--collectCoverageFrom=!**/*.spec-helper.ts\" \"--collectCoverageFrom=!**/*.d.ts\" \"--coverageThreshold={}\"",
    "uncovered_changed_non_test_lines": []
  },
  {
    "spec": "backend/src/assessments/assessments.service.spec.ts",
    "selection": "Identical single-spec selector at launch and current; assessments/**/*.ts collected. Diagnostic only; no non-test source changed.",
    "base": {
      "lines": {
        "total": 2452,
        "covered": 1370,
        "skipped": 0,
        "pct": 55.87
      },
      "statements": {
        "total": 2677,
        "covered": 1435,
        "skipped": 0,
        "pct": 53.6
      },
      "functions": {
        "total": 404,
        "covered": 204,
        "skipped": 0,
        "pct": 50.49
      },
      "branches": {
        "total": 1506,
        "covered": 590,
        "skipped": 0,
        "pct": 39.17
      },
      "branchesTrue": {
        "total": 0,
        "covered": 0,
        "skipped": 0,
        "pct": 100
      }
    },
    "current": {
      "lines": {
        "total": 2452,
        "covered": 1375,
        "skipped": 0,
        "pct": 56.07
      },
      "statements": {
        "total": 2677,
        "covered": 1442,
        "skipped": 0,
        "pct": 53.86
      },
      "functions": {
        "total": 404,
        "covered": 205,
        "skipped": 0,
        "pct": 50.74
      },
      "branches": {
        "total": 1506,
        "covered": 605,
        "skipped": 0,
        "pct": 40.17
      },
      "branchesTrue": {
        "total": 0,
        "covered": 0,
        "skipped": 0,
        "pct": 100
      }
    },
    "base_command": "cd \"/Users/milton/.hermes/cache/scratch/g11-p3b.DnhCfg/base/backend\" && nice -n 10 \"/opt/homebrew/Cellar/node/26.14.0_2/bin/node\" \"/Users/milton/Projects/BrightPath-runtime/work/w-g11-p3b-1222/node_modules/.pnpm/jest@30.5.2_@types+node@25.9.9_babel-plugin-macros@3.1.0_ts-node@10.9.2_@swc+core@1.16.18_@sw_z2jyg7gvmvdued7gk2bj53juza/node_modules/jest/bin/jest.js\" \"--runTestsByPath\" \"src/assessments/assessments.service.spec.ts\" \"--maxWorkers=2\" \"--colors=false\" \"--coverage\" \"--coverageDirectory=/Users/milton/.hermes/cache/scratch/g11-p3b.DnhCfg/coverage-base-3\" \"--coverageReporters=json\" \"--coverageReporters=json-summary\" \"--coverageReporters=text-summary\" \"--collectCoverageFrom=assessments/**/*.ts\" \"--collectCoverageFrom=!**/*.spec.ts\" \"--collectCoverageFrom=!**/*.test.ts\" \"--collectCoverageFrom=!**/*.spec-helper.ts\" \"--collectCoverageFrom=!**/*.d.ts\" \"--coverageThreshold={}\"",
    "current_command": "cd \"/Users/milton/Projects/BrightPath-runtime/work/w-g11-p3b-1222/backend\" && nice -n 10 \"/opt/homebrew/Cellar/node/26.14.0_2/bin/node\" \"/Users/milton/Projects/BrightPath-runtime/work/w-g11-p3b-1222/node_modules/.pnpm/jest@30.5.2_@types+node@25.9.9_babel-plugin-macros@3.1.0_ts-node@10.9.2_@swc+core@1.16.18_@sw_z2jyg7gvmvdued7gk2bj53juza/node_modules/jest/bin/jest.js\" \"--runTestsByPath\" \"src/assessments/assessments.service.spec.ts\" \"--maxWorkers=2\" \"--colors=false\" \"--coverage\" \"--coverageDirectory=/Users/milton/.hermes/cache/scratch/g11-p3b.DnhCfg/coverage-current-3\" \"--coverageReporters=json\" \"--coverageReporters=json-summary\" \"--coverageReporters=text-summary\" \"--collectCoverageFrom=assessments/**/*.ts\" \"--collectCoverageFrom=!**/*.spec.ts\" \"--collectCoverageFrom=!**/*.test.ts\" \"--collectCoverageFrom=!**/*.spec-helper.ts\" \"--collectCoverageFrom=!**/*.d.ts\" \"--coverageThreshold={}\"",
    "uncovered_changed_non_test_lines": []
  },
  {
    "spec": "backend/src/academic/terms.service.spec.ts",
    "selection": "Identical single-spec selector; academic/**/*.ts collected. Diagnostic only, no non-test changes.",
    "base": {
      "lines": {
        "total": 3169,
        "covered": 165,
        "skipped": 0,
        "pct": 5.2
      },
      "statements": {
        "total": 3446,
        "covered": 171,
        "skipped": 0,
        "pct": 4.96
      },
      "functions": {
        "total": 550,
        "covered": 32,
        "skipped": 0,
        "pct": 5.81
      },
      "branches": {
        "total": 1813,
        "covered": 74,
        "skipped": 0,
        "pct": 4.08
      },
      "branchesTrue": {
        "total": 0,
        "covered": 0,
        "skipped": 0,
        "pct": 100
      }
    },
    "current": {
      "lines": {
        "total": 3169,
        "covered": 165,
        "skipped": 0,
        "pct": 5.2
      },
      "statements": {
        "total": 3446,
        "covered": 171,
        "skipped": 0,
        "pct": 4.96
      },
      "functions": {
        "total": 550,
        "covered": 32,
        "skipped": 0,
        "pct": 5.81
      },
      "branches": {
        "total": 1813,
        "covered": 74,
        "skipped": 0,
        "pct": 4.08
      },
      "branchesTrue": {
        "total": 0,
        "covered": 0,
        "skipped": 0,
        "pct": 100
      }
    },
    "base_command": "cd \"/Users/milton/.hermes/cache/scratch/g11-p3b.DnhCfg/base/backend\" && nice -n 10 \"/opt/homebrew/Cellar/node/26.14.0_2/bin/node\" \"/Users/milton/Projects/BrightPath-runtime/work/w-g11-p3b-1222/node_modules/.pnpm/jest@30.5.2_@types+node@25.9.9_babel-plugin-macros@3.1.0_ts-node@10.9.2_@swc+core@1.16.18_@sw_z2jyg7gvmvdued7gk2bj53juza/node_modules/jest/bin/jest.js\" \"--runTestsByPath\" \"src/academic/terms.service.spec.ts\" \"--maxWorkers=2\" \"--colors=false\" \"--coverage\" \"--coverageDirectory=/Users/milton/.hermes/cache/scratch/g11-p3b.DnhCfg/coverage-base-9\" \"--coverageReporters=json\" \"--coverageReporters=json-summary\" \"--coverageReporters=text-summary\" \"--collectCoverageFrom=academic/**/*.ts\" \"--collectCoverageFrom=!**/*.spec.ts\" \"--collectCoverageFrom=!**/*.test.ts\" \"--collectCoverageFrom=!**/*.spec-helper.ts\" \"--collectCoverageFrom=!**/*.d.ts\" \"--coverageThreshold={}\"",
    "current_command": "cd \"/Users/milton/Projects/BrightPath-runtime/work/w-g11-p3b-1222/backend\" && nice -n 10 \"/opt/homebrew/Cellar/node/26.14.0_2/bin/node\" \"/Users/milton/Projects/BrightPath-runtime/work/w-g11-p3b-1222/node_modules/.pnpm/jest@30.5.2_@types+node@25.9.9_babel-plugin-macros@3.1.0_ts-node@10.9.2_@swc+core@1.16.18_@sw_z2jyg7gvmvdued7gk2bj53juza/node_modules/jest/bin/jest.js\" \"--runTestsByPath\" \"src/academic/terms.service.spec.ts\" \"--maxWorkers=2\" \"--colors=false\" \"--coverage\" \"--coverageDirectory=/Users/milton/.hermes/cache/scratch/g11-p3b.DnhCfg/coverage-current-9\" \"--coverageReporters=json\" \"--coverageReporters=json-summary\" \"--coverageReporters=text-summary\" \"--collectCoverageFrom=academic/**/*.ts\" \"--collectCoverageFrom=!**/*.spec.ts\" \"--collectCoverageFrom=!**/*.test.ts\" \"--collectCoverageFrom=!**/*.spec-helper.ts\" \"--collectCoverageFrom=!**/*.d.ts\" \"--coverageThreshold={}\"",
    "uncovered_changed_non_test_lines": []
  },
  {
    "spec": "backend/src/classes/classes.service.spec.ts",
    "selection": "Identical single-spec selector; classes/**/*.ts collected. Diagnostic only, no non-test changes.",
    "base": {
      "lines": {
        "total": 317,
        "covered": 188,
        "skipped": 0,
        "pct": 59.3
      },
      "statements": {
        "total": 344,
        "covered": 205,
        "skipped": 0,
        "pct": 59.59
      },
      "functions": {
        "total": 61,
        "covered": 43,
        "skipped": 0,
        "pct": 70.49
      },
      "branches": {
        "total": 147,
        "covered": 68,
        "skipped": 0,
        "pct": 46.25
      },
      "branchesTrue": {
        "total": 0,
        "covered": 0,
        "skipped": 0,
        "pct": 100
      }
    },
    "current": {
      "lines": {
        "total": 317,
        "covered": 188,
        "skipped": 0,
        "pct": 59.3
      },
      "statements": {
        "total": 344,
        "covered": 205,
        "skipped": 0,
        "pct": 59.59
      },
      "functions": {
        "total": 61,
        "covered": 43,
        "skipped": 0,
        "pct": 70.49
      },
      "branches": {
        "total": 147,
        "covered": 68,
        "skipped": 0,
        "pct": 46.25
      },
      "branchesTrue": {
        "total": 0,
        "covered": 0,
        "skipped": 0,
        "pct": 100
      }
    },
    "base_command": "cd \"/Users/milton/.hermes/cache/scratch/g11-p3b.DnhCfg/base/backend\" && nice -n 10 \"/opt/homebrew/Cellar/node/26.14.0_2/bin/node\" \"/Users/milton/Projects/BrightPath-runtime/work/w-g11-p3b-1222/node_modules/.pnpm/jest@30.5.2_@types+node@25.9.9_babel-plugin-macros@3.1.0_ts-node@10.9.2_@swc+core@1.16.18_@sw_z2jyg7gvmvdued7gk2bj53juza/node_modules/jest/bin/jest.js\" \"--runTestsByPath\" \"src/classes/classes.service.spec.ts\" \"--maxWorkers=2\" \"--colors=false\" \"--coverage\" \"--coverageDirectory=/Users/milton/.hermes/cache/scratch/g11-p3b.DnhCfg/coverage-base-10\" \"--coverageReporters=json\" \"--coverageReporters=json-summary\" \"--coverageReporters=text-summary\" \"--collectCoverageFrom=classes/**/*.ts\" \"--collectCoverageFrom=!**/*.spec.ts\" \"--collectCoverageFrom=!**/*.test.ts\" \"--collectCoverageFrom=!**/*.spec-helper.ts\" \"--collectCoverageFrom=!**/*.d.ts\" \"--coverageThreshold={}\"",
    "current_command": "cd \"/Users/milton/Projects/BrightPath-runtime/work/w-g11-p3b-1222/backend\" && nice -n 10 \"/opt/homebrew/Cellar/node/26.14.0_2/bin/node\" \"/Users/milton/Projects/BrightPath-runtime/work/w-g11-p3b-1222/node_modules/.pnpm/jest@30.5.2_@types+node@25.9.9_babel-plugin-macros@3.1.0_ts-node@10.9.2_@swc+core@1.16.18_@sw_z2jyg7gvmvdued7gk2bj53juza/node_modules/jest/bin/jest.js\" \"--runTestsByPath\" \"src/classes/classes.service.spec.ts\" \"--maxWorkers=2\" \"--colors=false\" \"--coverage\" \"--coverageDirectory=/Users/milton/.hermes/cache/scratch/g11-p3b.DnhCfg/coverage-current-10\" \"--coverageReporters=json\" \"--coverageReporters=json-summary\" \"--coverageReporters=text-summary\" \"--collectCoverageFrom=classes/**/*.ts\" \"--collectCoverageFrom=!**/*.spec.ts\" \"--collectCoverageFrom=!**/*.test.ts\" \"--collectCoverageFrom=!**/*.spec-helper.ts\" \"--collectCoverageFrom=!**/*.d.ts\" \"--coverageThreshold={}\"",
    "uncovered_changed_non_test_lines": []
  },
  {
    "spec": "backend/src/feature-flags/feature-flag.guard.spec.ts",
    "selection": "Identical single-spec selector; feature-flags/**/*.ts collected. Diagnostic only, no non-test changes.",
    "base": {
      "lines": {
        "total": 194,
        "covered": 35,
        "skipped": 0,
        "pct": 18.04
      },
      "statements": {
        "total": 218,
        "covered": 43,
        "skipped": 0,
        "pct": 19.72
      },
      "functions": {
        "total": 48,
        "covered": 2,
        "skipped": 0,
        "pct": 4.16
      },
      "branches": {
        "total": 131,
        "covered": 27,
        "skipped": 0,
        "pct": 20.61
      },
      "branchesTrue": {
        "total": 0,
        "covered": 0,
        "skipped": 0,
        "pct": 100
      }
    },
    "current": {
      "lines": {
        "total": 194,
        "covered": 35,
        "skipped": 0,
        "pct": 18.04
      },
      "statements": {
        "total": 218,
        "covered": 43,
        "skipped": 0,
        "pct": 19.72
      },
      "functions": {
        "total": 48,
        "covered": 2,
        "skipped": 0,
        "pct": 4.16
      },
      "branches": {
        "total": 131,
        "covered": 27,
        "skipped": 0,
        "pct": 20.61
      },
      "branchesTrue": {
        "total": 0,
        "covered": 0,
        "skipped": 0,
        "pct": 100
      }
    },
    "base_command": "cd \"/Users/milton/.hermes/cache/scratch/g11-p3b.DnhCfg/base/backend\" && nice -n 10 \"/opt/homebrew/Cellar/node/26.14.0_2/bin/node\" \"/Users/milton/Projects/BrightPath-runtime/work/w-g11-p3b-1222/node_modules/.pnpm/jest@30.5.2_@types+node@25.9.9_babel-plugin-macros@3.1.0_ts-node@10.9.2_@swc+core@1.16.18_@sw_z2jyg7gvmvdued7gk2bj53juza/node_modules/jest/bin/jest.js\" \"--runTestsByPath\" \"src/feature-flags/feature-flag.guard.spec.ts\" \"--maxWorkers=2\" \"--colors=false\" \"--coverage\" \"--coverageDirectory=/Users/milton/.hermes/cache/scratch/g11-p3b.DnhCfg/coverage-base-14\" \"--coverageReporters=json\" \"--coverageReporters=json-summary\" \"--coverageReporters=text-summary\" \"--collectCoverageFrom=feature-flags/**/*.ts\" \"--collectCoverageFrom=!**/*.spec.ts\" \"--collectCoverageFrom=!**/*.test.ts\" \"--collectCoverageFrom=!**/*.spec-helper.ts\" \"--collectCoverageFrom=!**/*.d.ts\" \"--coverageThreshold={}\"",
    "current_command": "cd \"/Users/milton/Projects/BrightPath-runtime/work/w-g11-p3b-1222/backend\" && nice -n 10 \"/opt/homebrew/Cellar/node/26.14.0_2/bin/node\" \"/Users/milton/Projects/BrightPath-runtime/work/w-g11-p3b-1222/node_modules/.pnpm/jest@30.5.2_@types+node@25.9.9_babel-plugin-macros@3.1.0_ts-node@10.9.2_@swc+core@1.16.18_@sw_z2jyg7gvmvdued7gk2bj53juza/node_modules/jest/bin/jest.js\" \"--runTestsByPath\" \"src/feature-flags/feature-flag.guard.spec.ts\" \"--maxWorkers=2\" \"--colors=false\" \"--coverage\" \"--coverageDirectory=/Users/milton/.hermes/cache/scratch/g11-p3b.DnhCfg/coverage-current-14\" \"--coverageReporters=json\" \"--coverageReporters=json-summary\" \"--coverageReporters=text-summary\" \"--collectCoverageFrom=feature-flags/**/*.ts\" \"--collectCoverageFrom=!**/*.spec.ts\" \"--collectCoverageFrom=!**/*.test.ts\" \"--collectCoverageFrom=!**/*.spec-helper.ts\" \"--collectCoverageFrom=!**/*.d.ts\" \"--coverageThreshold={}\"",
    "uncovered_changed_non_test_lines": []
  },
  {
    "spec": "backend/src/boarding/boarding.service.spec.ts",
    "selection": "Identical single-spec selector; boarding/**/*.ts collected. Diagnostic only; no non-test source changed.",
    "base": {
      "lines": {
        "total": 2764,
        "covered": 667,
        "skipped": 0,
        "pct": 24.13
      },
      "statements": {
        "total": 2992,
        "covered": 718,
        "skipped": 0,
        "pct": 23.99
      },
      "functions": {
        "total": 402,
        "covered": 123,
        "skipped": 0,
        "pct": 30.59
      },
      "branches": {
        "total": 1455,
        "covered": 312,
        "skipped": 0,
        "pct": 21.44
      },
      "branchesTrue": {
        "total": 0,
        "covered": 0,
        "skipped": 0,
        "pct": 100
      }
    },
    "current": {
      "lines": {
        "total": 2764,
        "covered": 669,
        "skipped": 0,
        "pct": 24.2
      },
      "statements": {
        "total": 2992,
        "covered": 720,
        "skipped": 0,
        "pct": 24.06
      },
      "functions": {
        "total": 402,
        "covered": 124,
        "skipped": 0,
        "pct": 30.84
      },
      "branches": {
        "total": 1455,
        "covered": 314,
        "skipped": 0,
        "pct": 21.58
      },
      "branchesTrue": {
        "total": 0,
        "covered": 0,
        "skipped": 0,
        "pct": 100
      }
    },
    "base_command": "cd \"/Users/milton/.hermes/cache/scratch/g11-p3b.DnhCfg/base/backend\" && nice -n 10 \"/opt/homebrew/Cellar/node/26.14.0_2/bin/node\" \"/Users/milton/Projects/BrightPath-runtime/work/w-g11-p3b-1222/node_modules/.pnpm/jest@30.5.2_@types+node@25.9.9_babel-plugin-macros@3.1.0_ts-node@10.9.2_@swc+core@1.16.18_@sw_z2jyg7gvmvdued7gk2bj53juza/node_modules/jest/bin/jest.js\" \"--runTestsByPath\" \"src/boarding/boarding.service.spec.ts\" \"--maxWorkers=2\" \"--colors=false\" \"--coverage\" \"--coverageDirectory=/Users/milton/.hermes/cache/scratch/g11-p3b.DnhCfg/coverage-base-7\" \"--coverageReporters=json\" \"--coverageReporters=json-summary\" \"--coverageReporters=text-summary\" \"--collectCoverageFrom=boarding/**/*.ts\" \"--collectCoverageFrom=!**/*.spec.ts\" \"--collectCoverageFrom=!**/*.test.ts\" \"--collectCoverageFrom=!**/*.spec-helper.ts\" \"--collectCoverageFrom=!**/*.d.ts\" \"--coverageThreshold={}\"",
    "current_command": "cd \"/Users/milton/Projects/BrightPath-runtime/work/w-g11-p3b-1222/backend\" && nice -n 10 \"/opt/homebrew/Cellar/node/26.14.0_2/bin/node\" \"/Users/milton/Projects/BrightPath-runtime/work/w-g11-p3b-1222/node_modules/.pnpm/jest@30.5.2_@types+node@25.9.9_babel-plugin-macros@3.1.0_ts-node@10.9.2_@swc+core@1.16.18_@sw_z2jyg7gvmvdued7gk2bj53juza/node_modules/jest/bin/jest.js\" \"--runTestsByPath\" \"src/boarding/boarding.service.spec.ts\" \"--maxWorkers=2\" \"--colors=false\" \"--coverage\" \"--coverageDirectory=/Users/milton/.hermes/cache/scratch/g11-p3b.DnhCfg/coverage-current-7-repair\" \"--coverageReporters=json\" \"--coverageReporters=json-summary\" \"--coverageReporters=text-summary\" \"--collectCoverageFrom=boarding/**/*.ts\" \"--collectCoverageFrom=!**/*.spec.ts\" \"--collectCoverageFrom=!**/*.test.ts\" \"--collectCoverageFrom=!**/*.spec-helper.ts\" \"--collectCoverageFrom=!**/*.d.ts\" \"--coverageThreshold={}\"",
    "uncovered_changed_non_test_lines": []
  }
]

## Folded mutation sample

First twenty FOLDED declarations in supplied partition order, then original declaration line. Identical target row/method pairs share the same execution explicitly; twenty original declarations map to sixteen distinct mutated/restored tests. Each scratch production method body is replaced by return Promise.resolve({ wrong: true });. This short-circuits the real return/refusal/delegation path. The recorded matcher failure, not compilation/module admission, is required. No root production source is changed.

[
  {
    "sample": 1,
    "file": "backend/src/medical-records/medical-records.controller.spec.ts",
    "old_line": 351,
    "old_title": "create — user absent",
    "target_line": 420,
    "title": "MedicalRecordsController missing or falsy identity is refused before any read, write or audit create — user absent → ForbiddenException",
    "production": "backend/src/medical-records/medical-records.controller.ts",
    "method": "create",
    "replacement": "return Promise.resolve({ wrong: true });",
    "mutation": {
      "command": "cd \"/Users/milton/.hermes/cache/scratch/g11-p3b.DnhCfg/mutations-NMkAql/backend\" && nice -n 10 \"/opt/homebrew/Cellar/node/26.14.0_2/bin/node\" \"/Users/milton/Projects/BrightPath-runtime/work/w-g11-p3b-1222/node_modules/.pnpm/jest@30.5.2_@types+node@25.9.9_babel-plugin-macros@3.1.0_ts-node@10.9.2_@swc+core@1.16.18_@sw_z2jyg7gvmvdued7gk2bj53juza/node_modules/jest/bin/jest.js\" \"--runTestsByPath\" \"src/medical-records/medical-records.controller.spec.ts\" \"--maxWorkers=2\" \"--colors=false\" \"--testNamePattern\" \"^MedicalRecordsController missing or falsy identity is refused before any read, write or audit create — user absent → ForbiddenException$\"",
      "exit": 1,
      "last_line": "Tests:       1 failed, 30 skipped, 31 total",
      "assertion": "Received promise resolved instead of rejected",
      "location": "at Object.<anonymous> (medical-records/medical-records.controller.spec.ts:421:15)",
      "log": "/Users/milton/.hermes/cache/scratch/g11-p3b.DnhCfg/mutation-1-wrong-return.log"
    },
    "restored": {
      "command": "cd \"/Users/milton/.hermes/cache/scratch/g11-p3b.DnhCfg/mutations-NMkAql/backend\" && nice -n 10 \"/opt/homebrew/Cellar/node/26.14.0_2/bin/node\" \"/Users/milton/Projects/BrightPath-runtime/work/w-g11-p3b-1222/node_modules/.pnpm/jest@30.5.2_@types+node@25.9.9_babel-plugin-macros@3.1.0_ts-node@10.9.2_@swc+core@1.16.18_@sw_z2jyg7gvmvdued7gk2bj53juza/node_modules/jest/bin/jest.js\" \"--runTestsByPath\" \"src/medical-records/medical-records.controller.spec.ts\" \"--maxWorkers=2\" \"--colors=false\" \"--testNamePattern\" \"^MedicalRecordsController missing or falsy identity is refused before any read, write or audit create — user absent → ForbiddenException$\"",
      "exit": 0,
      "last_line": "Tests:       30 skipped, 1 passed, 31 total",
      "log": "/Users/milton/.hermes/cache/scratch/g11-p3b.DnhCfg/mutation-1-restored.log"
    },
    "source_binding": {
      "tested_path": "/Users/milton/.hermes/cache/scratch/g11-p3b.DnhCfg/mutations-NMkAql/backend/src/medical-records/medical-records.controller.spec.ts",
      "tested_sha256": "ccaba38af5f816bbb6e7bf3143f45b1ada8a4378c9c13bf6455378d99b9363e6",
      "current_sha256": "ccaba38af5f816bbb6e7bf3143f45b1ada8a4378c9c13bf6455378d99b9363e6",
      "identical_bytes": true,
      "identical_AST": true,
      "production_sha256": "0d46e13f3c865b770ea87e7e4d9efd98b2bb2e52500849cd6f1885cd40222643"
    },
    "failure_excerpt": [
      "Received promise resolved instead of rejected",
      "at Object.<anonymous> (medical-records/medical-records.controller.spec.ts:421:15)",
      "Tests:       1 failed, 30 skipped, 31 total"
    ]
  },
  {
    "sample": 2,
    "file": "backend/src/medical-records/medical-records.controller.spec.ts",
    "old_line": 415,
    "old_title": "update — user absent",
    "target_line": 420,
    "title": "MedicalRecordsController missing or falsy identity is refused before any read, write or audit update — user absent → ForbiddenException",
    "production": "backend/src/medical-records/medical-records.controller.ts",
    "method": "update",
    "replacement": "return Promise.resolve({ wrong: true });",
    "mutation": {
      "command": "cd \"/Users/milton/.hermes/cache/scratch/g11-p3b.DnhCfg/mutations-NMkAql/backend\" && nice -n 10 \"/opt/homebrew/Cellar/node/26.14.0_2/bin/node\" \"/Users/milton/Projects/BrightPath-runtime/work/w-g11-p3b-1222/node_modules/.pnpm/jest@30.5.2_@types+node@25.9.9_babel-plugin-macros@3.1.0_ts-node@10.9.2_@swc+core@1.16.18_@sw_z2jyg7gvmvdued7gk2bj53juza/node_modules/jest/bin/jest.js\" \"--runTestsByPath\" \"src/medical-records/medical-records.controller.spec.ts\" \"--maxWorkers=2\" \"--colors=false\" \"--testNamePattern\" \"^MedicalRecordsController missing or falsy identity is refused before any read, write or audit update — user absent → ForbiddenException$\"",
      "exit": 1,
      "last_line": "Tests:       1 failed, 30 skipped, 31 total",
      "assertion": "Received promise resolved instead of rejected",
      "location": "at Object.<anonymous> (medical-records/medical-records.controller.spec.ts:421:15)",
      "log": "/Users/milton/.hermes/cache/scratch/g11-p3b.DnhCfg/mutation-2-wrong-return.log"
    },
    "restored": {
      "command": "cd \"/Users/milton/.hermes/cache/scratch/g11-p3b.DnhCfg/mutations-NMkAql/backend\" && nice -n 10 \"/opt/homebrew/Cellar/node/26.14.0_2/bin/node\" \"/Users/milton/Projects/BrightPath-runtime/work/w-g11-p3b-1222/node_modules/.pnpm/jest@30.5.2_@types+node@25.9.9_babel-plugin-macros@3.1.0_ts-node@10.9.2_@swc+core@1.16.18_@sw_z2jyg7gvmvdued7gk2bj53juza/node_modules/jest/bin/jest.js\" \"--runTestsByPath\" \"src/medical-records/medical-records.controller.spec.ts\" \"--maxWorkers=2\" \"--colors=false\" \"--testNamePattern\" \"^MedicalRecordsController missing or falsy identity is refused before any read, write or audit update — user absent → ForbiddenException$\"",
      "exit": 0,
      "last_line": "Tests:       30 skipped, 1 passed, 31 total",
      "log": "/Users/milton/.hermes/cache/scratch/g11-p3b.DnhCfg/mutation-2-restored.log"
    },
    "source_binding": {
      "tested_path": "/Users/milton/.hermes/cache/scratch/g11-p3b.DnhCfg/mutations-NMkAql/backend/src/medical-records/medical-records.controller.spec.ts",
      "tested_sha256": "ccaba38af5f816bbb6e7bf3143f45b1ada8a4378c9c13bf6455378d99b9363e6",
      "current_sha256": "ccaba38af5f816bbb6e7bf3143f45b1ada8a4378c9c13bf6455378d99b9363e6",
      "identical_bytes": true,
      "identical_AST": true,
      "production_sha256": "0d46e13f3c865b770ea87e7e4d9efd98b2bb2e52500849cd6f1885cd40222643"
    },
    "failure_excerpt": [
      "Received promise resolved instead of rejected",
      "at Object.<anonymous> (medical-records/medical-records.controller.spec.ts:421:15)",
      "Tests:       1 failed, 30 skipped, 31 total"
    ]
  },
  {
    "sample": 3,
    "file": "backend/src/medical-records/medical-records.controller.spec.ts",
    "old_line": 427,
    "old_title": "update — falsy tenant/sub",
    "target_line": 426,
    "title": "MedicalRecordsController missing or falsy identity is refused before any read, write or audit update — falsy tenant/sub → ForbiddenException",
    "production": "backend/src/medical-records/medical-records.controller.ts",
    "method": "update",
    "replacement": "return Promise.resolve({ wrong: true });",
    "mutation": {
      "command": "cd \"/Users/milton/.hermes/cache/scratch/g11-p3b.DnhCfg/mutations-NMkAql/backend\" && nice -n 10 \"/opt/homebrew/Cellar/node/26.14.0_2/bin/node\" \"/Users/milton/Projects/BrightPath-runtime/work/w-g11-p3b-1222/node_modules/.pnpm/jest@30.5.2_@types+node@25.9.9_babel-plugin-macros@3.1.0_ts-node@10.9.2_@swc+core@1.16.18_@sw_z2jyg7gvmvdued7gk2bj53juza/node_modules/jest/bin/jest.js\" \"--runTestsByPath\" \"src/medical-records/medical-records.controller.spec.ts\" \"--maxWorkers=2\" \"--colors=false\" \"--testNamePattern\" \"^MedicalRecordsController missing or falsy identity is refused before any read, write or audit update — falsy tenant/sub → ForbiddenException$\"",
      "exit": 1,
      "last_line": "Tests:       1 failed, 30 skipped, 31 total",
      "assertion": "Received promise resolved instead of rejected",
      "location": "at Object.<anonymous> (medical-records/medical-records.controller.spec.ts:427:15)",
      "log": "/Users/milton/.hermes/cache/scratch/g11-p3b.DnhCfg/mutation-3-wrong-return.log"
    },
    "restored": {
      "command": "cd \"/Users/milton/.hermes/cache/scratch/g11-p3b.DnhCfg/mutations-NMkAql/backend\" && nice -n 10 \"/opt/homebrew/Cellar/node/26.14.0_2/bin/node\" \"/Users/milton/Projects/BrightPath-runtime/work/w-g11-p3b-1222/node_modules/.pnpm/jest@30.5.2_@types+node@25.9.9_babel-plugin-macros@3.1.0_ts-node@10.9.2_@swc+core@1.16.18_@sw_z2jyg7gvmvdued7gk2bj53juza/node_modules/jest/bin/jest.js\" \"--runTestsByPath\" \"src/medical-records/medical-records.controller.spec.ts\" \"--maxWorkers=2\" \"--colors=false\" \"--testNamePattern\" \"^MedicalRecordsController missing or falsy identity is refused before any read, write or audit update — falsy tenant/sub → ForbiddenException$\"",
      "exit": 0,
      "last_line": "Tests:       30 skipped, 1 passed, 31 total",
      "log": "/Users/milton/.hermes/cache/scratch/g11-p3b.DnhCfg/mutation-3-restored.log"
    },
    "source_binding": {
      "tested_path": "/Users/milton/.hermes/cache/scratch/g11-p3b.DnhCfg/mutations-NMkAql/backend/src/medical-records/medical-records.controller.spec.ts",
      "tested_sha256": "ccaba38af5f816bbb6e7bf3143f45b1ada8a4378c9c13bf6455378d99b9363e6",
      "current_sha256": "ccaba38af5f816bbb6e7bf3143f45b1ada8a4378c9c13bf6455378d99b9363e6",
      "identical_bytes": true,
      "identical_AST": true,
      "production_sha256": "0d46e13f3c865b770ea87e7e4d9efd98b2bb2e52500849cd6f1885cd40222643"
    },
    "failure_excerpt": [
      "Received promise resolved instead of rejected",
      "at Object.<anonymous> (medical-records/medical-records.controller.spec.ts:427:15)",
      "Tests:       1 failed, 30 skipped, 31 total"
    ]
  },
  {
    "sample": 4,
    "file": "backend/src/medical-records/medical-records.controller.spec.ts",
    "old_line": 439,
    "old_title": "remove — user absent",
    "target_line": 420,
    "title": "MedicalRecordsController missing or falsy identity is refused before any read, write or audit remove — user absent → ForbiddenException",
    "production": "backend/src/medical-records/medical-records.controller.ts",
    "method": "remove",
    "replacement": "return Promise.resolve({ wrong: true });",
    "mutation": {
      "command": "cd \"/Users/milton/.hermes/cache/scratch/g11-p3b.DnhCfg/mutations-NMkAql/backend\" && nice -n 10 \"/opt/homebrew/Cellar/node/26.14.0_2/bin/node\" \"/Users/milton/Projects/BrightPath-runtime/work/w-g11-p3b-1222/node_modules/.pnpm/jest@30.5.2_@types+node@25.9.9_babel-plugin-macros@3.1.0_ts-node@10.9.2_@swc+core@1.16.18_@sw_z2jyg7gvmvdued7gk2bj53juza/node_modules/jest/bin/jest.js\" \"--runTestsByPath\" \"src/medical-records/medical-records.controller.spec.ts\" \"--maxWorkers=2\" \"--colors=false\" \"--testNamePattern\" \"^MedicalRecordsController missing or falsy identity is refused before any read, write or audit remove — user absent → ForbiddenException$\"",
      "exit": 1,
      "last_line": "Tests:       1 failed, 30 skipped, 31 total",
      "assertion": "Received promise resolved instead of rejected",
      "location": "at Object.<anonymous> (medical-records/medical-records.controller.spec.ts:421:15)",
      "log": "/Users/milton/.hermes/cache/scratch/g11-p3b.DnhCfg/mutation-4-wrong-return.log"
    },
    "restored": {
      "command": "cd \"/Users/milton/.hermes/cache/scratch/g11-p3b.DnhCfg/mutations-NMkAql/backend\" && nice -n 10 \"/opt/homebrew/Cellar/node/26.14.0_2/bin/node\" \"/Users/milton/Projects/BrightPath-runtime/work/w-g11-p3b-1222/node_modules/.pnpm/jest@30.5.2_@types+node@25.9.9_babel-plugin-macros@3.1.0_ts-node@10.9.2_@swc+core@1.16.18_@sw_z2jyg7gvmvdued7gk2bj53juza/node_modules/jest/bin/jest.js\" \"--runTestsByPath\" \"src/medical-records/medical-records.controller.spec.ts\" \"--maxWorkers=2\" \"--colors=false\" \"--testNamePattern\" \"^MedicalRecordsController missing or falsy identity is refused before any read, write or audit remove — user absent → ForbiddenException$\"",
      "exit": 0,
      "last_line": "Tests:       30 skipped, 1 passed, 31 total",
      "log": "/Users/milton/.hermes/cache/scratch/g11-p3b.DnhCfg/mutation-4-restored.log"
    },
    "source_binding": {
      "tested_path": "/Users/milton/.hermes/cache/scratch/g11-p3b.DnhCfg/mutations-NMkAql/backend/src/medical-records/medical-records.controller.spec.ts",
      "tested_sha256": "ccaba38af5f816bbb6e7bf3143f45b1ada8a4378c9c13bf6455378d99b9363e6",
      "current_sha256": "ccaba38af5f816bbb6e7bf3143f45b1ada8a4378c9c13bf6455378d99b9363e6",
      "identical_bytes": true,
      "identical_AST": true,
      "production_sha256": "0d46e13f3c865b770ea87e7e4d9efd98b2bb2e52500849cd6f1885cd40222643"
    },
    "failure_excerpt": [
      "Received promise resolved instead of rejected",
      "at Object.<anonymous> (medical-records/medical-records.controller.spec.ts:421:15)",
      "Tests:       1 failed, 30 skipped, 31 total"
    ]
  },
  {
    "sample": 5,
    "file": "backend/src/medical-records/medical-records.controller.spec.ts",
    "old_line": 447,
    "old_title": "remove — falsy tenant/sub",
    "target_line": 426,
    "title": "MedicalRecordsController missing or falsy identity is refused before any read, write or audit remove — falsy tenant/sub → ForbiddenException",
    "production": "backend/src/medical-records/medical-records.controller.ts",
    "method": "remove",
    "replacement": "return Promise.resolve({ wrong: true });",
    "mutation": {
      "command": "cd \"/Users/milton/.hermes/cache/scratch/g11-p3b.DnhCfg/mutations-NMkAql/backend\" && nice -n 10 \"/opt/homebrew/Cellar/node/26.14.0_2/bin/node\" \"/Users/milton/Projects/BrightPath-runtime/work/w-g11-p3b-1222/node_modules/.pnpm/jest@30.5.2_@types+node@25.9.9_babel-plugin-macros@3.1.0_ts-node@10.9.2_@swc+core@1.16.18_@sw_z2jyg7gvmvdued7gk2bj53juza/node_modules/jest/bin/jest.js\" \"--runTestsByPath\" \"src/medical-records/medical-records.controller.spec.ts\" \"--maxWorkers=2\" \"--colors=false\" \"--testNamePattern\" \"^MedicalRecordsController missing or falsy identity is refused before any read, write or audit remove — falsy tenant/sub → ForbiddenException$\"",
      "exit": 1,
      "last_line": "Tests:       1 failed, 30 skipped, 31 total",
      "assertion": "Received promise resolved instead of rejected",
      "location": "at Object.<anonymous> (medical-records/medical-records.controller.spec.ts:427:15)",
      "log": "/Users/milton/.hermes/cache/scratch/g11-p3b.DnhCfg/mutation-5-wrong-return.log"
    },
    "restored": {
      "command": "cd \"/Users/milton/.hermes/cache/scratch/g11-p3b.DnhCfg/mutations-NMkAql/backend\" && nice -n 10 \"/opt/homebrew/Cellar/node/26.14.0_2/bin/node\" \"/Users/milton/Projects/BrightPath-runtime/work/w-g11-p3b-1222/node_modules/.pnpm/jest@30.5.2_@types+node@25.9.9_babel-plugin-macros@3.1.0_ts-node@10.9.2_@swc+core@1.16.18_@sw_z2jyg7gvmvdued7gk2bj53juza/node_modules/jest/bin/jest.js\" \"--runTestsByPath\" \"src/medical-records/medical-records.controller.spec.ts\" \"--maxWorkers=2\" \"--colors=false\" \"--testNamePattern\" \"^MedicalRecordsController missing or falsy identity is refused before any read, write or audit remove — falsy tenant/sub → ForbiddenException$\"",
      "exit": 0,
      "last_line": "Tests:       30 skipped, 1 passed, 31 total",
      "log": "/Users/milton/.hermes/cache/scratch/g11-p3b.DnhCfg/mutation-5-restored.log"
    },
    "source_binding": {
      "tested_path": "/Users/milton/.hermes/cache/scratch/g11-p3b.DnhCfg/mutations-NMkAql/backend/src/medical-records/medical-records.controller.spec.ts",
      "tested_sha256": "ccaba38af5f816bbb6e7bf3143f45b1ada8a4378c9c13bf6455378d99b9363e6",
      "current_sha256": "ccaba38af5f816bbb6e7bf3143f45b1ada8a4378c9c13bf6455378d99b9363e6",
      "identical_bytes": true,
      "identical_AST": true,
      "production_sha256": "0d46e13f3c865b770ea87e7e4d9efd98b2bb2e52500849cd6f1885cd40222643"
    },
    "failure_excerpt": [
      "Received promise resolved instead of rejected",
      "at Object.<anonymous> (medical-records/medical-records.controller.spec.ts:427:15)",
      "Tests:       1 failed, 30 skipped, 31 total"
    ]
  },
  {
    "sample": 6,
    "file": "backend/src/staff/staff.service.spec.ts",
    "old_line": 1177,
    "old_title": "create with dateOfBirth (L97 arm0)",
    "target_line": 1204,
    "title": "StaffService create — dateOfBirth and failure mapping should convert dateOfBirth to Date when provided (L97 arm=0)",
    "production": "backend/src/staff/staff.service.ts",
    "method": "create",
    "replacement": "return Promise.resolve({ wrong: true });",
    "mutation": {
      "command": "cd \"/Users/milton/.hermes/cache/scratch/g11-p3b.DnhCfg/mutations-NMkAql/backend\" && nice -n 10 \"/opt/homebrew/Cellar/node/26.14.0_2/bin/node\" \"/Users/milton/Projects/BrightPath-runtime/work/w-g11-p3b-1222/node_modules/.pnpm/jest@30.5.2_@types+node@25.9.9_babel-plugin-macros@3.1.0_ts-node@10.9.2_@swc+core@1.16.18_@sw_z2jyg7gvmvdued7gk2bj53juza/node_modules/jest/bin/jest.js\" \"--runTestsByPath\" \"src/staff/staff.service.spec.ts\" \"--maxWorkers=2\" \"--colors=false\" \"--testNamePattern\" \"^StaffService create — dateOfBirth and failure mapping should convert dateOfBirth to Date when provided \\\\(L97 arm=0\\\\)$\"",
      "exit": 1,
      "last_line": "Tests:       1 failed, 45 skipped, 46 total",
      "assertion": "Expected: {\"data\": ObjectContaining {\"date_of_birth\": 1990-05-15T00:00:00.000Z, \"organization_id\": \"org-1\", \"tenant_id\": \"tenant-1\"}}",
      "location": "at Object.<anonymous> (staff/staff.service.spec.ts:1207:27)",
      "log": "/Users/milton/.hermes/cache/scratch/g11-p3b.DnhCfg/mutation-6-wrong-return.log"
    },
    "restored": {
      "command": "cd \"/Users/milton/.hermes/cache/scratch/g11-p3b.DnhCfg/mutations-NMkAql/backend\" && nice -n 10 \"/opt/homebrew/Cellar/node/26.14.0_2/bin/node\" \"/Users/milton/Projects/BrightPath-runtime/work/w-g11-p3b-1222/node_modules/.pnpm/jest@30.5.2_@types+node@25.9.9_babel-plugin-macros@3.1.0_ts-node@10.9.2_@swc+core@1.16.18_@sw_z2jyg7gvmvdued7gk2bj53juza/node_modules/jest/bin/jest.js\" \"--runTestsByPath\" \"src/staff/staff.service.spec.ts\" \"--maxWorkers=2\" \"--colors=false\" \"--testNamePattern\" \"^StaffService create — dateOfBirth and failure mapping should convert dateOfBirth to Date when provided \\\\(L97 arm=0\\\\)$\"",
      "exit": 0,
      "last_line": "Tests:       45 skipped, 1 passed, 46 total",
      "log": "/Users/milton/.hermes/cache/scratch/g11-p3b.DnhCfg/mutation-6-restored.log"
    },
    "source_binding": {
      "tested_path": "/Users/milton/.hermes/cache/scratch/g11-p3b.DnhCfg/mutations-NMkAql/backend/src/staff/staff.service.spec.ts",
      "tested_sha256": "7b91f7148e40ec86424478055bdea9580639aa93f68785b798ad31c806af97ef",
      "current_sha256": "7b91f7148e40ec86424478055bdea9580639aa93f68785b798ad31c806af97ef",
      "identical_bytes": true,
      "identical_AST": true,
      "production_sha256": "f178d072e33b36aff56ede0bbb139413c68400886a7f1e11cf10eafcf580238f"
    },
    "failure_excerpt": [
      "Expected: {\"data\": ObjectContaining {\"date_of_birth\": 1990-05-15T00:00:00.000Z, \"organization_id\": \"org-1\", \"tenant_id\": \"tenant-1\"}}",
      "at Object.<anonymous> (staff/staff.service.spec.ts:1207:27)",
      "Tests:       1 failed, 45 skipped, 46 total"
    ]
  },
  {
    "sample": 7,
    "file": "backend/src/staff/staff.service.spec.ts",
    "old_line": 1266,
    "old_title": "should handle string error in catch (L123)",
    "target_line": 1227,
    "title": "StaffService create — dateOfBirth and failure mapping create catches non-Error (L123 arm1)",
    "production": "backend/src/staff/staff.service.ts",
    "method": "create",
    "replacement": "return Promise.resolve({ wrong: true });",
    "mutation": {
      "command": "cd \"/Users/milton/.hermes/cache/scratch/g11-p3b.DnhCfg/mutations-NMkAql/backend\" && nice -n 10 \"/opt/homebrew/Cellar/node/26.14.0_2/bin/node\" \"/Users/milton/Projects/BrightPath-runtime/work/w-g11-p3b-1222/node_modules/.pnpm/jest@30.5.2_@types+node@25.9.9_babel-plugin-macros@3.1.0_ts-node@10.9.2_@swc+core@1.16.18_@sw_z2jyg7gvmvdued7gk2bj53juza/node_modules/jest/bin/jest.js\" \"--runTestsByPath\" \"src/staff/staff.service.spec.ts\" \"--maxWorkers=2\" \"--colors=false\" \"--testNamePattern\" \"^StaffService create — dateOfBirth and failure mapping create catches non-Error \\\\(L123 arm1\\\\)$\"",
      "exit": 1,
      "last_line": "Tests:       1 failed, 45 skipped, 46 total",
      "assertion": "Expected constructor: BackendProvisioningPending",
      "location": "at Object.<anonymous> (staff/staff.service.spec.ts:1237:23)",
      "log": "/Users/milton/.hermes/cache/scratch/g11-p3b.DnhCfg/mutation-7-wrong-return.log"
    },
    "restored": {
      "command": "cd \"/Users/milton/.hermes/cache/scratch/g11-p3b.DnhCfg/mutations-NMkAql/backend\" && nice -n 10 \"/opt/homebrew/Cellar/node/26.14.0_2/bin/node\" \"/Users/milton/Projects/BrightPath-runtime/work/w-g11-p3b-1222/node_modules/.pnpm/jest@30.5.2_@types+node@25.9.9_babel-plugin-macros@3.1.0_ts-node@10.9.2_@swc+core@1.16.18_@sw_z2jyg7gvmvdued7gk2bj53juza/node_modules/jest/bin/jest.js\" \"--runTestsByPath\" \"src/staff/staff.service.spec.ts\" \"--maxWorkers=2\" \"--colors=false\" \"--testNamePattern\" \"^StaffService create — dateOfBirth and failure mapping create catches non-Error \\\\(L123 arm1\\\\)$\"",
      "exit": 0,
      "last_line": "Tests:       45 skipped, 1 passed, 46 total",
      "log": "/Users/milton/.hermes/cache/scratch/g11-p3b.DnhCfg/mutation-7-restored.log"
    },
    "source_binding": {
      "tested_path": "/Users/milton/.hermes/cache/scratch/g11-p3b.DnhCfg/mutations-NMkAql/backend/src/staff/staff.service.spec.ts",
      "tested_sha256": "7b91f7148e40ec86424478055bdea9580639aa93f68785b798ad31c806af97ef",
      "current_sha256": "7b91f7148e40ec86424478055bdea9580639aa93f68785b798ad31c806af97ef",
      "identical_bytes": true,
      "identical_AST": true,
      "production_sha256": "f178d072e33b36aff56ede0bbb139413c68400886a7f1e11cf10eafcf580238f"
    },
    "failure_excerpt": [
      "Expected constructor: BackendProvisioningPending",
      "at Object.<anonymous> (staff/staff.service.spec.ts:1237:23)",
      "Tests:       1 failed, 45 skipped, 46 total"
    ]
  },
  {
    "sample": 8,
    "file": "backend/src/staff/staff.service.spec.ts",
    "old_line": 1301,
    "old_title": "should use provided dateOfBirth",
    "target_line": 1204,
    "title": "StaffService create — dateOfBirth and failure mapping should convert dateOfBirth to Date when provided (L97 arm=0)",
    "production": "backend/src/staff/staff.service.ts",
    "method": "create",
    "replacement": "return Promise.resolve({ wrong: true });",
    "shared_execution_sample": 6,
    "mutation": {
      "command": "cd \"/Users/milton/.hermes/cache/scratch/g11-p3b.DnhCfg/mutations-NMkAql/backend\" && nice -n 10 \"/opt/homebrew/Cellar/node/26.14.0_2/bin/node\" \"/Users/milton/Projects/BrightPath-runtime/work/w-g11-p3b-1222/node_modules/.pnpm/jest@30.5.2_@types+node@25.9.9_babel-plugin-macros@3.1.0_ts-node@10.9.2_@swc+core@1.16.18_@sw_z2jyg7gvmvdued7gk2bj53juza/node_modules/jest/bin/jest.js\" \"--runTestsByPath\" \"src/staff/staff.service.spec.ts\" \"--maxWorkers=2\" \"--colors=false\" \"--testNamePattern\" \"^StaffService create — dateOfBirth and failure mapping should convert dateOfBirth to Date when provided \\\\(L97 arm=0\\\\)$\"",
      "exit": 1,
      "last_line": "Tests:       1 failed, 45 skipped, 46 total",
      "assertion": "Expected: {\"data\": ObjectContaining {\"date_of_birth\": 1990-05-15T00:00:00.000Z, \"organization_id\": \"org-1\", \"tenant_id\": \"tenant-1\"}}",
      "location": "at Object.<anonymous> (staff/staff.service.spec.ts:1207:27)",
      "log": "/Users/milton/.hermes/cache/scratch/g11-p3b.DnhCfg/mutation-6-wrong-return.log"
    },
    "restored": {
      "command": "cd \"/Users/milton/.hermes/cache/scratch/g11-p3b.DnhCfg/mutations-NMkAql/backend\" && nice -n 10 \"/opt/homebrew/Cellar/node/26.14.0_2/bin/node\" \"/Users/milton/Projects/BrightPath-runtime/work/w-g11-p3b-1222/node_modules/.pnpm/jest@30.5.2_@types+node@25.9.9_babel-plugin-macros@3.1.0_ts-node@10.9.2_@swc+core@1.16.18_@sw_z2jyg7gvmvdued7gk2bj53juza/node_modules/jest/bin/jest.js\" \"--runTestsByPath\" \"src/staff/staff.service.spec.ts\" \"--maxWorkers=2\" \"--colors=false\" \"--testNamePattern\" \"^StaffService create — dateOfBirth and failure mapping should convert dateOfBirth to Date when provided \\\\(L97 arm=0\\\\)$\"",
      "exit": 0,
      "last_line": "Tests:       45 skipped, 1 passed, 46 total",
      "log": "/Users/milton/.hermes/cache/scratch/g11-p3b.DnhCfg/mutation-6-restored.log"
    },
    "source_binding": {
      "tested_path": "/Users/milton/.hermes/cache/scratch/g11-p3b.DnhCfg/mutations-NMkAql/backend/src/staff/staff.service.spec.ts",
      "tested_sha256": "7b91f7148e40ec86424478055bdea9580639aa93f68785b798ad31c806af97ef",
      "current_sha256": "7b91f7148e40ec86424478055bdea9580639aa93f68785b798ad31c806af97ef",
      "identical_bytes": true,
      "identical_AST": true,
      "production_sha256": "f178d072e33b36aff56ede0bbb139413c68400886a7f1e11cf10eafcf580238f"
    },
    "failure_excerpt": [
      "Expected: {\"data\": ObjectContaining {\"date_of_birth\": 1990-05-15T00:00:00.000Z, \"organization_id\": \"org-1\", \"tenant_id\": \"tenant-1\"}}",
      "at Object.<anonymous> (staff/staff.service.spec.ts:1207:27)",
      "Tests:       1 failed, 45 skipped, 46 total"
    ]
  },
  {
    "sample": 9,
    "file": "backend/src/staff/staff.service.spec.ts",
    "old_line": 1333,
    "old_title": "should use provided dateOfBirth when truthy",
    "target_line": 1204,
    "title": "StaffService create — dateOfBirth and failure mapping should convert dateOfBirth to Date when provided (L97 arm=0)",
    "production": "backend/src/staff/staff.service.ts",
    "method": "create",
    "replacement": "return Promise.resolve({ wrong: true });",
    "shared_execution_sample": 6,
    "mutation": {
      "command": "cd \"/Users/milton/.hermes/cache/scratch/g11-p3b.DnhCfg/mutations-NMkAql/backend\" && nice -n 10 \"/opt/homebrew/Cellar/node/26.14.0_2/bin/node\" \"/Users/milton/Projects/BrightPath-runtime/work/w-g11-p3b-1222/node_modules/.pnpm/jest@30.5.2_@types+node@25.9.9_babel-plugin-macros@3.1.0_ts-node@10.9.2_@swc+core@1.16.18_@sw_z2jyg7gvmvdued7gk2bj53juza/node_modules/jest/bin/jest.js\" \"--runTestsByPath\" \"src/staff/staff.service.spec.ts\" \"--maxWorkers=2\" \"--colors=false\" \"--testNamePattern\" \"^StaffService create — dateOfBirth and failure mapping should convert dateOfBirth to Date when provided \\\\(L97 arm=0\\\\)$\"",
      "exit": 1,
      "last_line": "Tests:       1 failed, 45 skipped, 46 total",
      "assertion": "Expected: {\"data\": ObjectContaining {\"date_of_birth\": 1990-05-15T00:00:00.000Z, \"organization_id\": \"org-1\", \"tenant_id\": \"tenant-1\"}}",
      "location": "at Object.<anonymous> (staff/staff.service.spec.ts:1207:27)",
      "log": "/Users/milton/.hermes/cache/scratch/g11-p3b.DnhCfg/mutation-6-wrong-return.log"
    },
    "restored": {
      "command": "cd \"/Users/milton/.hermes/cache/scratch/g11-p3b.DnhCfg/mutations-NMkAql/backend\" && nice -n 10 \"/opt/homebrew/Cellar/node/26.14.0_2/bin/node\" \"/Users/milton/Projects/BrightPath-runtime/work/w-g11-p3b-1222/node_modules/.pnpm/jest@30.5.2_@types+node@25.9.9_babel-plugin-macros@3.1.0_ts-node@10.9.2_@swc+core@1.16.18_@sw_z2jyg7gvmvdued7gk2bj53juza/node_modules/jest/bin/jest.js\" \"--runTestsByPath\" \"src/staff/staff.service.spec.ts\" \"--maxWorkers=2\" \"--colors=false\" \"--testNamePattern\" \"^StaffService create — dateOfBirth and failure mapping should convert dateOfBirth to Date when provided \\\\(L97 arm=0\\\\)$\"",
      "exit": 0,
      "last_line": "Tests:       45 skipped, 1 passed, 46 total",
      "log": "/Users/milton/.hermes/cache/scratch/g11-p3b.DnhCfg/mutation-6-restored.log"
    },
    "source_binding": {
      "tested_path": "/Users/milton/.hermes/cache/scratch/g11-p3b.DnhCfg/mutations-NMkAql/backend/src/staff/staff.service.spec.ts",
      "tested_sha256": "7b91f7148e40ec86424478055bdea9580639aa93f68785b798ad31c806af97ef",
      "current_sha256": "7b91f7148e40ec86424478055bdea9580639aa93f68785b798ad31c806af97ef",
      "identical_bytes": true,
      "identical_AST": true,
      "production_sha256": "f178d072e33b36aff56ede0bbb139413c68400886a7f1e11cf10eafcf580238f"
    },
    "failure_excerpt": [
      "Expected: {\"data\": ObjectContaining {\"date_of_birth\": 1990-05-15T00:00:00.000Z, \"organization_id\": \"org-1\", \"tenant_id\": \"tenant-1\"}}",
      "at Object.<anonymous> (staff/staff.service.spec.ts:1207:27)",
      "Tests:       1 failed, 45 skipped, 46 total"
    ]
  },
  {
    "sample": 10,
    "file": "backend/src/timetable/timetable-entries.controller.spec.ts",
    "old_line": 294,
    "old_title": "getTeacherSchedule — falsy tenant/sub",
    "target_line": 350,
    "title": "TimetableEntriesController request with falsy tenant/sub getTeacherSchedule is refused and never reaches the service",
    "production": "backend/src/timetable/timetable-entries.controller.ts",
    "method": "getTeacherSchedule",
    "replacement": "return Promise.resolve({ wrong: true });",
    "mutation": {
      "command": "cd \"/Users/milton/.hermes/cache/scratch/g11-p3b.DnhCfg/mutations-Sx0qLr/backend\" && nice -n 10 \"/opt/homebrew/Cellar/node/26.14.0_2/bin/node\" \"/Users/milton/Projects/BrightPath-runtime/work/w-g11-p3b-1222/node_modules/.pnpm/jest@30.5.2_@types+node@25.9.9_babel-plugin-macros@3.1.0_ts-node@10.9.2_@swc+core@1.16.18_@sw_z2jyg7gvmvdued7gk2bj53juza/node_modules/jest/bin/jest.js\" \"--runTestsByPath\" \"src/timetable/timetable-entries.controller.spec.ts\" \"--maxWorkers=2\" \"--colors=false\" \"--testNamePattern\" \"^TimetableEntriesController request with falsy tenant/sub getTeacherSchedule is refused and never reaches the service$\"",
      "exit": 1,
      "last_line": "Tests:       1 failed, 34 skipped, 35 total",
      "assertion": "Received promise resolved instead of rejected",
      "location": "at timetable/timetable-entries.controller.spec.ts:354:15",
      "log": "/Users/milton/.hermes/cache/scratch/g11-p3b.DnhCfg/mutation-10-wrong-return.log"
    },
    "restored": {
      "command": "cd \"/Users/milton/.hermes/cache/scratch/g11-p3b.DnhCfg/mutations-Sx0qLr/backend\" && nice -n 10 \"/opt/homebrew/Cellar/node/26.14.0_2/bin/node\" \"/Users/milton/Projects/BrightPath-runtime/work/w-g11-p3b-1222/node_modules/.pnpm/jest@30.5.2_@types+node@25.9.9_babel-plugin-macros@3.1.0_ts-node@10.9.2_@swc+core@1.16.18_@sw_z2jyg7gvmvdued7gk2bj53juza/node_modules/jest/bin/jest.js\" \"--runTestsByPath\" \"src/timetable/timetable-entries.controller.spec.ts\" \"--maxWorkers=2\" \"--colors=false\" \"--testNamePattern\" \"^TimetableEntriesController request with falsy tenant/sub getTeacherSchedule is refused and never reaches the service$\"",
      "exit": 0,
      "last_line": "Tests:       34 skipped, 1 passed, 35 total",
      "log": "/Users/milton/.hermes/cache/scratch/g11-p3b.DnhCfg/mutation-10-restored.log"
    },
    "source_binding": {
      "tested_path": "/Users/milton/.hermes/cache/scratch/g11-p3b.DnhCfg/mutations-Sx0qLr/backend/src/timetable/timetable-entries.controller.spec.ts",
      "tested_sha256": "16af54521d1f5924b51e518073f360c70df93ab8386c13ca4c5b01db4c9423eb",
      "current_sha256": "16af54521d1f5924b51e518073f360c70df93ab8386c13ca4c5b01db4c9423eb",
      "identical_bytes": true,
      "identical_AST": true,
      "production_sha256": "e9280d91a4884f3a1f97b25c8ed3fce278d39aa045f5e7675ddc72b0a14ba60f"
    },
    "failure_excerpt": [
      "Received promise resolved instead of rejected",
      "at timetable/timetable-entries.controller.spec.ts:354:15",
      "Tests:       1 failed, 34 skipped, 35 total"
    ]
  },
  {
    "sample": 11,
    "file": "backend/src/timetable/timetable-entries.controller.spec.ts",
    "old_line": 304,
    "old_title": "getClassSchedule — falsy tenant/sub",
    "target_line": 350,
    "title": "TimetableEntriesController request with falsy tenant/sub getClassSchedule is refused and never reaches the service",
    "production": "backend/src/timetable/timetable-entries.controller.ts",
    "method": "getClassSchedule",
    "replacement": "return Promise.resolve({ wrong: true });",
    "mutation": {
      "command": "cd \"/Users/milton/.hermes/cache/scratch/g11-p3b.DnhCfg/mutations-Sx0qLr/backend\" && nice -n 10 \"/opt/homebrew/Cellar/node/26.14.0_2/bin/node\" \"/Users/milton/Projects/BrightPath-runtime/work/w-g11-p3b-1222/node_modules/.pnpm/jest@30.5.2_@types+node@25.9.9_babel-plugin-macros@3.1.0_ts-node@10.9.2_@swc+core@1.16.18_@sw_z2jyg7gvmvdued7gk2bj53juza/node_modules/jest/bin/jest.js\" \"--runTestsByPath\" \"src/timetable/timetable-entries.controller.spec.ts\" \"--maxWorkers=2\" \"--colors=false\" \"--testNamePattern\" \"^TimetableEntriesController request with falsy tenant/sub getClassSchedule is refused and never reaches the service$\"",
      "exit": 1,
      "last_line": "Tests:       1 failed, 34 skipped, 35 total",
      "assertion": "Received promise resolved instead of rejected",
      "location": "at timetable/timetable-entries.controller.spec.ts:354:15",
      "log": "/Users/milton/.hermes/cache/scratch/g11-p3b.DnhCfg/mutation-11-wrong-return.log"
    },
    "restored": {
      "command": "cd \"/Users/milton/.hermes/cache/scratch/g11-p3b.DnhCfg/mutations-Sx0qLr/backend\" && nice -n 10 \"/opt/homebrew/Cellar/node/26.14.0_2/bin/node\" \"/Users/milton/Projects/BrightPath-runtime/work/w-g11-p3b-1222/node_modules/.pnpm/jest@30.5.2_@types+node@25.9.9_babel-plugin-macros@3.1.0_ts-node@10.9.2_@swc+core@1.16.18_@sw_z2jyg7gvmvdued7gk2bj53juza/node_modules/jest/bin/jest.js\" \"--runTestsByPath\" \"src/timetable/timetable-entries.controller.spec.ts\" \"--maxWorkers=2\" \"--colors=false\" \"--testNamePattern\" \"^TimetableEntriesController request with falsy tenant/sub getClassSchedule is refused and never reaches the service$\"",
      "exit": 0,
      "last_line": "Tests:       34 skipped, 1 passed, 35 total",
      "log": "/Users/milton/.hermes/cache/scratch/g11-p3b.DnhCfg/mutation-11-restored.log"
    },
    "source_binding": {
      "tested_path": "/Users/milton/.hermes/cache/scratch/g11-p3b.DnhCfg/mutations-Sx0qLr/backend/src/timetable/timetable-entries.controller.spec.ts",
      "tested_sha256": "16af54521d1f5924b51e518073f360c70df93ab8386c13ca4c5b01db4c9423eb",
      "current_sha256": "16af54521d1f5924b51e518073f360c70df93ab8386c13ca4c5b01db4c9423eb",
      "identical_bytes": true,
      "identical_AST": true,
      "production_sha256": "e9280d91a4884f3a1f97b25c8ed3fce278d39aa045f5e7675ddc72b0a14ba60f"
    },
    "failure_excerpt": [
      "Received promise resolved instead of rejected",
      "at timetable/timetable-entries.controller.spec.ts:354:15",
      "Tests:       1 failed, 34 skipped, 35 total"
    ]
  },
  {
    "sample": 12,
    "file": "backend/src/timetable/timetable-entries.controller.spec.ts",
    "old_line": 314,
    "old_title": "checkConflict — falsy tenant/sub",
    "target_line": 350,
    "title": "TimetableEntriesController request with falsy tenant/sub checkConflict is refused and never reaches the service",
    "production": "backend/src/timetable/timetable-entries.controller.ts",
    "method": "checkConflict",
    "replacement": "return Promise.resolve({ wrong: true });",
    "mutation": {
      "command": "cd \"/Users/milton/.hermes/cache/scratch/g11-p3b.DnhCfg/mutations-Sx0qLr/backend\" && nice -n 10 \"/opt/homebrew/Cellar/node/26.14.0_2/bin/node\" \"/Users/milton/Projects/BrightPath-runtime/work/w-g11-p3b-1222/node_modules/.pnpm/jest@30.5.2_@types+node@25.9.9_babel-plugin-macros@3.1.0_ts-node@10.9.2_@swc+core@1.16.18_@sw_z2jyg7gvmvdued7gk2bj53juza/node_modules/jest/bin/jest.js\" \"--runTestsByPath\" \"src/timetable/timetable-entries.controller.spec.ts\" \"--maxWorkers=2\" \"--colors=false\" \"--testNamePattern\" \"^TimetableEntriesController request with falsy tenant/sub checkConflict is refused and never reaches the service$\"",
      "exit": 1,
      "last_line": "Tests:       1 failed, 34 skipped, 35 total",
      "assertion": "Received promise resolved instead of rejected",
      "location": "at timetable/timetable-entries.controller.spec.ts:354:15",
      "log": "/Users/milton/.hermes/cache/scratch/g11-p3b.DnhCfg/mutation-12-wrong-return.log"
    },
    "restored": {
      "command": "cd \"/Users/milton/.hermes/cache/scratch/g11-p3b.DnhCfg/mutations-Sx0qLr/backend\" && nice -n 10 \"/opt/homebrew/Cellar/node/26.14.0_2/bin/node\" \"/Users/milton/Projects/BrightPath-runtime/work/w-g11-p3b-1222/node_modules/.pnpm/jest@30.5.2_@types+node@25.9.9_babel-plugin-macros@3.1.0_ts-node@10.9.2_@swc+core@1.16.18_@sw_z2jyg7gvmvdued7gk2bj53juza/node_modules/jest/bin/jest.js\" \"--runTestsByPath\" \"src/timetable/timetable-entries.controller.spec.ts\" \"--maxWorkers=2\" \"--colors=false\" \"--testNamePattern\" \"^TimetableEntriesController request with falsy tenant/sub checkConflict is refused and never reaches the service$\"",
      "exit": 0,
      "last_line": "Tests:       34 skipped, 1 passed, 35 total",
      "log": "/Users/milton/.hermes/cache/scratch/g11-p3b.DnhCfg/mutation-12-restored.log"
    },
    "source_binding": {
      "tested_path": "/Users/milton/.hermes/cache/scratch/g11-p3b.DnhCfg/mutations-Sx0qLr/backend/src/timetable/timetable-entries.controller.spec.ts",
      "tested_sha256": "16af54521d1f5924b51e518073f360c70df93ab8386c13ca4c5b01db4c9423eb",
      "current_sha256": "16af54521d1f5924b51e518073f360c70df93ab8386c13ca4c5b01db4c9423eb",
      "identical_bytes": true,
      "identical_AST": true,
      "production_sha256": "e9280d91a4884f3a1f97b25c8ed3fce278d39aa045f5e7675ddc72b0a14ba60f"
    },
    "failure_excerpt": [
      "Received promise resolved instead of rejected",
      "at timetable/timetable-entries.controller.spec.ts:354:15",
      "Tests:       1 failed, 34 skipped, 35 total"
    ]
  },
  {
    "sample": 13,
    "file": "backend/src/timetable/timetable-entries.controller.spec.ts",
    "old_line": 325,
    "old_title": "checkSlotConflicts — falsy tenant/sub",
    "target_line": 350,
    "title": "TimetableEntriesController request with falsy tenant/sub checkSlotConflicts is refused and never reaches the service",
    "production": "backend/src/timetable/timetable-entries.controller.ts",
    "method": "checkSlotConflicts",
    "replacement": "return Promise.resolve({ wrong: true });",
    "mutation": {
      "command": "cd \"/Users/milton/.hermes/cache/scratch/g11-p3b.DnhCfg/mutations-Sx0qLr/backend\" && nice -n 10 \"/opt/homebrew/Cellar/node/26.14.0_2/bin/node\" \"/Users/milton/Projects/BrightPath-runtime/work/w-g11-p3b-1222/node_modules/.pnpm/jest@30.5.2_@types+node@25.9.9_babel-plugin-macros@3.1.0_ts-node@10.9.2_@swc+core@1.16.18_@sw_z2jyg7gvmvdued7gk2bj53juza/node_modules/jest/bin/jest.js\" \"--runTestsByPath\" \"src/timetable/timetable-entries.controller.spec.ts\" \"--maxWorkers=2\" \"--colors=false\" \"--testNamePattern\" \"^TimetableEntriesController request with falsy tenant/sub checkSlotConflicts is refused and never reaches the service$\"",
      "exit": 1,
      "last_line": "Tests:       1 failed, 34 skipped, 35 total",
      "assertion": "Received promise resolved instead of rejected",
      "location": "at timetable/timetable-entries.controller.spec.ts:354:15",
      "log": "/Users/milton/.hermes/cache/scratch/g11-p3b.DnhCfg/mutation-13-wrong-return.log"
    },
    "restored": {
      "command": "cd \"/Users/milton/.hermes/cache/scratch/g11-p3b.DnhCfg/mutations-Sx0qLr/backend\" && nice -n 10 \"/opt/homebrew/Cellar/node/26.14.0_2/bin/node\" \"/Users/milton/Projects/BrightPath-runtime/work/w-g11-p3b-1222/node_modules/.pnpm/jest@30.5.2_@types+node@25.9.9_babel-plugin-macros@3.1.0_ts-node@10.9.2_@swc+core@1.16.18_@sw_z2jyg7gvmvdued7gk2bj53juza/node_modules/jest/bin/jest.js\" \"--runTestsByPath\" \"src/timetable/timetable-entries.controller.spec.ts\" \"--maxWorkers=2\" \"--colors=false\" \"--testNamePattern\" \"^TimetableEntriesController request with falsy tenant/sub checkSlotConflicts is refused and never reaches the service$\"",
      "exit": 0,
      "last_line": "Tests:       34 skipped, 1 passed, 35 total",
      "log": "/Users/milton/.hermes/cache/scratch/g11-p3b.DnhCfg/mutation-13-restored.log"
    },
    "source_binding": {
      "tested_path": "/Users/milton/.hermes/cache/scratch/g11-p3b.DnhCfg/mutations-Sx0qLr/backend/src/timetable/timetable-entries.controller.spec.ts",
      "tested_sha256": "16af54521d1f5924b51e518073f360c70df93ab8386c13ca4c5b01db4c9423eb",
      "current_sha256": "16af54521d1f5924b51e518073f360c70df93ab8386c13ca4c5b01db4c9423eb",
      "identical_bytes": true,
      "identical_AST": true,
      "production_sha256": "e9280d91a4884f3a1f97b25c8ed3fce278d39aa045f5e7675ddc72b0a14ba60f"
    },
    "failure_excerpt": [
      "Received promise resolved instead of rejected",
      "at timetable/timetable-entries.controller.spec.ts:354:15",
      "Tests:       1 failed, 34 skipped, 35 total"
    ]
  },
  {
    "sample": 14,
    "file": "backend/src/timetable/timetable-entries.controller.spec.ts",
    "old_line": 336,
    "old_title": "getAvailableSlots — falsy tenant/sub",
    "target_line": 350,
    "title": "TimetableEntriesController request with falsy tenant/sub getAvailableSlots is refused and never reaches the service",
    "production": "backend/src/timetable/timetable-entries.controller.ts",
    "method": "getAvailableSlots",
    "replacement": "return Promise.resolve({ wrong: true });",
    "mutation": {
      "command": "cd \"/Users/milton/.hermes/cache/scratch/g11-p3b.DnhCfg/mutations-Sx0qLr/backend\" && nice -n 10 \"/opt/homebrew/Cellar/node/26.14.0_2/bin/node\" \"/Users/milton/Projects/BrightPath-runtime/work/w-g11-p3b-1222/node_modules/.pnpm/jest@30.5.2_@types+node@25.9.9_babel-plugin-macros@3.1.0_ts-node@10.9.2_@swc+core@1.16.18_@sw_z2jyg7gvmvdued7gk2bj53juza/node_modules/jest/bin/jest.js\" \"--runTestsByPath\" \"src/timetable/timetable-entries.controller.spec.ts\" \"--maxWorkers=2\" \"--colors=false\" \"--testNamePattern\" \"^TimetableEntriesController request with falsy tenant/sub getAvailableSlots is refused and never reaches the service$\"",
      "exit": 1,
      "last_line": "Tests:       1 failed, 34 skipped, 35 total",
      "assertion": "Received promise resolved instead of rejected",
      "location": "at timetable/timetable-entries.controller.spec.ts:354:15",
      "log": "/Users/milton/.hermes/cache/scratch/g11-p3b.DnhCfg/mutation-14-wrong-return.log"
    },
    "restored": {
      "command": "cd \"/Users/milton/.hermes/cache/scratch/g11-p3b.DnhCfg/mutations-Sx0qLr/backend\" && nice -n 10 \"/opt/homebrew/Cellar/node/26.14.0_2/bin/node\" \"/Users/milton/Projects/BrightPath-runtime/work/w-g11-p3b-1222/node_modules/.pnpm/jest@30.5.2_@types+node@25.9.9_babel-plugin-macros@3.1.0_ts-node@10.9.2_@swc+core@1.16.18_@sw_z2jyg7gvmvdued7gk2bj53juza/node_modules/jest/bin/jest.js\" \"--runTestsByPath\" \"src/timetable/timetable-entries.controller.spec.ts\" \"--maxWorkers=2\" \"--colors=false\" \"--testNamePattern\" \"^TimetableEntriesController request with falsy tenant/sub getAvailableSlots is refused and never reaches the service$\"",
      "exit": 0,
      "last_line": "Tests:       34 skipped, 1 passed, 35 total",
      "log": "/Users/milton/.hermes/cache/scratch/g11-p3b.DnhCfg/mutation-14-restored.log"
    },
    "source_binding": {
      "tested_path": "/Users/milton/.hermes/cache/scratch/g11-p3b.DnhCfg/mutations-Sx0qLr/backend/src/timetable/timetable-entries.controller.spec.ts",
      "tested_sha256": "16af54521d1f5924b51e518073f360c70df93ab8386c13ca4c5b01db4c9423eb",
      "current_sha256": "16af54521d1f5924b51e518073f360c70df93ab8386c13ca4c5b01db4c9423eb",
      "identical_bytes": true,
      "identical_AST": true,
      "production_sha256": "e9280d91a4884f3a1f97b25c8ed3fce278d39aa045f5e7675ddc72b0a14ba60f"
    },
    "failure_excerpt": [
      "Received promise resolved instead of rejected",
      "at timetable/timetable-entries.controller.spec.ts:354:15",
      "Tests:       1 failed, 34 skipped, 35 total"
    ]
  },
  {
    "sample": 15,
    "file": "backend/src/institution/services/primary.service.spec.ts",
    "old_line": 791,
    "old_title": "should use studentId in where clause when provided",
    "target_line": 746,
    "title": "PrimaryService getProgress — studentId provided getProgress with a studentId reads that student progress inside the caller tenant",
    "production": "backend/src/institution/services/primary.service.ts",
    "method": "getProgress",
    "replacement": "return Promise.resolve({ wrong: true });",
    "mutation": {
      "command": "cd \"/Users/milton/.hermes/cache/scratch/g11-p3b.DnhCfg/mutations-Sx0qLr/backend\" && nice -n 10 \"/opt/homebrew/Cellar/node/26.14.0_2/bin/node\" \"/Users/milton/Projects/BrightPath-runtime/work/w-g11-p3b-1222/node_modules/.pnpm/jest@30.5.2_@types+node@25.9.9_babel-plugin-macros@3.1.0_ts-node@10.9.2_@swc+core@1.16.18_@sw_z2jyg7gvmvdued7gk2bj53juza/node_modules/jest/bin/jest.js\" \"--runTestsByPath\" \"src/institution/services/primary.service.spec.ts\" \"--maxWorkers=2\" \"--colors=false\" \"--testNamePattern\" \"^PrimaryService getProgress — studentId provided getProgress with a studentId reads that student progress inside the caller tenant$\"",
      "exit": 1,
      "last_line": "Tests:       1 failed, 39 skipped, 40 total",
      "assertion": "Expected: []",
      "location": "at Object.<anonymous> (institution/services/primary.service.spec.ts:756:22)",
      "log": "/Users/milton/.hermes/cache/scratch/g11-p3b.DnhCfg/mutation-15-wrong-return.log"
    },
    "restored": {
      "command": "cd \"/Users/milton/.hermes/cache/scratch/g11-p3b.DnhCfg/mutations-Sx0qLr/backend\" && nice -n 10 \"/opt/homebrew/Cellar/node/26.14.0_2/bin/node\" \"/Users/milton/Projects/BrightPath-runtime/work/w-g11-p3b-1222/node_modules/.pnpm/jest@30.5.2_@types+node@25.9.9_babel-plugin-macros@3.1.0_ts-node@10.9.2_@swc+core@1.16.18_@sw_z2jyg7gvmvdued7gk2bj53juza/node_modules/jest/bin/jest.js\" \"--runTestsByPath\" \"src/institution/services/primary.service.spec.ts\" \"--maxWorkers=2\" \"--colors=false\" \"--testNamePattern\" \"^PrimaryService getProgress — studentId provided getProgress with a studentId reads that student progress inside the caller tenant$\"",
      "exit": 0,
      "last_line": "Tests:       39 skipped, 1 passed, 40 total",
      "log": "/Users/milton/.hermes/cache/scratch/g11-p3b.DnhCfg/mutation-15-restored.log"
    },
    "source_binding": {
      "tested_path": "/Users/milton/.hermes/cache/scratch/g11-p3b.DnhCfg/mutations-Sx0qLr/backend/src/institution/services/primary.service.spec.ts",
      "tested_sha256": "7c8b4d7a58c7fc86c13962cb4d17848146c8f1f9e0753a74b2870f3bad733d00",
      "current_sha256": "7c8b4d7a58c7fc86c13962cb4d17848146c8f1f9e0753a74b2870f3bad733d00",
      "identical_bytes": true,
      "identical_AST": true,
      "production_sha256": "d9d0d31ae27db804f35f404e85343010e09c665d9d0c7d2853bc1e3c8b7d4945"
    },
    "failure_excerpt": [
      "Expected: []",
      "at Object.<anonymous> (institution/services/primary.service.spec.ts:756:22)",
      "Tests:       1 failed, 39 skipped, 40 total"
    ]
  },
  {
    "sample": 16,
    "file": "backend/src/boarding/boarding.service.spec.ts",
    "old_line": 1575,
    "old_title": "allocateBed with room.capacity=null (L169 ?? arm)",
    "target_line": 1624,
    "title": "BoardingService allocateBed — room at full capacity should throw when room is at capacity with null capacity (L169)",
    "production": "backend/src/boarding/boarding.service.ts",
    "method": "allocateBed",
    "replacement": "return Promise.resolve({ wrong: true });",
    "mutation": {
      "command": "cd \"/Users/milton/.hermes/cache/scratch/g11-p3b.DnhCfg/mutations-1bwOSm/backend\" && nice -n 10 \"/opt/homebrew/Cellar/node/26.14.0_2/bin/node\" \"/Users/milton/Projects/BrightPath-runtime/work/w-g11-p3b-1222/node_modules/.pnpm/jest@30.5.2_@types+node@25.9.9_babel-plugin-macros@3.1.0_ts-node@10.9.2_@swc+core@1.16.18_@sw_z2jyg7gvmvdued7gk2bj53juza/node_modules/jest/bin/jest.js\" \"--runTestsByPath\" \"src/boarding/boarding.service.spec.ts\" \"--maxWorkers=2\" \"--colors=false\" \"--testNamePattern\" \"^BoardingService allocateBed — room at full capacity should throw when room is at capacity with null capacity \\\\(L169\\\\)$\"",
      "exit": 1,
      "last_line": "Tests:       1 failed, 77 skipped, 78 total",
      "assertion": "Received promise resolved instead of rejected",
      "location": "at Object.<anonymous> (boarding/boarding.service.spec.ts:1659:13)",
      "log": "/Users/milton/.hermes/cache/scratch/g11-p3b.DnhCfg/mutation-16-wrong-return.log"
    },
    "restored": {
      "command": "cd \"/Users/milton/.hermes/cache/scratch/g11-p3b.DnhCfg/mutations-1bwOSm/backend\" && nice -n 10 \"/opt/homebrew/Cellar/node/26.14.0_2/bin/node\" \"/Users/milton/Projects/BrightPath-runtime/work/w-g11-p3b-1222/node_modules/.pnpm/jest@30.5.2_@types+node@25.9.9_babel-plugin-macros@3.1.0_ts-node@10.9.2_@swc+core@1.16.18_@sw_z2jyg7gvmvdued7gk2bj53juza/node_modules/jest/bin/jest.js\" \"--runTestsByPath\" \"src/boarding/boarding.service.spec.ts\" \"--maxWorkers=2\" \"--colors=false\" \"--testNamePattern\" \"^BoardingService allocateBed — room at full capacity should throw when room is at capacity with null capacity \\\\(L169\\\\)$\"",
      "exit": 0,
      "last_line": "Tests:       77 skipped, 1 passed, 78 total",
      "log": "/Users/milton/.hermes/cache/scratch/g11-p3b.DnhCfg/mutation-16-restored.log"
    },
    "source_binding": {
      "tested_path": "/Users/milton/.hermes/cache/scratch/g11-p3b.DnhCfg/mutations-1bwOSm/backend/src/boarding/boarding.service.spec.ts",
      "tested_sha256": "37363b9ec2b7212f242421798f80ab58c285f98a5396f5351e83d99e5cacc2a3",
      "current_sha256": "c1c68c2200f59898ce3db9ba16f1abf8b405d0ca114237868c45ff7b89970e24",
      "identical_bytes": false,
      "identical_AST": true,
      "production_sha256": "fd4a71aac157bd2222b993550089e352a788c7ed9340e5356b9c5720fe20e948"
    },
    "failure_excerpt": [
      "Received promise resolved instead of rejected",
      "at Object.<anonymous> (boarding/boarding.service.spec.ts:1659:13)",
      "Tests:       1 failed, 77 skipped, 78 total"
    ]
  },
  {
    "sample": 17,
    "file": "backend/src/boarding/boarding.service.spec.ts",
    "old_line": 1588,
    "old_title": "getLeaveRequests without date filters (L263,L264 if arm1)",
    "target_line": 632,
    "title": "BoardingService findExeatRequests should return all exeat requests for a tenant",
    "production": "backend/src/boarding/boarding.service.ts",
    "method": "findExeatRequests",
    "replacement": "return Promise.resolve({ wrong: true });",
    "mutation": {
      "command": "cd \"/Users/milton/.hermes/cache/scratch/g11-p3b.DnhCfg/mutations-1bwOSm/backend\" && nice -n 10 \"/opt/homebrew/Cellar/node/26.14.0_2/bin/node\" \"/Users/milton/Projects/BrightPath-runtime/work/w-g11-p3b-1222/node_modules/.pnpm/jest@30.5.2_@types+node@25.9.9_babel-plugin-macros@3.1.0_ts-node@10.9.2_@swc+core@1.16.18_@sw_z2jyg7gvmvdued7gk2bj53juza/node_modules/jest/bin/jest.js\" \"--runTestsByPath\" \"src/boarding/boarding.service.spec.ts\" \"--maxWorkers=2\" \"--colors=false\" \"--testNamePattern\" \"^BoardingService findExeatRequests should return all exeat requests for a tenant$\"",
      "exit": 1,
      "last_line": "Tests:       1 failed, 77 skipped, 78 total",
      "assertion": "Expected: ObjectContaining {\"where\": {\"students\": {\"deleted_at\": null, \"tenant_id\": \"tenant-1\"}, \"tenant_id\": \"tenant-1\"}}",
      "location": "at Object.<anonymous> (boarding/boarding.service.spec.ts:635:57)",
      "log": "/Users/milton/.hermes/cache/scratch/g11-p3b.DnhCfg/mutation-17-wrong-return.log"
    },
    "restored": {
      "command": "cd \"/Users/milton/.hermes/cache/scratch/g11-p3b.DnhCfg/mutations-1bwOSm/backend\" && nice -n 10 \"/opt/homebrew/Cellar/node/26.14.0_2/bin/node\" \"/Users/milton/Projects/BrightPath-runtime/work/w-g11-p3b-1222/node_modules/.pnpm/jest@30.5.2_@types+node@25.9.9_babel-plugin-macros@3.1.0_ts-node@10.9.2_@swc+core@1.16.18_@sw_z2jyg7gvmvdued7gk2bj53juza/node_modules/jest/bin/jest.js\" \"--runTestsByPath\" \"src/boarding/boarding.service.spec.ts\" \"--maxWorkers=2\" \"--colors=false\" \"--testNamePattern\" \"^BoardingService findExeatRequests should return all exeat requests for a tenant$\"",
      "exit": 0,
      "last_line": "Tests:       77 skipped, 1 passed, 78 total",
      "log": "/Users/milton/.hermes/cache/scratch/g11-p3b.DnhCfg/mutation-17-restored.log"
    },
    "source_binding": {
      "tested_path": "/Users/milton/.hermes/cache/scratch/g11-p3b.DnhCfg/mutations-1bwOSm/backend/src/boarding/boarding.service.spec.ts",
      "tested_sha256": "37363b9ec2b7212f242421798f80ab58c285f98a5396f5351e83d99e5cacc2a3",
      "current_sha256": "c1c68c2200f59898ce3db9ba16f1abf8b405d0ca114237868c45ff7b89970e24",
      "identical_bytes": false,
      "identical_AST": true,
      "production_sha256": "fd4a71aac157bd2222b993550089e352a788c7ed9340e5356b9c5720fe20e948"
    },
    "failure_excerpt": [
      "Expected: ObjectContaining {\"where\": {\"students\": {\"deleted_at\": null, \"tenant_id\": \"tenant-1\"}, \"tenant_id\": \"tenant-1\"}}",
      "at Object.<anonymous> (boarding/boarding.service.spec.ts:635:57)",
      "Tests:       1 failed, 77 skipped, 78 total"
    ]
  },
  {
    "sample": 18,
    "file": "backend/src/boarding/boarding.service.spec.ts",
    "old_line": 1600,
    "old_title": "getExeatRequests without dates (L263,L264)",
    "target_line": 632,
    "title": "BoardingService findExeatRequests should return all exeat requests for a tenant",
    "production": "backend/src/boarding/boarding.service.ts",
    "method": "findExeatRequests",
    "replacement": "return Promise.resolve({ wrong: true });",
    "shared_execution_sample": 17,
    "mutation": {
      "command": "cd \"/Users/milton/.hermes/cache/scratch/g11-p3b.DnhCfg/mutations-1bwOSm/backend\" && nice -n 10 \"/opt/homebrew/Cellar/node/26.14.0_2/bin/node\" \"/Users/milton/Projects/BrightPath-runtime/work/w-g11-p3b-1222/node_modules/.pnpm/jest@30.5.2_@types+node@25.9.9_babel-plugin-macros@3.1.0_ts-node@10.9.2_@swc+core@1.16.18_@sw_z2jyg7gvmvdued7gk2bj53juza/node_modules/jest/bin/jest.js\" \"--runTestsByPath\" \"src/boarding/boarding.service.spec.ts\" \"--maxWorkers=2\" \"--colors=false\" \"--testNamePattern\" \"^BoardingService findExeatRequests should return all exeat requests for a tenant$\"",
      "exit": 1,
      "last_line": "Tests:       1 failed, 77 skipped, 78 total",
      "assertion": "Expected: ObjectContaining {\"where\": {\"students\": {\"deleted_at\": null, \"tenant_id\": \"tenant-1\"}, \"tenant_id\": \"tenant-1\"}}",
      "location": "at Object.<anonymous> (boarding/boarding.service.spec.ts:635:57)",
      "log": "/Users/milton/.hermes/cache/scratch/g11-p3b.DnhCfg/mutation-17-wrong-return.log"
    },
    "restored": {
      "command": "cd \"/Users/milton/.hermes/cache/scratch/g11-p3b.DnhCfg/mutations-1bwOSm/backend\" && nice -n 10 \"/opt/homebrew/Cellar/node/26.14.0_2/bin/node\" \"/Users/milton/Projects/BrightPath-runtime/work/w-g11-p3b-1222/node_modules/.pnpm/jest@30.5.2_@types+node@25.9.9_babel-plugin-macros@3.1.0_ts-node@10.9.2_@swc+core@1.16.18_@sw_z2jyg7gvmvdued7gk2bj53juza/node_modules/jest/bin/jest.js\" \"--runTestsByPath\" \"src/boarding/boarding.service.spec.ts\" \"--maxWorkers=2\" \"--colors=false\" \"--testNamePattern\" \"^BoardingService findExeatRequests should return all exeat requests for a tenant$\"",
      "exit": 0,
      "last_line": "Tests:       77 skipped, 1 passed, 78 total",
      "log": "/Users/milton/.hermes/cache/scratch/g11-p3b.DnhCfg/mutation-17-restored.log"
    },
    "source_binding": {
      "tested_path": "/Users/milton/.hermes/cache/scratch/g11-p3b.DnhCfg/mutations-1bwOSm/backend/src/boarding/boarding.service.spec.ts",
      "tested_sha256": "37363b9ec2b7212f242421798f80ab58c285f98a5396f5351e83d99e5cacc2a3",
      "current_sha256": "c1c68c2200f59898ce3db9ba16f1abf8b405d0ca114237868c45ff7b89970e24",
      "identical_bytes": false,
      "identical_AST": true,
      "production_sha256": "fd4a71aac157bd2222b993550089e352a788c7ed9340e5356b9c5720fe20e948"
    },
    "failure_excerpt": [
      "Expected: ObjectContaining {\"where\": {\"students\": {\"deleted_at\": null, \"tenant_id\": \"tenant-1\"}, \"tenant_id\": \"tenant-1\"}}",
      "at Object.<anonymous> (boarding/boarding.service.spec.ts:635:57)",
      "Tests:       1 failed, 77 skipped, 78 total"
    ]
  },
  {
    "sample": 19,
    "file": "backend/src/boarding/boarding.service.spec.ts",
    "old_line": 1643,
    "old_title": "should apply fromDate and toDate (L263, L264)",
    "target_line": 665,
    "title": "BoardingService findExeatRequests should filter by date range",
    "production": "backend/src/boarding/boarding.service.ts",
    "method": "findExeatRequests",
    "replacement": "return Promise.resolve({ wrong: true });",
    "mutation": {
      "command": "cd \"/Users/milton/.hermes/cache/scratch/g11-p3b.DnhCfg/mutations-1bwOSm/backend\" && nice -n 10 \"/opt/homebrew/Cellar/node/26.14.0_2/bin/node\" \"/Users/milton/Projects/BrightPath-runtime/work/w-g11-p3b-1222/node_modules/.pnpm/jest@30.5.2_@types+node@25.9.9_babel-plugin-macros@3.1.0_ts-node@10.9.2_@swc+core@1.16.18_@sw_z2jyg7gvmvdued7gk2bj53juza/node_modules/jest/bin/jest.js\" \"--runTestsByPath\" \"src/boarding/boarding.service.spec.ts\" \"--maxWorkers=2\" \"--colors=false\" \"--testNamePattern\" \"^BoardingService findExeatRequests should filter by date range$\"",
      "exit": 1,
      "last_line": "Tests:       1 failed, 77 skipped, 78 total",
      "assertion": "Expected: ObjectContaining {\"where\": ObjectContaining {\"leave_start\": {\"gte\": 2025-01-01T00:00:00.000Z, \"lte\": 2025-12-31T00:00:00.000Z}}}",
      "location": "at Object.<anonymous> (boarding/boarding.service.spec.ts:670:57)",
      "log": "/Users/milton/.hermes/cache/scratch/g11-p3b.DnhCfg/mutation-19-wrong-return.log"
    },
    "restored": {
      "command": "cd \"/Users/milton/.hermes/cache/scratch/g11-p3b.DnhCfg/mutations-1bwOSm/backend\" && nice -n 10 \"/opt/homebrew/Cellar/node/26.14.0_2/bin/node\" \"/Users/milton/Projects/BrightPath-runtime/work/w-g11-p3b-1222/node_modules/.pnpm/jest@30.5.2_@types+node@25.9.9_babel-plugin-macros@3.1.0_ts-node@10.9.2_@swc+core@1.16.18_@sw_z2jyg7gvmvdued7gk2bj53juza/node_modules/jest/bin/jest.js\" \"--runTestsByPath\" \"src/boarding/boarding.service.spec.ts\" \"--maxWorkers=2\" \"--colors=false\" \"--testNamePattern\" \"^BoardingService findExeatRequests should filter by date range$\"",
      "exit": 0,
      "last_line": "Tests:       77 skipped, 1 passed, 78 total",
      "log": "/Users/milton/.hermes/cache/scratch/g11-p3b.DnhCfg/mutation-19-restored.log"
    },
    "source_binding": {
      "tested_path": "/Users/milton/.hermes/cache/scratch/g11-p3b.DnhCfg/mutations-1bwOSm/backend/src/boarding/boarding.service.spec.ts",
      "tested_sha256": "37363b9ec2b7212f242421798f80ab58c285f98a5396f5351e83d99e5cacc2a3",
      "current_sha256": "c1c68c2200f59898ce3db9ba16f1abf8b405d0ca114237868c45ff7b89970e24",
      "identical_bytes": false,
      "identical_AST": true,
      "production_sha256": "fd4a71aac157bd2222b993550089e352a788c7ed9340e5356b9c5720fe20e948"
    },
    "failure_excerpt": [
      "Expected: ObjectContaining {\"where\": ObjectContaining {\"leave_start\": {\"gte\": 2025-01-01T00:00:00.000Z, \"lte\": 2025-12-31T00:00:00.000Z}}}",
      "at Object.<anonymous> (boarding/boarding.service.spec.ts:670:57)",
      "Tests:       1 failed, 77 skipped, 78 total"
    ]
  },
  {
    "sample": 20,
    "file": "backend/src/boarding/boarding.service.spec.ts",
    "old_line": 1658,
    "old_title": "should treat null capacity as 0 via ?? fallback",
    "target_line": 1624,
    "title": "BoardingService allocateBed — room at full capacity should throw when room is at capacity with null capacity (L169)",
    "production": "backend/src/boarding/boarding.service.ts",
    "method": "allocateBed",
    "replacement": "return Promise.resolve({ wrong: true });",
    "shared_execution_sample": 16,
    "mutation": {
      "command": "cd \"/Users/milton/.hermes/cache/scratch/g11-p3b.DnhCfg/mutations-1bwOSm/backend\" && nice -n 10 \"/opt/homebrew/Cellar/node/26.14.0_2/bin/node\" \"/Users/milton/Projects/BrightPath-runtime/work/w-g11-p3b-1222/node_modules/.pnpm/jest@30.5.2_@types+node@25.9.9_babel-plugin-macros@3.1.0_ts-node@10.9.2_@swc+core@1.16.18_@sw_z2jyg7gvmvdued7gk2bj53juza/node_modules/jest/bin/jest.js\" \"--runTestsByPath\" \"src/boarding/boarding.service.spec.ts\" \"--maxWorkers=2\" \"--colors=false\" \"--testNamePattern\" \"^BoardingService allocateBed — room at full capacity should throw when room is at capacity with null capacity \\\\(L169\\\\)$\"",
      "exit": 1,
      "last_line": "Tests:       1 failed, 77 skipped, 78 total",
      "assertion": "Received promise resolved instead of rejected",
      "location": "at Object.<anonymous> (boarding/boarding.service.spec.ts:1659:13)",
      "log": "/Users/milton/.hermes/cache/scratch/g11-p3b.DnhCfg/mutation-16-wrong-return.log"
    },
    "restored": {
      "command": "cd \"/Users/milton/.hermes/cache/scratch/g11-p3b.DnhCfg/mutations-1bwOSm/backend\" && nice -n 10 \"/opt/homebrew/Cellar/node/26.14.0_2/bin/node\" \"/Users/milton/Projects/BrightPath-runtime/work/w-g11-p3b-1222/node_modules/.pnpm/jest@30.5.2_@types+node@25.9.9_babel-plugin-macros@3.1.0_ts-node@10.9.2_@swc+core@1.16.18_@sw_z2jyg7gvmvdued7gk2bj53juza/node_modules/jest/bin/jest.js\" \"--runTestsByPath\" \"src/boarding/boarding.service.spec.ts\" \"--maxWorkers=2\" \"--colors=false\" \"--testNamePattern\" \"^BoardingService allocateBed — room at full capacity should throw when room is at capacity with null capacity \\\\(L169\\\\)$\"",
      "exit": 0,
      "last_line": "Tests:       77 skipped, 1 passed, 78 total",
      "log": "/Users/milton/.hermes/cache/scratch/g11-p3b.DnhCfg/mutation-16-restored.log"
    },
    "source_binding": {
      "tested_path": "/Users/milton/.hermes/cache/scratch/g11-p3b.DnhCfg/mutations-1bwOSm/backend/src/boarding/boarding.service.spec.ts",
      "tested_sha256": "37363b9ec2b7212f242421798f80ab58c285f98a5396f5351e83d99e5cacc2a3",
      "current_sha256": "c1c68c2200f59898ce3db9ba16f1abf8b405d0ca114237868c45ff7b89970e24",
      "identical_bytes": false,
      "identical_AST": true,
      "production_sha256": "fd4a71aac157bd2222b993550089e352a788c7ed9340e5356b9c5720fe20e948"
    },
    "failure_excerpt": [
      "Received promise resolved instead of rejected",
      "at Object.<anonymous> (boarding/boarding.service.spec.ts:1659:13)",
      "Tests:       1 failed, 77 skipped, 78 total"
    ]
  }
]

## Files left



## Follow-ups / unrun

{
  "follow_ups": [],
  "unrun": [
    "Full-module *.spec.ts AND *.repo-contract.test.ts coverage selectors (single-spec-only task scope); paired diagnostics do not establish module or backend coverage gates.",
    "Canonical whole-backend Docker/PostgreSQL suite and whole CI: not permitted in this bounded task.",
    "Hosted provider, HTTP/live system and migration replays: no application source or persistence writes changed.",
    "Live Gate [11] MIN_BLOCKS=2075 acceptance: detector remains 175 and no floor decision is made here."
  ]
}

## LESSONS

Terminal TMPDIR resolved to the macOS system temporary directory, unlike the runtime description. | Moved the two owned inventory artifacts into the Hermes scratch directory and removed the empty old directory. | Terminal initialization does not export the documented TMPDIR. | Explicit export TMPDIR=/Users/milton/.hermes/cache/scratch; use absolute scratch outputs. | G11_SCRATCH /Users/milton/.hermes/cache/scratch/g11-p3b.DnhCfg

File-tool pagination truncated long JSON source strings, causing JSONDecodeError. | Encode multiline source as arrays before reading the scratch inventory; reject truncated_lines and use next_offset. | read_file truncates long individual lines. | fullread refuses truncated_lines; JSON parse succeeds only for complete source arrays. | read inventory backend/src/finance/payments.service.spec.ts 16

ESLint reported three Prettier line-wrap errors in restored invoice tests. | Applied the reported wrapping without changing assertions. | New multiline calls were authored without package formatting validation. | Per-package ESLint on each changed spec before its file-boundary commit. | G11_ESLINT invoices.service.spec.ts PASS

Commit fe0422de71 accidentally says 60 role tests; this session actually ran 55. | The result JSON records the genuine Tests:       55 passed, 55 total; this explicit correction does not rewrite history. | A commit message count was hard-coded before examining its completed test output. | Subsequent commit messages omit numeric claims unless derived from the executed result. | Tests:       55 passed, 55 total

Scratch export omitted backend/test/request-fixture.ts; the selected timetable test did not load. | Include backend/test in the clean scratch export and resume only failed/unrun executions, retaining completed proofs. | mutate.mjs originally archived only backend/test/support. | Export admission requires package, tsconfig, replay setup and request fixture before Jest; selftest rejects a missing request fixture and unsafe paths. | G11_EXPORT_SELFTEST PASS complete export admitted; missing request fixture, environment and traversal refused

The folded boarding null-capacity target passed in a full file but failed restored in isolation with NotFoundException. | Supply its own student, academic year, existing-allocation and lock-row fixtures; retain typed refusal and add exact message/no-write assertions. | backend/src/boarding/boarding.service.spec.ts beforeEach uses clearAllMocks, which preserves earlier mock implementations. | Anchored single-case wrong-return mutation fails; restored isolated case passes. Full-file diagnostic passes with unchanged test count and higher statement coverage. | Tests:       77 skipped, 1 passed, 78 total

Resumed duplicate folded records initially pointed to each other instead of the actual first execution. | Canonicalize execution sample from the actual mutation log and retain only the first cached execution per identity. | mutate.mjs cache population overwrote original entries with shared records. | canonicalRow checks log identity; positive duplicate maps to execution six and a missing log is refused. | G11_SHARED_SELFTEST PASS duplicate declarations retain their actual execution sample; missing execution log refused

The final boarding formatting check changed line wrapping after its successful behavioural proof. | Apply Prettier wrapping; preserve actual tested-source SHA/line instead of relabeling its historical stack line as current. | Per-package lint and proof ran independently before final format was settled. | verify-proofs.mjs compares current/tested TypeScript AST, rejects wrong literals, and proves disabling the comparison breaks the negative test. | G11_AST_SELFTEST PASS formatting-only accepted; wrong literal rejected; disabled AST check fails its negative test

Full-package lint:ci exceeded the initial 600-second foreground tool timeout. | A tracked longer-timeout standalone retry completed with exit zero; every changed-file ESLint selection also passed. | Whole-package lint scans the complete backend rather than this six-spec change. | Use its own process and genuine exit/result; do not substitute targeted lint as a full-package pass. | G11_LINT_CI PASS

The receipt validator initially assumed every replacement test lived in the same source file. | Follow target.file for existing assessment calendar-date witnesses rather than looking for them in assessments.service.spec.ts. | validate-ledger.mjs compared every target to its assigned-file inventory, ignoring cross-file target metadata. | Resolve an external named target in its actual TypeScript source; valid title/line passes, wrong title/line fails, and disabling this guard fails the negative check. | G11_TARGET_SELFTEST PASS source-file target accepted; wrong title/line refused; disabled target guard fails its negative test


## Scope and completion notes

DELETED WITHOUT REASON counts the nine historical missing declarations discovered during the audit. All nine have a named restored target; none remain unresolved. Ten runtime cases repair them because one restored declaration is parameterized over null and zero.

Six paired single-spec diagnostics, not full-module coverage. The bounded task requires single-spec runs, and no non-test source changes. Whole-module *.spec.ts plus *.repo-contract.test.ts and canonical whole-backend coverage remain unrun; no 99/99/99/81 or full module claim.

{
  "assigned_suites_passed": 20,
  "runtime_tests_passed": 1555,
  "distinct_mutation_failures": 16,
  "distinct_restored_passes": 16,
  "unresolved_declarations": 0
}

No application source or production system was changed. Gate [11] floor remains owner-controlled; DONE means this twenty-file declaration audit and repair, not a whole-backend, graph-admission, release or live-system approval.
