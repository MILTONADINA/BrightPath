# Gate [11] removed-declaration ledger — partition 2

Status: PARTIAL. Stopped at a file boundary after the first six assigned files. The remaining 39 are explicitly UNREVIEWED; this does not settle the 45-file partition or the floor decision.

Base: 6743a871c1499c1cf7385fac111bff9083cc9f2e. Launch head: 0ff3060c915a2bd9f4fa8607d38c026a0973b78b. Round-1 evidence is untouched.

## Reviewed totals

Among 113 gone original declarations in the six reviewed files: FOLDED 30; RENAMED 2; DELETED WITH REASON 55; DELETED WITHOUT REASON 26. All 26 unexplained original rows have restored assertions.

Original-row counts are not added declaration counts or runtime case counts: related originals share explicitly identified restored tests/matrix rows. The JSON inventories every declaration at base, launch and current tree for all 45 assigned files, but never credits the other 39 as reviewed.

FOLDED credits a named observable scenario and explains any repaired fixture, ignored argument or renamed receiver. It is not a proof of byte-identical input, old fixture reachability, complete return-value correctness or HTTP authorization. An old label mentioning a branch is not evidence that it exercised that branch.

The phantom receiver methods in the JSON are absent already at the original base and at launch. Their old blocks only invoked missing properties, sometimes with optional chaining; no product retirement commit is invented. Each deletion still names a concrete current test for the intended live API, and the audit executable independently verifies method absence at both refs.

## Files in assigned order

| File | Base → launch → after declarations | Retained unchanged / rewritten at launch | Gone | Review |
| --- | ---: | ---: | ---: | --- |
| backend/src/financial/financial.service.spec.ts | 106 → 82 → 86 | 75 / 7 | 24 | DONE |
| backend/src/platform/platform.service.spec.ts | 104 → 83 → 86 | 75 / 8 | 21 | DONE |
| backend/src/communication/sms/sms.service.spec.ts | 54 → 37 → 38 | 35 / 0 | 19 | DONE |
| backend/src/organization/organization.service.spec.ts | 75 → 58 → 61 | 55 / 1 | 19 | DONE |
| backend/src/entitlements/entitlements.service.spec.ts | 45 → 30 → 35 | 29 / 0 | 16 | DONE |
| backend/src/assignments/assignments-admin.controller.spec.ts | 24 → 12 → 12 | 10 / 0 | 14 | DONE |
| backend/src/security/security.service.spec.ts | 85 → 73 → 73 | 69 / 0 | 16 | UNREVIEWED |
| backend/src/grades/grades.service.spec.ts | 232 → 222 → 222 | 207 / 15 | 10 | UNREVIEWED |
| backend/src/assessments/assessments.controller.spec.ts | 27 → 18 → 18 | 14 / 0 | 13 | UNREVIEWED |
| backend/src/calendar/calendar.service.spec.ts | 47 → 38 → 38 | 35 / 0 | 12 | UNREVIEWED |
| backend/src/backup/backup.service.spec.ts | 29 → 21 → 21 | 19 / 1 | 9 | UNREVIEWED |
| backend/src/analytics/stats.service.spec.ts | 125 → 117 → 117 | 98 / 18 | 9 | UNREVIEWED |
| backend/src/files/files.service.spec.ts | 48 → 40 → 40 | 39 / 0 | 9 | UNREVIEWED |
| backend/src/messages/messages.service.spec.ts | 40 → 33 → 33 | 32 / 1 | 7 | UNREVIEWED |
| backend/src/backup/backup.controller.spec.ts | 12 → 6 → 6 | 5 / 0 | 7 | UNREVIEWED |
| backend/src/timetable/timetable-entries-crud.controller.spec.ts | 28 → 23 → 23 | 21 / 0 | 7 | UNREVIEWED |
| backend/src/queues/processors/email.processor.spec.ts | 25 → 20 → 20 | 19 / 0 | 6 | UNREVIEWED |
| backend/src/communication/messages.service.spec.ts | 45 → 40 → 40 | 36 / 0 | 9 | UNREVIEWED |
| backend/src/timetable/timetable.service.spec.ts | 85 → 80 → 80 | 75 / 2 | 8 | UNREVIEWED |
| backend/src/auth/auth.controller.spec.ts | 125 → 121 → 121 | 112 / 9 | 4 | UNREVIEWED |
| backend/src/enrollments/enrollments.controller.spec.ts | 196 → 192 → 192 | 128 / 64 | 4 | UNREVIEWED |
| backend/src/files/files.controller.spec.ts | 14 → 11 → 11 | 4 / 0 | 10 | UNREVIEWED |
| backend/src/auth/auth.module.spec.ts | 9 → 6 → 6 | 0 / 4 | 5 | UNREVIEWED |
| backend/src/academic/programs.service.spec.ts | 29 → 27 → 27 | 27 / 0 | 2 | UNREVIEWED |
| backend/src/ai/ai.service.spec.ts | 37 → 35 → 35 | 35 / 0 | 2 | UNREVIEWED |
| backend/src/auth/app-roles.spec.ts | 30 → 28 → 28 | 28 / 0 | 2 | UNREVIEWED |
| backend/src/common/interceptors/logging.interceptor.spec.ts | 16 → 14 → 14 | 14 / 0 | 2 | UNREVIEWED |
| backend/src/queues/processors/sms.processor.spec.ts | 18 → 16 → 16 | 16 / 0 | 2 | UNREVIEWED |
| backend/src/ai/ai.controller.spec.ts | 17 → 16 → 16 | 10 / 6 | 1 | UNREVIEWED |
| backend/src/analytics/analytics.controller.spec.ts | 36 → 35 → 35 | 29 / 6 | 1 | UNREVIEWED |
| backend/src/auth/supabase.strategy.spec.ts | 32 → 31 → 31 | 29 / 2 | 1 | UNREVIEWED |
| backend/src/boarding/boarding.controller.spec.ts | 23 → 22 → 22 | 16 / 6 | 1 | UNREVIEWED |
| backend/src/communication/announcements.service.spec.ts | 26 → 25 → 25 | 24 / 0 | 2 | UNREVIEWED |
| backend/src/departments/departments.controller.spec.ts | 27 → 26 → 26 | 14 / 12 | 1 | UNREVIEWED |
| backend/src/finance/billing.controller.spec.ts | 39 → 38 → 38 | 30 / 3 | 6 | UNREVIEWED |
| backend/src/guardians/guardians.controller.spec.ts | 66 → 65 → 65 | 26 / 39 | 1 | UNREVIEWED |
| backend/src/integrations/integrations.controller.spec.ts | 14 → 13 → 13 | 11 / 2 | 1 | UNREVIEWED |
| backend/src/notifications/notifications.service.spec.ts | 74 → 73 → 73 | 60 / 13 | 1 | UNREVIEWED |
| backend/src/organization/organization.controller.spec.ts | 20 → 19 → 19 | 15 / 0 | 5 | UNREVIEWED |
| backend/src/queues/processors/report.processor.spec.ts | 28 → 27 → 27 | 27 / 0 | 1 | UNREVIEWED |
| backend/src/settings/settings.controller.spec.ts | 104 → 103 → 103 | 53 / 50 | 1 | UNREVIEWED |
| backend/src/students/students.controller.spec.ts | 24 → 23 → 23 | 20 / 3 | 1 | UNREVIEWED |
| backend/src/transport/transport-route-stops.controller.spec.ts | 15 → 14 → 14 | 11 / 3 | 1 | UNREVIEWED |
| backend/src/transport/transport.service.spec.ts | 75 → 74 → 74 | 73 / 1 | 1 | UNREVIEWED |
| backend/src/university/university.controller.spec.ts | 216 → 215 → 215 | 99 / 116 | 1 | UNREVIEWED |

## Declaration-by-declaration dispositions

### backend/src/financial/financial.service.spec.ts

| Original line and title | At-launch disposition | Current assertion-bearing test / reason |
| --- | --- | --- |
| 243: should be defined | DELETED WITH REASON | backend/src/financial/financial.service.spec.ts:248; FinancialService > createFeeStructure > should create a fee structure with all fields. A successful fee-structure create proves construction and observable delegation; the removed assertion only tested existence. |
| 2608: createFeeStructure — branch edge cases | DELETED WITHOUT REASON → RESTORED | backend/src/financial/financial.service.spec.ts:2731; FinancialService > restores createFeeStructure without arguments as a TypeError without a fee insert. No remaining test exercised this missing-argument call. It enters the advisory-lock transaction before rejecting; the restored test does not claim zero Prisma calls. |
| 2638: Number — branch edge cases | DELETED WITH REASON | backend/src/financial/financial.service.spec.ts:248; FinancialService > createFeeStructure > should create a fee structure with all fields. Number is not a FinancialService method. The stale call only attempted a nonexistent property; the legitimate fee-structure result is asserted at the cited test. |
| 2669: getInvoiceSummary handles null status on children | DELETED WITH REASON | backend/src/financial/financial.service.spec.ts:782; FinancialService > findOneInvoice > should find a single invoice by id and tenant. getInvoiceSummary is not a FinancialService method. This stale declaration could not inspect child status; the actual invoice read is findOneInvoice. |
| 2683: checkMpesaStatus handles query failure (queryRes.ok=false) | DELETED WITH REASON | backend/src/financial/financial.service.spec.ts:2214; FinancialService > checkMpesaStatus > should return NOT_FOUND when no payment matches. The old block provided no pending-payment fixture or provider response, so its title did not demonstrate HTTP-query failure. The missing-payment result is explicitly asserted by this named test. |
| 2717: createPayment with invoice amount_paid=0 and total_amount=0 (L263 \|\| arm) | DELETED WITH REASON | backend/src/financial/financial.service.spec.ts:2774; FinancialService > financial service — null fallbacks > recordPayment handles null total_amount on invoice. createPayment is not a facade method; the real write is recordPayment. Its non-payable invoice refusal is asserted by the cited test; the removed call had no valid receiver method. |
| 2802: checkMpesaStatus with queryRes.ok=true and status changed (L542,L551,L566,L571) | FOLDED | backend/src/financial/financial.service.spec.ts:2321; FinancialService > checkMpesaStatus > with live credentials > keeps a status-only Daraja success pending for authenticated capture. Consolidated status-query success into the live-credential status-only observation test. Corrected payment identity/DTO fixtures replace stale field shapes; success must not settle money. |
| 2862: should use 0 when invoice total_amount is null (L263) | DELETED WITH REASON | backend/src/financial/financial.service.spec.ts:2919; FinancialService > recordPayment branch: total_amount is null > rejects a positive payment against a null total_amount. The stale createPayment method does not exist. The real recordPayment null-total refusal, including no insert or balance write, is asserted here. |
| 2900: should use base URL fallback when mpesaCallbackUrl is empty (L424) | DELETED WITH REASON | backend/src/financial/financial.service.spec.ts:2870; FinancialService > branch coverage — fallback arms > initiateMpesaPayment with null callbackUrl (L424 \|\| arm). Callback-host fallback is not the current contract: an absent callback destination yields MPESA_NOT_CONFIGURED without fetch/payment effects. This named test asserts that replacement contract. |
| 2950: should handle queryRes not ok (L542 falsy) | DELETED WITHOUT REASON → RESTORED | backend/src/financial/financial.service.spec.ts:2579; FinancialService > checkMpesaStatus > with live credentials > restores non-ok Daraja query responses as typed unavailability without writes. Network rejection alone did not cover an HTTP non-ok query response. |
| 2986: should skip update when newStatus same as payment.status (L551 false) | FOLDED | backend/src/financial/financial.service.spec.ts:2686; FinancialService > checkMpesaStatus > with live credentials > should return local state when payment is already completed. The already-completed short circuit is consolidated into the live-service local-state assertion; no query response should be consumed for a terminal payment. |
| 3025: should update invoice with null total_amount when payment completed (L566,L571) | DELETED WITHOUT REASON → RESTORED | backend/src/financial/financial.service.spec.ts:2615; FinancialService > checkMpesaStatus > with live credentials > restores status-only success with %s without invoice reads or writes. No retained case supplied a linked invoice with null total/paid values. Restored matrix row: null invoice total. |
| 3112: should fallback to mpesaBaseUrl/callback when mpesaCallbackUrl is empty | DELETED WITH REASON | backend/src/financial/financial.service.spec.ts:2870; FinancialService > branch coverage — fallback arms > initiateMpesaPayment with null callbackUrl (L424 \|\| arm). The old fallback-host policy is replaced by the asserted fail-closed callback configuration contract; the old invocation also used a retired argument layout. |
| 3138: should handle non-ok response from Daraja query | DELETED WITHOUT REASON → RESTORED | backend/src/financial/financial.service.spec.ts:2579; FinancialService > checkMpesaStatus > with live credentials > restores non-ok Daraja query responses as typed unavailability without writes. Restored actual HTTP-query refusal using a pending payment and two Response objects. |
| 3163: should not update when status has not changed | FOLDED | backend/src/financial/financial.service.spec.ts:2686; FinancialService > checkMpesaStatus > with live credentials > should return local state when payment is already completed. Duplicate completed-payment status case, consolidated into the named local-state assertion. |
| 3191: should handle missing invoice gracefully | DELETED WITHOUT REASON → RESTORED | backend/src/financial/financial.service.spec.ts:2615; FinancialService > checkMpesaStatus > with live credentials > restores status-only success with %s without invoice reads or writes. Restored matrix row: missing invoice. Success is an observation only; no invoice read or settlement is permitted. |
| 3224: should handle null total_amount on invoice in poll flow | DELETED WITHOUT REASON → RESTORED | backend/src/financial/financial.service.spec.ts:2615; FinancialService > checkMpesaStatus > with live credentials > restores status-only success with %s without invoice reads or writes. Restored matrix row: null invoice total. |
| 3261: should use fallback callback URL when mpesaCallbackUrl is empty | DELETED WITH REASON | backend/src/financial/financial.service.spec.ts:2870; FinancialService > branch coverage — fallback arms > initiateMpesaPayment with null callbackUrl (L424 \|\| arm). No callback URL may be invented from a provider base URL. The replacement named test asserts MPESA_NOT_CONFIGURED and no provider/payment effect. |
| 3316: should handle non-ok response from Daraja STK query | DELETED WITHOUT REASON → RESTORED | backend/src/financial/financial.service.spec.ts:2579; FinancialService > checkMpesaStatus > with live credentials > restores non-ok Daraja query responses as typed unavailability without writes. Restored HTTP non-ok query refusal, not merely the existing network-error case. |
| 3369: should skip update when status has not changed | DELETED WITHOUT REASON → RESTORED | backend/src/financial/financial.service.spec.ts:2662; FinancialService > checkMpesaStatus > with live credentials > restores an already-failed payment without contacting Daraja or writing. The retained terminal-status case covered completed, not failed. |
| 3426: should skip invoice update when invoice not found | DELETED WITHOUT REASON → RESTORED | backend/src/financial/financial.service.spec.ts:2615; FinancialService > checkMpesaStatus > with live credentials > restores status-only success with %s without invoice reads or writes. Restored matrix row: missing invoice. |
| 3487: should handle null total_amount on invoice | DELETED WITHOUT REASON → RESTORED | backend/src/financial/financial.service.spec.ts:2615; FinancialService > checkMpesaStatus > with live credentials > restores status-only success with %s without invoice reads or writes. Restored matrix row: null invoice total. |
| 3552: should update payment when Daraja returns different status | DELETED WITH REASON | backend/src/financial/financial.service.spec.ts:2214; FinancialService > checkMpesaStatus > should return NOT_FOUND when no payment matches. The old declaration mocked payments.findMany although checkMpesaStatus uses findFirst, so it did not establish a status transition. Missing-record behavior is asserted in the named test. |
| 3583: should update payment when Daraja status differs from current | DELETED WITH REASON | backend/src/financial/financial.service.spec.ts:2461; FinancialService > checkMpesaStatus > with live credentials > should mark payment as failed when ResultCode is non-zero. Neither checkTransactionStatus nor queryDarajaStatus is a FinancialService method. The actual checkMpesaStatus nonzero-provider-result transition has a result and exact CAS-write assertion in this test. |

### backend/src/platform/platform.service.spec.ts

| Original line and title | At-launch disposition | Current assertion-bearing test / reason |
| --- | --- | --- |
| 1462: should be defined | DELETED WITH REASON | backend/src/platform/platform.service.spec.ts:152; PlatformService > getPlatformStats > should return aggregate platform statistics. Existence-only assertion is subsumed by a successful aggregate call with concrete returned fields. |
| 1725: getPlatformRevenue — branch edge cases | FOLDED | backend/src/platform/platform.service.spec.ts:212; PlatformService > getPlatformRevenue > defaults to a year-to-date range when dates are absent. The argument-free revenue call is consolidated into the year-to-date result and range assertions. |
| 1731: getScheduledJobs — branch edge cases | FOLDED | backend/src/platform/platform.service.spec.ts:978; PlatformService > getScheduledJobs > should return scheduled jobs. The argument-free scheduled-jobs read now asserts the returned collection. |
| 1737: getLiveActivityFeed — branch edge cases | DELETED WITHOUT REASON → RESTORED | backend/src/platform/platform.service.spec.ts:1783; PlatformService > restores getLiveActivityFeed without arguments with a limit of 50 and an exact result. The retained successful feed test passed an explicit limit of 20 rather than exercising the missing-argument default. |
| 1743: getApiKeys — branch edge cases | FOLDED | backend/src/platform/platform.service.spec.ts:1318; PlatformService > getApiKeys > should return API keys with the secret stripped (F1010). The argument-free API-key metadata read now asserts the exact secret-free result. |
| 1749: getQuotaBreaches — branch edge cases | FOLDED | backend/src/platform/platform.service.spec.ts:1403; PlatformService > getQuotaBreaches > should return quota breaches from the live counter table. The argument-free quota-breach read now asserts the result and canonical query source. |
| 1755: String — branch edge cases | DELETED WITH REASON | backend/src/platform/platform.service.spec.ts:152; PlatformService > getPlatformStats > should return aggregate platform statistics. String is not a PlatformService method; the declaration invoked a nonexistent property, not a product branch. The legitimate aggregate API is exercised by the named test. |
| 1763: upsertSubscriptionPlan handles string error | FOLDED | backend/src/platform/platform.service.spec.ts:1723; PlatformService > error non-Error fallback branches > upsertSubscriptionPlan: string throw (L169). Consolidated subscription-plan non-Error failure into a real failing transaction and exact soft-fail envelope assertion, replacing obsolete plan-definition-only fault injection. |
| 1770: updateSupportTicket handles string error | FOLDED | backend/src/platform/platform.service.spec.ts:1742; PlatformService > error non-Error fallback branches > updateSupportTicket: string throw (L221). Consolidated support-ticket non-Error failure into a real failing SQL write and exact failure-envelope assertion, not the obsolete tenant_settings mock. |
| 1787: getLiveActivityFeed handles string error | FOLDED | backend/src/platform/platform.service.spec.ts:1765; PlatformService > error non-Error fallback branches > getLiveActivityFeed: string throw (L316). Consolidated activity-feed non-Error failure into the actual audit SQL rejection assertion, not the unused notifications mock. |
| 1794: getQuotaBreaches handles string error | FOLDED | backend/src/platform/platform.service.spec.ts:1772; PlatformService > error non-Error fallback branches > getQuotaBreaches: string throw (L630). Consolidated quota non-Error failure into the actual usage-counter SQL rejection assertion, not the unused entitlement_usage mock. |
| 1806: upsertSubscriptionPlan catches non-Error (L169 \|\| arm) | FOLDED | backend/src/platform/platform.service.spec.ts:1723; PlatformService > error non-Error fallback branches > upsertSubscriptionPlan: string throw (L169). Duplicate subscription-plan non-Error case consolidated into the real transaction fault assertion. |
| 1814: updateSupportTicket catches non-Error (L221 \|\| arm) | FOLDED | backend/src/platform/platform.service.spec.ts:1575; PlatformService > updateSupportTicket — null optional fields > should handle null status, priority, assigned_to. The old block supplied empty update fields and no fault. The same empty-field support-ticket call now asserts success. |
| 1820: getSecurityAuditLogs catches non-Error (L255 \|\| arm) | DELETED WITH REASON | backend/src/platform/platform.service.spec.ts:1752; PlatformService > error non-Error fallback branches > getSecurityAuditLogs: string throw (L255). The old string tenant argument was actually a numeric-limit argument and no error was injected. The real non-Error read failure is asserted by the named test. This is not credited as an equivalent runtime row. |
| 1826: updateScheduledJob catches non-Error (L292 \|\| arm) | DELETED WITHOUT REASON → RESTORED | backend/src/platform/platform.service.spec.ts:1791; PlatformService > restores updateScheduledJob with empty fields using exact null SQL parameters. No retained successful case passed an entirely empty scheduled-job update. |
| 1832: getLiveActivityFeed catches non-Error (L316 \|\| arm) | DELETED WITH REASON | backend/src/platform/platform.service.spec.ts:1765; PlatformService > error non-Error fallback branches > getLiveActivityFeed: string throw (L316). The old string argument was a numeric limit, not a tenant, and did not inject a fault. The genuine non-Error failure is explicitly asserted in this test. |
| 1838: getQuotaBreaches catches non-Error (L630 \|\| arm) | FOLDED | backend/src/platform/platform.service.spec.ts:1403; PlatformService > getQuotaBreaches > should return quota breaches from the live counter table. getQuotaBreaches has no tenant parameter; the ignored extra argument reaches the same canonical argument-free read. |
| 1844: updateFeatureFlag with null name (L707 ?? arm) | DELETED WITH REASON | backend/src/platform/platform.service.spec.ts:1837; PlatformService > updatePolicy — null name fallback > should use existing policy name when data.name is null. updateFeatureFlag is not a PlatformService method. The existing policy-name fallback test checks the real update API, not that phantom property. |
| 1896: should use existing name when data.name is null (L707) | DELETED WITH REASON | backend/src/platform/platform.service.spec.ts:1837; PlatformService > updatePolicy — null name fallback > should use existing policy name when data.name is null. updatePolicyTemplate is not a facade method; updatePolicy with tenant and scope is the real API and asserts preservation of stored policy values. |
| 1916: should default name to empty string when both are null | DELETED WITH REASON | backend/src/platform/platform.service.spec.ts:1624; PlatformService > updatePolicy — null policy_value fallback > should handle null policy_value with ?? {}. updateSetting is not a PlatformService method and platform_settings is not this API. The actual policy null-value fallback is asserted by the named test. |
| 1957: should fall back to existing policy name when data.name is null | DELETED WITHOUT REASON → RESTORED | backend/src/platform/platform.service.spec.ts:1804; PlatformService > restores explicit null policy name and description without replacing stored values. The retained fallback test passed undefined rather than explicit null; this distinct literal shape was not retained. |

### backend/src/communication/sms/sms.service.spec.ts

| Original line and title | At-launch disposition | Current assertion-bearing test / reason |
| --- | --- | --- |
| 107: should be defined | DELETED WITH REASON | backend/src/communication/sms/sms.service.spec.ts:108; SmsService > sendSms > should simulate sending when AT client is not configured. Existence-only assertion is subsumed by concrete send results. |
| 508: should be properly defined | DELETED WITH REASON | backend/src/communication/sms/sms.service.spec.ts:129; SmsService > sendSms > should handle multiple recipients in simulation mode. Duplicate existence-only assertion is subsumed by concrete multi-recipient results. |
| 514: should handle missing env vars | RENAMED | backend/src/communication/sms/sms.service.spec.ts:504; SmsService > constructor AfricasTalking (lines 43-45) > should handle missing env vars: no AfricasTalking client is built. Renamed to assert that no Africa's Talking client is built, rather than merely service existence. |
| 552: sendSms — empty tenantId | DELETED WITHOUT REASON → RESTORED | backend/src/communication/sms/sms.service.spec.ts:541; SmsService > restores the malformed object-form sendSms call: %s. Restored row empty tenantId: the old object-form invocation is not the recipient-array API and rejects before dispatch. |
| 558: sendSms — no recipients | DELETED WITHOUT REASON → RESTORED | backend/src/communication/sms/sms.service.spec.ts:541; SmsService > restores the malformed object-form sendSms call: %s. Restored row no recipients. |
| 568: sendSms — with recipients | DELETED WITHOUT REASON → RESTORED | backend/src/communication/sms/sms.service.spec.ts:541; SmsService > restores the malformed object-form sendSms call: %s. Restored row with recipients. |
| 578: sendBulkSms — empty tenantId | FOLDED | backend/src/communication/sms/sms.service.spec.ts:403; SmsService > sendBulkSms > refuses the all_parents audience (formerly: should fetch all parent phones for all_parents type). Bulk-send arguments are no longer consumed; the no-argument facade always rejects with SMS_BULK_OUTBOX_REQUIRED before materializing recipients. |
| 588: sendBulkSms — parents recipientType | FOLDED | backend/src/communication/sms/sms.service.spec.ts:403; SmsService > sendBulkSms > refuses the all_parents audience (formerly: should fetch all parent phones for all_parents type). The legacy parents argument cannot alter the unconditional bulk refusal. Same facade call/refusal path is asserted by this named test. |
| 598: sendBulkSms — class recipientType | FOLDED | backend/src/communication/sms/sms.service.spec.ts:433; SmsService > sendBulkSms > refuses the class audience (formerly: should fetch class parent phones for class type). Consolidated class bulk invocation into the typed outbox-only refusal/no-effects assertion. |
| 609: sendBulkSms — grade recipientType | FOLDED | backend/src/communication/sms/sms.service.spec.ts:448; SmsService > sendBulkSms > refuses the grade_level audience (formerly: should fetch grade level parent phones). Consolidated legacy grade bulk invocation into the typed outbox-only refusal/no-effects assertion. Legacy grade and newer grade_level labels are irrelevant to the unconditional refusal. |
| 622: send catches non-Error (L97 arm1) | DELETED WITH REASON | backend/src/communication/sms/sms.service.spec.ts:564; SmsService > sendSms — non-Error thrown > a provider send that rejects with a non-Error reports SMS delivery failed and suppresses the provider detail. send is not a SmsService method. The actual sendSms non-Error provider failure is asserted by this test. |
| 628: getOptInGuardians with guardian sms_opt_in=false (L268 if arm1) | DELETED WITH REASON | backend/src/communication/sms/sms.service.spec.ts:468; SmsService > sendBulkSms > refuses the opted-out guardian audience is never materialised. getOptInGuardians is not a SmsService method. The retired facade no longer resolves any bulk audience; the named opted-out-audience case asserts refusal before lookups. |
| 645: should handle non-Error thrown during send (L97 arm=1) | FOLDED | backend/src/communication/sms/sms.service.spec.ts:564; SmsService > sendSms — non-Error thrown > a provider send that rejects with a non-Error reports SMS delivery failed and suppresses the provider detail. Non-Error provider failure is consolidated into a correctly injected africastalking client and exact SMS delivery failed result; obsolete africastalkingClient fixture is not credited as a working injection. |
| 660: should include guardian with sms_opt_in=true (L268) | DELETED WITH REASON | backend/src/communication/sms/sms.service.spec.ts:468; SmsService > sendBulkSms > refuses the opted-out guardian audience is never materialised. getGuardianRecipients is not a SmsService method. Audience resolution is no longer exposed by the direct bulk facade, whose no-lookup refusal is asserted here. |
| 685: should handle non-Error in SMS sending | DELETED WITHOUT REASON → RESTORED | backend/src/communication/sms/sms.service.spec.ts:541; SmsService > restores the malformed object-form sendSms call: %s. Restored row legacy non-Error fixture: this object-only call fails on missing positional message, not a provider exception. |
| 694: should filter out guardians without sms_opt_in | DELETED WITH REASON | backend/src/communication/sms/sms.service.spec.ts:468; SmsService > sendBulkSms > refuses the opted-out guardian audience is never materialised. getOptedInGuardians is not a facade method. The named bulk-refusal case asserts that no opted-out audience can be materialized by that API. |
| 710: should handle non-Error object in catch | FOLDED | backend/src/communication/sms/sms.service.spec.ts:564; SmsService > sendSms — non-Error thrown > a provider send that rejects with a non-Error reports SMS delivery failed and suppresses the provider detail. Non-Error SMS failure consolidated into the real provider client, exact result, and provider-detail suppression assertions; atClient was not the actual client property. |
| 729: should skip guardians without sms_opt_in | DELETED WITH REASON | backend/src/communication/sms/sms.service.spec.ts:448; SmsService > sendBulkSms > refuses the grade_level audience (formerly: should fetch grade level parent phones). getGradeLevelParentPhones exists on SmsRecipientsService, not SmsService. The removed call never reached it. The grade bulk facade refusal is asserted by the named test. |
| 759: should use Unknown error for non-Error exceptions | DELETED WITH REASON | backend/src/communication/sms/sms.service.spec.ts:564; SmsService > sendSms — non-Error thrown > a provider send that rejects with a non-Error reports SMS delivery failed and suppresses the provider detail. sendViaTwilio is not a SmsService method, so the old spy failed before any send. Actual non-Error provider behavior is asserted using the supported client seam. |

### backend/src/organization/organization.service.spec.ts

| Original line and title | At-launch disposition | Current assertion-bearing test / reason |
| --- | --- | --- |
| 89: should be defined | DELETED WITH REASON | backend/src/organization/organization.service.spec.ts:91; OrganizationService > getOrgMetrics > should return org metrics with school, student and staff counts. Concrete organization metric results subsume existence-only checking. |
| 1353: should throw when $queryRaw fails in initializeTenant | DELETED WITH REASON | backend/src/organization/organization.service.spec.ts:1086; OrganizationService > initializeOrganization > logs and rethrows when standalone $queryRaw rejects (catch block at L47-50). initializeTenant is not a facade method, and the old test explicitly returned after existence-only checking. The actual initialization RPC rethrow is asserted here. |
| 1383: initializeOrganization — branch edge cases | DELETED WITHOUT REASON → RESTORED | backend/src/organization/organization.service.spec.ts:1366; OrganizationService > restores initializeOrganization without arguments as a TypeError before lookup. No retained missing-argument initialization call asserted its error/no-effects behavior. |
| 1391: updateOnboarding with null current_step (L239 \|\| arm) | DELETED WITH REASON | backend/src/organization/organization.service.spec.ts:755; OrganizationService > updateOnboardingState > defaults current_step to 1 when not provided. updateOnboarding is not a facade method. The current updateOnboardingState default is asserted by this named test; the obsolete optional call performed no work. |
| 1398: createTenant with null currency and null country preset (L364 \|\| arm chain) | DELETED WITH REASON | backend/src/organization/organization.service.spec.ts:1287; OrganizationService > initializeOrganization > uses canonical country currency and timezone despite a crafted client override. createTenant is not a facade method. Currency is canonical-preset-derived in initializeOrganization and its actual contract is asserted here, not a guessed country fallback. |
| 1407: initializeTenant failure message (L433 \|\| arm) | DELETED WITH REASON | backend/src/organization/organization.service.spec.ts:1473; OrganizationService > initializeOrganization — current failure and group contracts > refuses with "Failed to initialize tenant" when the RPC row has no tenant, exposing no diagnostic and writing nothing. initializeTenant is not a facade method. The real initializeOrganization missing-RPC-tenant refusal is asserted here. |
| 1413: getSettings with null org settings (L461 \|\| arm) | DELETED WITH REASON | backend/src/organization/organization.service.spec.ts:598; OrganizationService > getSchoolBasic > should default nullable fields when columns are null. getSettings is not a facade method. The actual basic-school projection and null defaults are asserted by the named test. |
| 1419: getStats with schoolCount=0 (L531 if arm1) | DELETED WITH REASON | backend/src/organization/organization.service.spec.ts:120; OrganizationService > getOrgMetrics > should return zero counts when organisation has no data. getStats is not a facade method. The real zero-school metric contract is asserted by the named test. |
| 1434: should use 1 when current_step is falsy (L239) | DELETED WITHOUT REASON → RESTORED | backend/src/organization/organization.service.spec.ts:1375; OrganizationService > restores a zero onboarding step as the new-state fallback of one. Retargeted absent saveOnboardingState to the real updateOnboardingState. A zero current_step was not asserted by the retained omitted-step test. |
| 1451: should use KES when dto.currency and countryPreset.currency are null (L364 arm=2) | DELETED WITH REASON | backend/src/organization/organization.service.spec.ts:1287; OrganizationService > initializeOrganization > uses canonical country currency and timezone despite a crafted client override. completeOnboarding accepts user/persona/tenant, not an organization DTO, and contains no country/currency initialization. The real initialization currency policy is asserted by this named test. |
| 1476: should use Unknown error when initData.message is null (L433) | DELETED WITH REASON | backend/src/organization/organization.service.spec.ts:1473; OrganizationService > initializeOrganization — current failure and group contracts > refuses with "Failed to initialize tenant" when the RPC row has no tenant, exposing no diagnostic and writing nothing. completeOnboarding has no signup RPC or initData message branch. The actual initialization refusal and diagnostic suppression are asserted here. |
| 1524: should fallback to KES when dto.currency and preset currency are empty | DELETED WITH REASON | backend/src/organization/organization.service.spec.ts:1287; OrganizationService > initializeOrganization > uses canonical country currency and timezone despite a crafted client override. The KES fallback is absent from the current initialization code; it uses the canonical preset currency without substituting a client value. This named test asserts that policy. The old nullable preset fixture did not represent a valid stored preset. |
| 1555: does not expose a database diagnostic when initData has no tenant | RENAMED | backend/src/organization/organization.service.spec.ts:1473; OrganizationService > initializeOrganization — current failure and group contracts > refuses with "Failed to initialize tenant" when the RPC row has no tenant, exposing no diagnostic and writing nothing. Renamed from a conditional catch-only failure check to an unconditional typed rejection and no-write assertion. |
| 1583: should handle null settings when merging org config | DELETED WITHOUT REASON → RESTORED | backend/src/organization/organization.service.spec.ts:1425; OrganizationService > initializeOrganization — current failure and group contracts > restores null organization settings through an atomic coalescing merge. No remaining initialization test supplied null organization settings. |
| 1616: should not auto-create school when count > 0 | DELETED WITH REASON | backend/src/organization/organization.service.spec.ts:1494; OrganizationService > initializeOrganization — current failure and group contracts > group setup creates no school row in init and grants owner bound to the new tenant. Initialization no longer auto-creates schools from organizations.count. The named group-contract test asserts no school creation and a tenant-bound owner grant. |
| 1649: should use empty object when org settings is null | DELETED WITHOUT REASON → RESTORED | backend/src/organization/organization.service.spec.ts:1425; OrganizationService > initializeOrganization — current failure and group contracts > restores null organization settings through an atomic coalescing merge. Duplicate null-settings shape restored through the actual scoped root lookup and SQL merge, not the obsolete organizations.findMany fixture. |
| 1676: should auto-create first school when count is 0 | DELETED WITH REASON | backend/src/organization/organization.service.spec.ts:1494; OrganizationService > initializeOrganization — current failure and group contracts > group setup creates no school row in init and grants owner bound to the new tenant. The old auto-create-school expectation is replaced by the explicit no-school-creation group initialization contract asserted here. |
| 1707: should use empty object when org settings is null | DELETED WITH REASON | backend/src/organization/organization.service.spec.ts:350; OrganizationService > completeOnboarding > should mark onboarding as complete and update profile. completeOnboarding contains no organization-settings merge. Its actual state/profile completion behavior is asserted here. |
| 1732: should create first school when schoolCount is 0 for group setup | DELETED WITH REASON | backend/src/organization/organization.service.spec.ts:1494; OrganizationService > initializeOrganization — current failure and group contracts > group setup creates no school row in init and grants owner bound to the new tenant. The school auto-create logic is not in completeOnboarding. The named current initialization test asserts the replacement no-auto-create contract. |

### backend/src/entitlements/entitlements.service.spec.ts

| Original line and title | At-launch disposition | Current assertion-bearing test / reason |
| --- | --- | --- |
| 75: should be defined | DELETED WITH REASON | backend/src/entitlements/entitlements.service.spec.ts:75; EntitlementsService > forwards creation-quota enforcement to the quota service. Concrete quota-enforcement result subsumes existence-only checking. |
| 646: should be properly defined | DELETED WITH REASON | backend/src/entitlements/entitlements.service.spec.ts:153; EntitlementsService > checkQuotaAvailable > uses the applied tenant cap for students_count. Duplicate existence-only test is subsumed by concrete quota result assertions. |
| 653: getTenantEntitlements — branch edge cases | DELETED WITHOUT REASON → RESTORED | backend/src/entitlements/entitlements.service.spec.ts:642; EntitlementsService > restored missing-argument declarations characterize internal calls, not HTTP admission > getTenantEntitlements queries its exact subscription selector and returns no grants. Restored the missing-argument call with exact attempted selector and no invented grants. This characterizes internal behavior, not tenant admission. |
| 659: incrementUsage — branch edge cases | DELETED WITHOUT REASON → RESTORED | backend/src/entitlements/entitlements.service.spec.ts:660; EntitlementsService > restored missing-argument declarations characterize internal calls, not HTTP admission > incrementUsage binds the absent tenant and counter instead of inventing them. Restored exact attempted SQL parameters for missing required input; no safety/DB-persistence claim. |
| 665: getCurrentUsage — branch edge cases | DELETED WITHOUT REASON → RESTORED | backend/src/entitlements/entitlements.service.spec.ts:680; EntitlementsService > restored missing-argument declarations characterize internal calls, not HTTP admission > getCurrentUsage preserves absent predicates and returns the exact mocked count. Restored exact mocked provider predicates and return for missing input, not an admission guarantee. |
| 671: logEntitlementDenial — branch edge cases | DELETED WITHOUT REASON → RESTORED | backend/src/entitlements/entitlements.service.spec.ts:703; EntitlementsService > restored missing-argument declarations characterize internal calls, not HTTP admission > logEntitlementDenial preserves absent input in the exact audit record. Restored exact attempted audit payload for missing input; no real persistence claim. |
| 677: subscribeToPlan — branch edge cases | DELETED WITHOUT REASON → RESTORED | backend/src/entitlements/entitlements.service.spec.ts:725; EntitlementsService > restored missing-argument declarations characterize internal calls, not HTTP admission > subscribeToPlan refuses missing arguments with the registered offer code and no database call. Restored missing-argument subscription request and registered refusal. |
| 685: checkCounter with students_count key (L98 if arm1) | DELETED WITH REASON | backend/src/entitlements/entitlements.service.spec.ts:153; EntitlementsService > checkQuotaAvailable > uses the applied tenant cap for students_count. checkCounter is not a facade method. The real student-cap API is checkQuotaAvailable, asserted here. |
| 691: incrementCounter with null count_value (L151 \|\| arm) | DELETED WITH REASON | backend/src/entitlements/entitlements.service.spec.ts:222; EntitlementsService > incrementUsage > does ONE atomic upsert (no read-then-write race) and resolves. incrementCounter is not a facade method. incrementUsage uses an atomic SQL upsert, asserted here; no JS null count fallback exists. |
| 703: should count students when counterKey is students_count (L98) | DELETED WITH REASON | backend/src/entitlements/entitlements.service.spec.ts:153; EntitlementsService > checkQuotaAvailable > uses the applied tenant cap for students_count. checkQuotaFallback is private on EntitlementsQuotaService, not exposed by EntitlementsService. The real quota entry point is asserted here. |
| 720: should check students_count entitlement | DELETED WITH REASON | backend/src/entitlements/entitlements.service.spec.ts:153; EntitlementsService > checkQuotaAvailable > uses the applied tenant cap for students_count. checkEntitlement is not a facade method, and its obsolete subscriptions/plan_templates fixture is not the applied cap source. Current student-cap calculation is asserted here. |
| 740: should handle null count_value when incrementing | DELETED WITH REASON | backend/src/entitlements/entitlements.service.spec.ts:222; EntitlementsService > incrementUsage > does ONE atomic upsert (no read-then-write race) and resolves. incrementCounter is not a facade method. The supported incrementUsage atomic upsert is asserted here. |
| 755: should count students when counterKey is students_count | DELETED WITH REASON | backend/src/entitlements/entitlements.service.spec.ts:153; EntitlementsService > checkQuotaAvailable > uses the applied tenant cap for students_count. checkQuota is not a facade method. The actual student-cap entry point is asserted here, including the count. |
| 767: should use 0 when existing count_value is null | DELETED WITH REASON | backend/src/entitlements/entitlements.service.spec.ts:222; EntitlementsService > incrementUsage > does ONE atomic upsert (no read-then-write race) and resolves. The Supabase select-then-update metering branch is replaced by one Prisma SQL upsert. The old facade.supabase monkeypatch did not inject the real quota dependency. This named test asserts the atomic replacement. |
| 797: should count students when counterKey is students_count in fallback | DELETED WITH REASON | backend/src/entitlements/entitlements.service.spec.ts:153; EntitlementsService > checkQuotaAvailable > uses the applied tenant cap for students_count. checkQuota is not a facade method; the genuine applied student-cap result is asserted here. |
| 813: should handle null count_value via \|\| 0 fallback | DELETED WITH REASON | backend/src/entitlements/entitlements.service.spec.ts:222; EntitlementsService > incrementUsage > does ONE atomic upsert (no read-then-write race) and resolves. The old Supabase counter-row update branch is absent: current metering atomically increments in SQL. This named test asserts the current code path, not the ineffective facade.supabase monkeypatch. |

### backend/src/assignments/assignments-admin.controller.spec.ts

| Original line and title | At-launch disposition | Current assertion-bearing test / reason |
| --- | --- | --- |
| 52: should be defined | DELETED WITH REASON | backend/src/assignments/assignments-admin.controller.spec.ts:71; AssignmentsAdminController > create > should delegate with tenant and user. Successful controller delegation and exact result subsume existence-only checking. |
| 56: should have POST methods | DELETED WITH REASON | backend/src/assignments/assignments-admin.controller.spec.ts:57; AssignmentsAdminController > routes create as POST, update/publish/close as PATCH and remove as DELETE. Method existence alone did not assert HTTP registration. The replacement test asserts actual POST metadata. |
| 60: should have PATCH methods | DELETED WITH REASON | backend/src/assignments/assignments-admin.controller.spec.ts:57; AssignmentsAdminController > routes create as POST, update/publish/close as PATCH and remove as DELETE. Method existence alone did not assert HTTP registration. The replacement test asserts actual PATCH metadata for all three handlers. |
| 66: should have DELETE methods | DELETED WITH REASON | backend/src/assignments/assignments-admin.controller.spec.ts:57; AssignmentsAdminController > routes create as POST, update/publish/close as PATCH and remove as DELETE. Method existence alone did not assert HTTP registration. The replacement test asserts actual DELETE metadata. |
| 159: create — user absent | FOLDED | backend/src/assignments/assignments-admin.controller.spec.ts:180; AssignmentsAdminController > missing or falsy identity is refused before any service call > `${name} — ${label} → ForbiddenException(Tenant context required)`; row :169, identity shape :177. Loop row create / user absent; exact typed refusal and every service mock remains untouched. |
| 165: create — falsy tenant/sub | FOLDED | backend/src/assignments/assignments-admin.controller.spec.ts:180; AssignmentsAdminController > missing or falsy identity is refused before any service call > `${name} — ${label} → ForbiddenException(Tenant context required)`; row :169, identity shape :178. Loop row create / falsy tenant/sub; same identity refusal. |
| 176: update — user absent | FOLDED | backend/src/assignments/assignments-admin.controller.spec.ts:180; AssignmentsAdminController > missing or falsy identity is refused before any service call > `${name} — ${label} → ForbiddenException(Tenant context required)`; row :170, identity shape :177. Loop row update / user absent; same handler and identity refusal. |
| 188: update — falsy tenant/sub | FOLDED | backend/src/assignments/assignments-admin.controller.spec.ts:180; AssignmentsAdminController > missing or falsy identity is refused before any service call > `${name} — ${label} → ForbiddenException(Tenant context required)`; row :170, identity shape :178. Loop row update / falsy tenant/sub; same handler and identity refusal. |
| 200: publish — user absent | FOLDED | backend/src/assignments/assignments-admin.controller.spec.ts:180; AssignmentsAdminController > missing or falsy identity is refused before any service call > `${name} — ${label} → ForbiddenException(Tenant context required)`; row :171, identity shape :177. Loop row publish / user absent; same handler and identity refusal. |
| 208: publish — falsy tenant/sub | FOLDED | backend/src/assignments/assignments-admin.controller.spec.ts:180; AssignmentsAdminController > missing or falsy identity is refused before any service call > `${name} — ${label} → ForbiddenException(Tenant context required)`; row :171, identity shape :178. Loop row publish / falsy tenant/sub; same handler and identity refusal. |
| 218: close — user absent | FOLDED | backend/src/assignments/assignments-admin.controller.spec.ts:180; AssignmentsAdminController > missing or falsy identity is refused before any service call > `${name} — ${label} → ForbiddenException(Tenant context required)`; row :172, identity shape :177. Loop row close / user absent; same handler and identity refusal. |
| 226: close — falsy tenant/sub | FOLDED | backend/src/assignments/assignments-admin.controller.spec.ts:180; AssignmentsAdminController > missing or falsy identity is refused before any service call > `${name} — ${label} → ForbiddenException(Tenant context required)`; row :172, identity shape :178. Loop row close / falsy tenant/sub; same handler and identity refusal. |
| 236: remove — user absent | FOLDED | backend/src/assignments/assignments-admin.controller.spec.ts:180; AssignmentsAdminController > missing or falsy identity is refused before any service call > `${name} — ${label} → ForbiddenException(Tenant context required)`; row :173, identity shape :177. Loop row remove / user absent; same handler and identity refusal. |
| 244: remove — falsy tenant/sub | FOLDED | backend/src/assignments/assignments-admin.controller.spec.ts:180; AssignmentsAdminController > missing or falsy identity is refused before any service call > `${name} — ${label} → ForbiddenException(Tenant context required)`; row :173, identity shape :178. Loop row remove / falsy tenant/sub; same handler and identity refusal. |

## Restored behavior and limitations

Financial tests recover the actual non-ok HTTP query response, missing/null-total invoice status-only observations, failed terminal state and no-argument fee creation. The last one enters an advisory-lock transaction before TypeError; it does not prove zero Prisma calls.

Platform restores explicit null policy fields, entirely empty scheduled-job updates and an omitted activity-feed limit (the retained success test passed 20 explicitly, so it did not prove the default 50). SMS restores four malformed object-form invocations as TypeErrors before dispatch; they are not misreported as provider failures. Organization restores a no-argument initialization, explicit step zero and null-settings atomic merge.

Entitlement missing-argument calls are characterizations, not security approval: undefined tenant/counter fields reach mocked selectors, usage SQL and an audit payload. The tests assert exact attempted values and return/refusal behavior but prove neither accepted HTTP input nor successful database persistence. The separate context-validation/caller-boundary review remains a follow-up; no production source was changed.

## Twenty fixed-rule FOLDED-row mutation proofs

First twenty FOLDED original declarations in partition-file order, then increasing original source line; duplicate replacement tests retained and executed once per unique production method/runtime-title pair.

Fifteen unique replacement-test/method pairs cover twenty original rows; duplicate pairs are executed once and linked to each original sample. Each scratch mutation executes the original body and its delegates unchanged, then replaces its fulfilled/rejected outcome with a resolved { wrong: true }. Thus these failures do not depend on skipping a delegate or its side effects. Exact original production bytes are restored before the passing run. No tracked production file or test assertion is mutated.

Selector skips in these named runs are honest selection counts; no skip/only declarations were added. Full single-file runs below have no selector.

| Samples | Scratch production method | Expected failing result and assertion frame | Restored result |
| --- | --- | --- | --- |
| 1 | backend/src/financial/financial.service.ts::checkMpesaStatus | Tests:       1 failed, 88 skipped, 89 total; at Object.<anonymous> (/Users/milton/.hermes/cache/scratch/g11-p2-mutations-f5JB8z/backend/src/financial/financial.service.spec.ts:2352:24) | Tests:       88 skipped, 1 passed, 89 total |
| 2, 3 | backend/src/financial/financial.service.ts::checkMpesaStatus | Tests:       1 failed, 88 skipped, 89 total; at Object.<anonymous> (/Users/milton/.hermes/cache/scratch/g11-p2-mutations-f5JB8z/backend/src/financial/financial.service.spec.ts:2703:31) | Tests:       88 skipped, 1 passed, 89 total |
| 4 | backend/src/platform/platform.service.ts::getPlatformRevenue | Tests:       1 failed, 85 skipped, 86 total; at Object.<anonymous> (/Users/milton/.hermes/cache/scratch/g11-p2-mutations-f5JB8z/backend/src/platform/platform.service.spec.ts:219:30) | Tests:       85 skipped, 1 passed, 86 total |
| 5 | backend/src/platform/platform.service.ts::getScheduledJobs | Tests:       1 failed, 85 skipped, 86 total; at Object.<anonymous> (/Users/milton/.hermes/cache/scratch/g11-p2-mutations-f5JB8z/backend/src/platform/platform.service.spec.ts:983:22) | Tests:       85 skipped, 1 passed, 86 total |
| 6 | backend/src/platform/platform.service.ts::getApiKeys | Tests:       1 failed, 85 skipped, 86 total; at Object.<anonymous> (/Users/milton/.hermes/cache/scratch/g11-p2-mutations-f5JB8z/backend/src/platform/platform.service.spec.ts:1326:22) | Tests:       85 skipped, 1 passed, 86 total |
| 7, 14 | backend/src/platform/platform.service.ts::getQuotaBreaches | Tests:       1 failed, 85 skipped, 86 total; at Object.<anonymous> (/Users/milton/.hermes/cache/scratch/g11-p2-mutations-f5JB8z/backend/src/platform/platform.service.spec.ts:1416:22) | Tests:       85 skipped, 1 passed, 86 total |
| 8, 12 | backend/src/platform/platform.service.ts::upsertSubscriptionPlan | Tests:       1 failed, 85 skipped, 86 total; at Object.<anonymous> (/Users/milton/.hermes/cache/scratch/g11-p2-mutations-f5JB8z/backend/src/platform/platform.service.spec.ts:1732:18) | Tests:       85 skipped, 1 passed, 86 total |
| 9 | backend/src/platform/platform.service.ts::updateSupportTicket | Tests:       1 failed, 85 skipped, 86 total; at Object.<anonymous> (/Users/milton/.hermes/cache/scratch/g11-p2-mutations-f5JB8z/backend/src/platform/platform.service.spec.ts:1746:18) | Tests:       85 skipped, 1 passed, 86 total |
| 10 | backend/src/platform/platform.service.ts::getLiveActivityFeed | Tests:       1 failed, 85 skipped, 86 total; at Object.<anonymous> (/Users/milton/.hermes/cache/scratch/g11-p2-mutations-f5JB8z/backend/src/platform/platform.service.spec.ts:1768:13) | Tests:       85 skipped, 1 passed, 86 total |
| 11 | backend/src/platform/platform.service.ts::getQuotaBreaches | Tests:       1 failed, 85 skipped, 86 total; at Object.<anonymous> (/Users/milton/.hermes/cache/scratch/g11-p2-mutations-f5JB8z/backend/src/platform/platform.service.spec.ts:1775:13) | Tests:       85 skipped, 1 passed, 86 total |
| 13 | backend/src/platform/platform.service.ts::updateSupportTicket | Tests:       1 failed, 85 skipped, 86 total; at Object.<anonymous> (/Users/milton/.hermes/cache/scratch/g11-p2-mutations-f5JB8z/backend/src/platform/platform.service.spec.ts:1580:22) | Tests:       85 skipped, 1 passed, 86 total |
| 15, 16 | backend/src/communication/sms/sms.service.ts::sendBulkSms | Tests:       1 failed, 40 skipped, 41 total; at expectRefusedBeforeLookup (/Users/milton/.hermes/cache/scratch/g11-p2-mutations-f5JB8z/backend/src/communication/sms/sms.service.spec.ts:391:13) | Tests:       40 skipped, 1 passed, 41 total |
| 17 | backend/src/communication/sms/sms.service.ts::sendBulkSms | Tests:       1 failed, 40 skipped, 41 total; at expectRefusedBeforeLookup (/Users/milton/.hermes/cache/scratch/g11-p2-mutations-f5JB8z/backend/src/communication/sms/sms.service.spec.ts:391:13) | Tests:       40 skipped, 1 passed, 41 total |
| 18 | backend/src/communication/sms/sms.service.ts::sendBulkSms | Tests:       1 failed, 40 skipped, 41 total; at expectRefusedBeforeLookup (/Users/milton/.hermes/cache/scratch/g11-p2-mutations-f5JB8z/backend/src/communication/sms/sms.service.spec.ts:391:13) | Tests:       40 skipped, 1 passed, 41 total |
| 19, 20 | backend/src/communication/sms/sms.service.ts::sendSms | Tests:       1 failed, 40 skipped, 41 total; at Object.<anonymous> (/Users/milton/.hermes/cache/scratch/g11-p2-mutations-f5JB8z/backend/src/communication/sms/sms.service.spec.ts:576:23) | Tests:       40 skipped, 1 passed, 41 total |

Commands (run from the repository root after the frozen install; use the memory guard and nice for the mutation runner):

    node docs/evidence/gate11-deleted-tests-20261221-p2-audit.mjs
    nice -n 10 node docs/evidence/gate11-deleted-tests-20261221-p2-mutations.mjs docs/evidence/gate11-deleted-tests-20261221-p2.json "$TMPDIR/gate11-p2-proof.json"

TMPDIR must be /Users/milton/.hermes/cache/scratch. The mutation runner also runs the memory guard before each child Jest invocation, uses the installed binary (never a package manager inside a partial export), caps workers at two, and retains its owned scratch export/logs for independent inspection.

## Executed checks

Dependency prerequisite: CI=true timeout 300 pnpm install --frozen-lockfile --prefer-offline. Output: Lockfile is up to date, resolution step is skipped; Already up to date; Done in 1m 47.6s. The package postinstall generated only its normal ignored Prisma client artifact.

    python3 "$HOME/Library/Application Support/BrightPath/tools/workers/mem-guard.py" --wait 600 && nice -n 10 pnpm --filter backend exec jest src/financial/financial.service.spec.ts --maxWorkers=2 --json --outputFile=/Users/milton/.hermes/cache/scratch/g11-p2.61PAb2/test-1.json
    Tests:       89 passed, 89 total
    Test results written to: ../../../../../.hermes/cache/scratch/g11-p2.61PAb2/test-1.json

    python3 "$HOME/Library/Application Support/BrightPath/tools/workers/mem-guard.py" --wait 600 && nice -n 10 pnpm --filter backend exec jest src/platform/platform.service.spec.ts --maxWorkers=2 --json --outputFile=/Users/milton/.hermes/cache/scratch/g11-p2.61PAb2/test-2-final.json
    Tests:       86 passed, 86 total
    Test results written to: ../../../../../.hermes/cache/scratch/g11-p2.61PAb2/test-2-final.json

    python3 "$HOME/Library/Application Support/BrightPath/tools/workers/mem-guard.py" --wait 600 && nice -n 10 pnpm --filter backend exec jest src/communication/sms/sms.service.spec.ts --maxWorkers=2 --json --outputFile=/Users/milton/.hermes/cache/scratch/g11-p2.61PAb2/test-3.json
    Tests:       41 passed, 41 total
    Test results written to: ../../../../../.hermes/cache/scratch/g11-p2.61PAb2/test-3.json

    python3 "$HOME/Library/Application Support/BrightPath/tools/workers/mem-guard.py" --wait 600 && nice -n 10 pnpm --filter backend exec jest src/organization/organization.service.spec.ts --maxWorkers=2 --json --outputFile=/Users/milton/.hermes/cache/scratch/g11-p2.61PAb2/test-4.json
    Tests:       65 passed, 65 total
    Test results written to: ../../../../../.hermes/cache/scratch/g11-p2.61PAb2/test-4.json

    python3 "$HOME/Library/Application Support/BrightPath/tools/workers/mem-guard.py" --wait 600 && nice -n 10 pnpm --filter backend exec jest src/entitlements/entitlements.service.spec.ts --maxWorkers=2 --json --outputFile=/Users/milton/.hermes/cache/scratch/g11-p2.61PAb2/test-5.json
    Tests:       37 passed, 37 total
    Test results written to: ../../../../../.hermes/cache/scratch/g11-p2.61PAb2/test-5.json

    python3 "$HOME/Library/Application Support/BrightPath/tools/workers/mem-guard.py" --wait 600 && nice -n 10 pnpm --filter backend exec jest src/assignments/assignments-admin.controller.spec.ts --maxWorkers=2 --json --outputFile=/Users/milton/.hermes/cache/scratch/g11-p2.61PAb2/test-6.json
    Tests:       21 passed, 21 total
    Test results written to: ../../../../../.hermes/cache/scratch/g11-p2.61PAb2/test-6.json

    python3 scripts/count-assertion-free-specs.py --selftest

    PASS: assertion-free detector selftest (3 positive, 2 negative shapes)

    python3 scripts/count-assertion-free-specs.py backend/src 800 0

    175

    pnpm --filter backend exec eslint src/financial/financial.service.spec.ts src/platform/platform.service.spec.ts src/communication/sms/sms.service.spec.ts src/organization/organization.service.spec.ts src/entitlements/entitlements.service.spec.ts --max-warnings=0

    P2_ESLINT PASS files=5

    SCAN_ROOT=backend/src TEST_SUFFIXES=.spec.ts LABEL=backend EXCLUDE_CATCH_SWALLOW=1 BASELINE_FILE=backend/.vacuous-test-baseline MIN_FILES=1300 MIN_BLOCKS=19000 sh scripts/portal-vacuous-test-ratchet.sh
    backend vacuous tests: 11 (baseline 26) over 56211 tests in 7056 files
    PASS (improved — tighten with: sh scripts/portal-vacuous-test-ratchet.sh --update)

    node scripts/check-backend-jest-mount-scope.mjs

    PASS: 7056 backend jest specs read only inside backend/ (INV-VERIFY-097)

    node --test scripts/script-tests-registered.test.mjs
    ℹ tests 15
    ℹ pass 15
    ℹ fail 0
    ℹ duration_ms 80.153959


Detector measurement is 175, not above the launch count. The production assertion-free blindness floor remains 2075 and was not changed; this measurement command with minimum-blocks 0 is the explicitly requested diagnostic, not a passing production floor gate. No baseline or ratchet was updated. The vacuous-test command uses the exact backend [34b] floors from scripts/ci-local-gates.sh.

## LESSONS

| Anomaly | Instance fix | Tool / fixture cause | Class check | Proof |
| --- | --- | --- | --- | --- |
| New null-policy restore assumed sibling-created mocks | Create organizations and policy_templates inside that test | backend/src/platform/platform.service.spec.ts:66 fresh beforeEach fixture does not carry sibling table assignments | The full single-file run instantiates every case under the fresh module fixture | Initial 1 failed, 84 passed, 85 total at :1797:26; corrected fixture 85 passed; final added default-feed version 86 passed |
| No-argument feed case had been mapped to an explicit-limit success | Restore the no-argument call and assert exact result plus SQL limit 50 | platform.service.spec.ts:319 passes 20; title-only similarity misses argument distinctions | Per-original source body review plus exact SQL-argument assertion | 86 passed, 86 total in the final platform run |
| Stale missing-method/ineffective mocks looked like live branch coverage | Inventory receiver methods at base and launch and cite concrete replacement assertions without inventing equivalence | Historical fixture/property names, not a detector blindness finding | Audit executable rechecks all phantom-method lists, every gone declaration and every replacement assertion | P2_AUDIT output binds counts and original declaration preservation |
| Copied assertion text did not survive the file-tool roundtrip byte-for-byte | Publish value-free source citations, assertion counts and matcher structure instead of fixture-bearing snippets | Tool-text transport of copied literals is not byte-preserving; no product source was changed | Audit re-parses the actual source and compares every citation/count/matcher structure, plus unchanged launch test bodies | The first published-text audit rejected the mismatch; the value-free audit and deliberate wrong-count negative control are recorded in the worker log |
| Evidence renderer indented empty result lines | Remove the four whitespace-only lines and trim all rendered line endings | Scratch finish-evidence.mjs interpolated an empty optional result into an indented line | git diff --cached --check rejects every staged trailing-whitespace instance | Initial staged check rejected :282, :286, :290 and :298; corrected staged check recorded in worker log |

## Left / unrun

- backend/src/security/security.service.spec.ts
- backend/src/grades/grades.service.spec.ts
- backend/src/assessments/assessments.controller.spec.ts
- backend/src/calendar/calendar.service.spec.ts
- backend/src/backup/backup.service.spec.ts
- backend/src/analytics/stats.service.spec.ts
- backend/src/files/files.service.spec.ts
- backend/src/messages/messages.service.spec.ts
- backend/src/backup/backup.controller.spec.ts
- backend/src/timetable/timetable-entries-crud.controller.spec.ts
- backend/src/queues/processors/email.processor.spec.ts
- backend/src/communication/messages.service.spec.ts
- backend/src/timetable/timetable.service.spec.ts
- backend/src/auth/auth.controller.spec.ts
- backend/src/enrollments/enrollments.controller.spec.ts
- backend/src/files/files.controller.spec.ts
- backend/src/auth/auth.module.spec.ts
- backend/src/academic/programs.service.spec.ts
- backend/src/ai/ai.service.spec.ts
- backend/src/auth/app-roles.spec.ts
- backend/src/common/interceptors/logging.interceptor.spec.ts
- backend/src/queues/processors/sms.processor.spec.ts
- backend/src/ai/ai.controller.spec.ts
- backend/src/analytics/analytics.controller.spec.ts
- backend/src/auth/supabase.strategy.spec.ts
- backend/src/boarding/boarding.controller.spec.ts
- backend/src/communication/announcements.service.spec.ts
- backend/src/departments/departments.controller.spec.ts
- backend/src/finance/billing.controller.spec.ts
- backend/src/guardians/guardians.controller.spec.ts
- backend/src/integrations/integrations.controller.spec.ts
- backend/src/notifications/notifications.service.spec.ts
- backend/src/organization/organization.controller.spec.ts
- backend/src/queues/processors/report.processor.spec.ts
- backend/src/settings/settings.controller.spec.ts
- backend/src/students/students.controller.spec.ts
- backend/src/transport/transport-route-stops.controller.spec.ts
- backend/src/transport/transport.service.spec.ts
- backend/src/university/university.controller.spec.ts

The canonical whole-backend runner/full suite, whole CI, Docker/Postgres, source-module coverage comparisons, type-check/production build, generated client regeneration and hosted systems were not run in this single-spec, test-only lane. No production source statement/function, query, endpoint, DTO, crypto implementation or migration was changed. This partial ledger is not code convergence, release readiness or production approval.

Commit: the single partition-2 commit containing this document; the concrete id is in the worker final report (self-embedding that id in committed evidence is impossible).
