# Gate [44] cross-surface source-proof debt (INV-VERIFY-024), 2026-11-26
Scope: the second command of gate `[44]` in `scripts/ci-local-gates.sh`
(`node scripts/check-cross-surface-source-proofs.mjs --selftest && node scripts/check-cross-surface-source-proofs.mjs`).
At the start of this work, 100 files and 133 sites were above their per-file
baselines (backend 66 files, portal 25, Flutter 9). The checker, its selftest
and its baseline file were not changed.

Each site was classified using the decision recorded for clause INV-VERIFY-024:

- **class sweep**: the test enumerates a directory or corpus and asserts a
  property across every member. It carries a file-level
  `INV-VERIFY-024-CLASS` marker, and the marker text names the property.
- **topology**: the subject is entry-point, module, route, import or adapter
  wiring, a configuration, or a repository artifact. It carries an
  `INV-VERIFY-024-TOPOLOGY` marker. Where the marker was the only change, the
  test's existing assertions are the wiring proof. Where an assertion was
  added, it checks a real binding (exact import line, closed import
  allowlist, or a non-vacuity check on the parsed export).
- **single-subject**: the test reads one file, or a fixed list of files, as the
  proof of a behaviour. These sites got a behavioural companion that invokes
  the real subject, including its failure path.
- **not a production read**: the checker's dynamic heuristic matched a read of
  a spec or test file only because the identifier was named `file`. The
  identifier was renamed. The assertion is unchanged.

Commits: `c2c5288e89` (backend), `5173192f8b` (portal), `072521382f` (flutter).

## Mutation proofs (break the product code, see the companion fail, restore with `git show HEAD:path > path`)

| Surface | Product mutation | Failing companion |
|---|---|---|
| backend | `app-setup.ts`: `express.json` mounted before `createBodyCapMiddleware()` | fr-014 `configureApp answers 413` (Expected 413, Received 201) |
| backend | `operationAdmitted` returns true for any operation | locale-policy.FR-006 catalogue lookup companion |
| backend | `purpose-keys.helper` falls back to `SUPABASE_JWT_SECRET` | fr-020 `fails closed without ENCRYPTION_KEY` |
| portal | DocumentManager upload button loses `!isOnline` | fr-004-upload-states `disables upload while offline` |
| portal | MessageThread gains an obfuscated `/communication/emergency` link (the old text check stayed green) | us-09.3 `rendered compose thread offers no link` |
| portal | `fetchLevelStructures` writes localStorage via an indirect name | LocalePolicy.FR-006 `write no Web Storage` |
| flutter | `attachScreenshot = false` made conditional (the old text check stayed green) | us_42_8 `applying the privacy options` |
| flutter | `local_store_key.dart` imports `dart:developer` (the old denylist missed it) | local_store_key import allowlist |
| flutter | an unimported lib file names `Supabase.instance.client.from(` | feature_42 lib-wide class sweep |

## Per-site disposition

| File | Line | Read target | Kind | What was done | Class property (class sweeps) |
|---|---|---|---|---|---|
| backend/src/academic/FR-004.grading-systems-leaf.spec.ts | 123 | dynamic production corpus | class sweep | CLASS marker: the test enumerates its corpus, so a newly added sibling is swept too. | walks every non-spec academic source and asserts each grading_systems reader carries tenant_id and a concrete organization_id |
| backend/src/activities/activities-records.row-proof-w15-feature-03.spec.ts | 129 | dynamic production corpus | single-subject | Reads made static; companion constructs the four controllers, invokes a write handler on each and asserts unchanged intent delegation; metadata probe proves no @DurableMutation contract (with a positive control). Checker: companion. |  |
| backend/src/admissions/us-04-3-admission-decision.spec.ts | 1259 | dynamic production corpus | single-subject | Reads made static; companion runs loadDecidableApplication, AdmissionsDecisionService.recordDecision, composeNoticeFor and the outbox relay sweep through a recording Prisma proxy and asserts no payments/invoices/fee_* model is touched. Checker: companion. |  |
| backend/src/alumni/alumni-dispatch-worker.US-47.4.spec.ts | 67 | backend/src/alumni/alumni-communications.controller.ts | topology | TOPOLOGY marker (controller route table); added companion enumerating the real controller route metadata and asserting no dispatch route. |  |
| backend/src/alumni/alumni-tax-grep-gate.spec.ts | 52 | dynamic production corpus | class sweep | CLASS marker: the test enumerates its corpus, so a newly added sibling is swept too. | enumerates every alumni source file and asserts none asserts tax treatment or a receipt flag |
| backend/src/assignments/journey/legacy/lms-assignment-legacy-fr-012.spec.ts | 94 | dynamic production corpus | single-subject | Companion added: assertLmsSubmitAllowed and submitStudentAssignment run with late_penalty_percent=50 in the row and neither select it nor apply a penalty. Four of the six listed modules are still text-only. REMAINS DEBT. |  |
| backend/src/auth/bff-web-session.http.spec.ts | 325 | backend/src/app.module.ts | topology | TOPOLOGY marker (AppModule APP_GUARD registration and conditional BFF wiring). |  |
| backend/src/auth/public-surface-allowlist.G25.spec.ts | 145 | dynamic production corpus | class sweep | CLASS marker: the test enumerates its corpus, so a newly added sibling is swept too. | enumerates every backend production source to derive the public route surface and asserts it equals the allowlist |
| backend/src/auth/role-grants/role-grant.resolver.BP-REVOCATION-001.spec.ts | 69 | dynamic production corpus | class sweep | CLASS marker: the test enumerates its corpus, so a newly added sibling is swept too. | enumerates every role-grants production file and asserts none sources grants from the role rank map |
| backend/src/auth/web-credentials/fr-004-channel-guard-registered.spec.ts | 34 | backend/src/app.module.ts | topology | TOPOLOGY marker (AppModule APP_GUARD/APP_INTERCEPTOR registration order); added exact import-binding assertion for the registered class (two classes share the CredentialChannelGuard name). |  |
| backend/src/auth/web-credentials/fr-008-unsafe-cookie-request-policy.spec.ts | 174 | backend/src/app.module.ts | topology | TOPOLOGY marker (AppModule APP_GUARD/APP_INTERCEPTOR registration order); added exact import-binding assertion for the registered class. |  |
| backend/src/clinic-visits/clinical-release.FR-009.spec.ts | 147 | dynamic production corpus | class sweep | CLASS marker: the test enumerates its corpus, so a newly added sibling is swept too. | enumerates every backend controller and asserts each clinical-routed controller is on the release-guarded list |
| backend/src/clinic-visits/clinical-release.FR-009.spec.ts | 238 | backend/src/app.module.ts | topology | TOPOLOGY marker (AppModule APP_GUARD/APP_INTERCEPTOR registration order); added exact import-binding assertion for the registered class. |  |
| backend/src/clinic-visits/clinical-release.FR-009.spec.ts | 283 | dynamic production corpus | single-subject | Fixed list of sync files; exempted in the checker by the file CLASS marker. The behavioural companion is the existing upsert-service test in the same file (it invokes the service and asserts no clinic_visits branch or data). |  |
| backend/src/clinical-medication/clinical-medication.FR-001.spec.ts | 121 | dynamic production corpus | class sweep | CLASS marker: the test enumerates its corpus, so a newly added sibling is swept too. | enumerates every backend source and asserts the medication tables are referenced only inside the clinical-medication module boundary |
| backend/src/clinical-medication/clinical-medication.FR-001.spec.ts | 129 | dynamic production corpus | single-subject | Fixed CLINICAL_READ_BOUNDARY list; the checker exempts it through the file CLASS marker. OPEN: no behavioural companion added for the read-boundary helpers. |  |
| backend/src/clinical-referrals/clinical-referral.US-07.7.spec.ts | 286 | dynamic production corpus | class sweep | CLASS marker: the test enumerates its corpus, so a newly added sibling is swept too. | enumerates every clinical-referrals production file and asserts none defines a receipt state literal |
| backend/src/common/api-authority-requirement-proofs.spec.ts | 747 | backend/src/app.module.ts | topology | TOPOLOGY marker (AppModule APP_GUARD/APP_INTERCEPTOR registration order); added exact import-binding assertion for the registered class. |  |
| backend/src/common/capabilities/counseling.capabilities.spec.ts | 41 | dynamic production corpus | class sweep | CLASS marker: the test enumerates its corpus, so a newly added sibling is swept too. | enumerates every counseling production file and asserts every COUNSELING_CAPABILITY handle it uses exists in the vocabulary |
| backend/src/common/controller-contract-invariants.spec.ts | 869 | dynamic production corpus | class sweep | CLASS marker: the test enumerates its corpus, so a newly added sibling is swept too. | enumerates every controller and every ux-journeys policy file and asserts the contract invariant holds for each sibling |
| backend/src/common/controller-contract-invariants.spec.ts | 1017 | dynamic production corpus | class sweep | CLASS marker: the test enumerates its corpus, so a newly added sibling is swept too. | enumerates every controller and every ux-journeys policy file and asserts the contract invariant holds for each sibling |
| backend/src/common/durable-process/fr-016-idempotency-effect-contract.spec.ts | 132 | backend/src/app.module.ts | topology | TOPOLOGY marker (AppModule APP_INTERCEPTOR registration); the same test already checks interceptor metadata on every mutation handler. |  |
| backend/src/common/durable-process/fr-017-durable-claim.spec.ts | 88 | dynamic production corpus | class sweep | CLASS marker: the test enumerates its corpus, so a newly added sibling is swept too. | enumerates every feature-15 module source and asserts no file contains a fire-and-forget write or swallowed failure |
| backend/src/common/fr-001-no-hand-rolled-primitives.spec.ts | 89 | dynamic production corpus | class sweep | CLASS marker: the test enumerates its corpus, so a newly added sibling is swept too. | walks every backend production source and asserts none hand-rolls a cryptographic primitive outside the allowlist |
| backend/src/common/fr-002-operator-content-denied.spec.ts | 266 | dynamic production corpus | single-subject | Reads made static; companion invokes logTenantUpdate, logSubscriptionPlanDeletion and insertEntitlementDenial and asserts the emitted resource types equal CONTROL_PLANE_AUDIT_RESOURCE_TYPES; the tenant-less plan deletion writes nothing. Checker: companion. |  |
| backend/src/common/fr-020-no-direct-secret-env.spec.ts | 69 | dynamic production corpus | class sweep | CLASS marker: the test enumerates its corpus, so a newly added sibling is swept too. | walks every backend production source and asserts no file outside config reads an inventoried secret from process.env |
| backend/src/common/fr-020-no-direct-secret-env.spec.ts | 96 | backend/src/identity/identity-invitation-token.helper.ts | single-subject | Companion: digestInvitationContact follows ENCRYPTION_KEY changes and throws without it. Checker: companion. Mutation-proved. |  |
| backend/src/common/fr-020-no-direct-secret-env.spec.ts | 99 | backend/src/common/purpose-keys.helper.ts | single-subject | Companion: purposeKey equals derivePurposeKey(ENCRYPTION_KEY) and fails closed with only SUPABASE_JWT_SECRET set. Checker: companion. Mutation-proved. |  |
| backend/src/common/guards/FR-004.attendance-journey-denied.spec.ts | 46 | dynamic production corpus | class sweep | CLASS marker: the test enumerates its corpus, so a newly added sibling is swept too. | walks every attendance controller and asserts each tagged controller carries only the attendance release journey |
| backend/src/common/guards/FR-004.attendance-journey-denied.spec.ts | 52 | dynamic production corpus | class sweep | CLASS marker: the test enumerates its corpus, so a newly added sibling is swept too. | walks every attendance controller and asserts each tagged controller carries only the attendance release journey |
| backend/src/common/guards/release-pregate-throttler.guard.spec.ts | 73 | backend/src/app.module.ts | topology | TOPOLOGY marker (AppModule APP_GUARD/APP_INTERCEPTOR registration order); added exact import-binding assertion for the registered class. |  |
| backend/src/common/provider-card-canary.helper.spec.ts | 41 | dynamic production corpus | single-subject | DTO read made static; companion validates every exported provider DTO with whitelist plus forbidNonWhitelisted and asserts card, CVV and expiry fields are refused, and that no Swagger-declared property is a card field. Checker: companion. |  |
| backend/src/common/security-content/fr-005-endpoint-conformance.spec.ts | 89 | dynamic production corpus | class sweep | CLASS marker: the test enumerates its corpus, so a newly added sibling is swept too. | enumerates every backend production source and asserts each endpoint, DTO and validation pipe conforms to the FR-005 rules |
| backend/src/common/security-content/fr-005-endpoint-conformance.spec.ts | 339 | dynamic production corpus | class sweep | CLASS marker: the test enumerates its corpus, so a newly added sibling is swept too. | enumerates every backend production source and asserts each endpoint, DTO and validation pipe conforms to the FR-005 rules |
| backend/src/common/security-content/fr-014-list-pagination-caps.spec.ts | 160 | backend/src/app-setup.ts | single-subject | Companion boots a Nest app through the real configureApp and asserts a 1 MB+ JSON body gets 413 while a small body reaches the handler. Checker: companion. Mutation-proved (parser order swap: Expected 413, Received 201). |  |
| backend/src/common/security-content/fr-014-list-pagination-caps.spec.ts | 174 | dynamic production corpus | class sweep | CLASS marker: the test enumerates its corpus, so a newly added sibling is swept too. | enumerates every backend production source and asserts each multipart interceptor has limits and none raises maxHeaderSize |
| backend/src/common/security-content/fr-014-list-pagination-caps.spec.ts | 182 | dynamic production corpus | class sweep | CLASS marker: the test enumerates its corpus, so a newly added sibling is swept too. | enumerates every backend production source and asserts each multipart interceptor has limits and none raises maxHeaderSize |
| backend/src/common/validation/authority-field-declaration-truth.spec.ts | 68 | dynamic production corpus | class sweep | CLASS marker: the test enumerates its corpus, so a newly added sibling is swept too. | enumerates every declared authority-field exception against the production source corpus and asserts each names real code |
| backend/src/common/validation/openapi-projected-response.spec.ts | 50 | dynamic production corpus | class sweep | CLASS marker: the test enumerates its corpus, so a newly added sibling is swept too. | enumerates every backend production source and asserts each ProjectedResponse binding is projected in the OpenAPI document |
| backend/src/common/validation/openapi-projected-response.spec.ts | 62 | backend/src/auth/auth.module.ts | topology | TOPOLOGY marker (AuthModule controller registration); the same test also asserts the OpenAPI document has no impersonation path. |  |
| backend/src/common/validation/response-projection-route-wide.spec.ts | 54 | dynamic production corpus | class sweep | CLASS marker: the test enumerates its corpus, so a newly added sibling is swept too. | enumerates every backend controller and asserts each route handler is response-projected |
| backend/src/communication/communication-disclosure-minimisation.spec.ts | 246 | dynamic production corpus | class sweep | CLASS marker: the test enumerates its corpus, so a newly added sibling is swept too. | enumerates every communication, notification and messages source and asserts none discloses a forbidden field |
| backend/src/communication/cross-cutting/fr-026.spec.ts | 133 | dynamic production corpus | single-subject | Named DTO list; the checker exempts it through the file CLASS marker. Companion added: each named DTO class is loaded and validated without intent_id and with a malformed intent_id, and both are refused. |  |
| backend/src/communication/cross-cutting/fr-026.spec.ts | 142 | dynamic production corpus | class sweep | CLASS marker: the test enumerates its corpus, so a newly added sibling is swept too. | enumerates every feature-09 DTO file and asserts each mutation-shaped DTO class carries intent_id |
| backend/src/communication/sms/FR-017.sms-provider-decision-gate.spec.ts | 288 | dynamic production corpus | topology | TOPOLOGY marker (import wiring between the email modules and the SMS gate). |  |
| backend/src/communication/us-09-5-disclosure.spec.ts | 218 | dynamic production corpus | class sweep | CLASS marker: the test enumerates its corpus, so a newly added sibling is swept too. | enumerates every communication, notification and messages source and asserts none records non-response as a risk label |
| backend/src/counseling/FR-007.capability-plus-assignment.spec.ts | 94 | dynamic production corpus | class sweep | CLASS marker: the test enumerates its corpus, so a newly added sibling is swept too. | enumerates every counseling controller and asserts none names COUNSELING_ROLES or a role label |
| backend/src/departments/departments.controller.spec.ts | 351 | dynamic production corpus | topology | TOPOLOGY marker: reads sibling spec files to check acceptance-manifest titles (a repository artifact, not production code). |  |
| backend/src/departments/departments.service.spec.ts | 1050 | dynamic production corpus | topology | TOPOLOGY marker: reads sibling spec files to check acceptance-manifest titles (a repository artifact, not production code). |  |
| backend/src/disciplinary/conduct/US-60.1.triage-before-investigation.spec.ts | 154 | dynamic production corpus | single-subject | Companion added in the sibling conduct-protective-measure.service.spec.ts: recording a measure touches only the measure, audit, incident and student models and writes no learner_status. The measure-review service and the investigation gate are still text-only here. REMAINS DEBT (the checker counts only same-file companions). |  |
| backend/src/files/file-lifecycle-policy.helper.spec.ts | 87 | backend/src/files/files-storage.service.ts | single-subject | Companion invokes FilesStorageService.getSignedDownloadUrl and asserts createSignedUrl receives READ_CAPABILITY_RESIDUAL_LIFETIME_SECONDS and a provider refusal yields no link. Checker: companion. |  |
| backend/src/files/fr-011-issuance-not-from-upload-status.spec.ts | 174 | dynamic production corpus | single-subject | Reads made static; companion runs request, generate, issue, list, readArtifact and findScopedDocument through a recording Prisma proxy, asserts file_records is never touched and an upload id is NOT_FOUND. Checker: companion. |  |
| backend/src/files/g45-upload-path-census.spec.ts | 229 | dynamic production corpus | class sweep | CLASS marker: the test enumerates its corpus, so a newly added sibling is swept too. | enumerates every backend controller to discover upload-lifecycle routes and asserts each is refused in the release profile |
| backend/src/finance-adjustments/finance-adjustments.row-proof-w15-feature-18.spec.ts | 215 | dynamic production corpus | not a production read | The read is of rows/*.spec.ts (a test file), which the dynamic heuristic matched on the identifier name `file`. Renamed to rowSpecPath, so it is no longer counted. The assertion is unchanged. |  |
| backend/src/finance-adjustments/legacy/FR-009.legacy-currency.spec.ts | 105 | backend/src/finance/payments-plans.service.ts | single-subject | Companion invokes PaymentsPlansService.createPaymentPlan: the stored and queried currency is the invoice currency (KES for a client kes), and a different client currency is refused before any transaction. Checker: companion. |  |
| backend/src/finance-collection/finance-audit-atomicity.fr-004.spec.ts | 158 | dynamic production corpus | single-subject | Existing behavioural rollback companions in the same file cover allocation, credit, reversal, waiver, dispute, refund and credit-note redemption. The fee item, fee policy, publish, obligation batch/issue, legacy bulk issue and fee-structure writers are still text-only. REMAINS DEBT. |  |
| backend/src/grades/FR-006.grade-max-exact.spec.ts | 150 | backend/src/assessments/assessment-read.helper.ts | single-subject | Companion invokes getReadableStatistics, asserts the SQL it sends filters on max_marks_exact, never bare max_marks, and checks the mapped pass/fail counts and the empty result. Checker: companion. |  |
| backend/src/grades/transcript-gpa-no-default-scale.spec.ts | 39 | dynamic production corpus | class sweep | CLASS marker: the test enumerates its corpus, so a newly added sibling is swept too. | enumerates every non-test backend source and asserts none carries a default grading table, scale, fee or threshold |
| backend/src/grades/transcript-gpa-no-default-scale.spec.ts | 46 | dynamic production corpus | class sweep | CLASS marker: the test enumerates its corpus, so a newly added sibling is swept too. | enumerates every non-test backend source and asserts none carries a default grading table, scale, fee or threshold |
| backend/src/grades/transcript-gpa-no-default-scale.spec.ts | 60 | dynamic production corpus | class sweep | CLASS marker: the test enumerates its corpus, so a newly added sibling is swept too. | enumerates every non-test backend source and asserts none carries a default grading table, scale, fee or threshold |
| backend/src/identity/identity-FR-005-O-21-2-legacy-inventory.spec.ts | 192 | dynamic production corpus | single-subject | Reads made static; companion constructs the four legacy controllers directly and asserts each O-21-2 handler throws RELEASE_OPERATION_DISABLED and touches no dependency. Checker: companion. |  |
| backend/src/identity/identity-FR-005-O-21-2-legacy-inventory.spec.ts | 202 | dynamic production corpus | single-subject | Same companion as above (onboarding and invitations controllers). Checker: companion. |  |
| backend/src/identity/identity-FR-006-FR-010.spec.ts | 31 | dynamic production corpus | class sweep | CLASS marker: the test enumerates its corpus, so a newly added sibling is swept too. | walks every identity production source and DTO and asserts none filters or identifies a party by contact value |
| backend/src/identity/identity-FR-006-FR-010.spec.ts | 40 | dynamic production corpus | class sweep | CLASS marker: the test enumerates its corpus, so a newly added sibling is swept too. | walks every identity production source and DTO and asserts none filters or identifies a party by contact value |
| backend/src/identity/identity-FR-025.spec.ts | 150 | dynamic production corpus | class sweep | CLASS marker: the test enumerates its corpus, so a newly added sibling is swept too. | enumerates every backend production source and asserts none carries a forbidden feature-21 legacy pattern |
| backend/src/integrations/provider-callback-route-scan.spec.ts | 42 | dynamic production corpus | class sweep | CLASS marker: the test enumerates its corpus, so a newly added sibling is swept too. | enumerates every backend controller and asserts each public route is on the provider callback allowlist |
| backend/src/learner-membership/FR-009.progression-human-transitions.spec.ts | 52 | dynamic production corpus | class sweep | CLASS marker: the test enumerates its corpus, so a newly added sibling is swept too. | enumerates every learner-membership production file and asserts none reads scores, attendance, balances or model outputs |
| backend/src/learner-membership/proof/BP-GLOBAL-AC-005.FR-006.proof.spec.ts | 45 | dynamic production corpus | class sweep | CLASS marker: the test enumerates its corpus, so a newly added sibling is swept too. | walks every production source outside learner-membership and asserts none names an owned table or operation id |
| backend/src/library/library-loss-fr-018.spec.ts | 158 | dynamic production corpus | class sweep | CLASS marker: the test enumerates its corpus, so a newly added sibling is swept too. | enumerates every backend production source and asserts only the named writers touch loss or fine tables and no scheduled job does |
| backend/src/library/library-loss-fr-018.spec.ts | 214 | dynamic production corpus | class sweep | CLASS marker: the test enumerates its corpus, so a newly added sibling is swept too. | enumerates every backend production source and asserts only the named writers touch loss or fine tables and no scheduled job does |
| backend/src/library/library-loss-fr-018.spec.ts | 231 | dynamic production corpus | class sweep | CLASS marker: the test enumerates its corpus, so a newly added sibling is swept too. | enumerates every backend production source and asserts only the named writers touch loss or fine tables and no scheduled job does |
| backend/src/locale-policy/locale-policy.FR-006.spec.ts | 35 | backend/src/locale-policy/locale-policy-operations.catalogue.ts | single-subject | Companion invokes operationAdmitted and localePolicyOperation for every operation, and an unknown or offline id throws. Checker: companion. Mutation-proved. |  |
| backend/src/locale-policy/locale-policy.FR-006.spec.ts | 54 | dynamic production corpus | class sweep | CLASS marker: the test enumerates its corpus, so a newly added sibling is swept too. | enumerates every locale-policy production file and asserts none defines an offline pack, sync table or offline operation |
| backend/src/locale-policy/locale-policy.FR-010.spec.ts | 60 | dynamic production corpus | class sweep | CLASS marker: the test enumerates its corpus, so a newly added sibling is swept too. | enumerates every locale-policy production file and asserts none hard-codes a review deadline |
| backend/src/locale-policy/locale-policy.FR-016.spec.ts | 126 | dynamic production corpus | class sweep | CLASS marker: the test enumerates its corpus, so a newly added sibling is swept too. | enumerates every backend production source and asserts the dangerousness refusal appears only at the named refusal sites |
| backend/src/platform/platform-system-custody.spec.ts | 37 | dynamic production corpus | single-subject | Reads made static; companion invokes HealthController.getHealth, getDetailedHealth and HealthAdminController.checkRlsPolicies and asserts no custody, profile or legacy-credential key in any response. Checker: companion. |  |
| backend/src/principal/fr-014-support-elevation-disabled.spec.ts | 86 | dynamic production corpus | class sweep | CLASS marker: the test enumerates its corpus, so a newly added sibling is swept too. | enumerates every backend production source and asserts none reads or writes the support_elevations table |
| backend/src/release-control/release-control-adr007-subordination.spec.ts | 232 | backend/src/app.module.ts | topology | TOPOLOGY marker (AppModule APP_GUARD registration order). |  |
| backend/src/staff/fr-012-hr-payroll-separation.spec.ts | 201 | dynamic production corpus | class sweep | CLASS marker: the test enumerates its corpus, so a newly added sibling is swept too. | enumerates every scheduled backend source and asserts none names a payroll model or route |
| backend/src/subscriptions/lifecycle/saas-legacy-clock-retirement.fr-009.spec.ts | 61 | backend/src/subscriptions/subscription-lifecycle.service.ts | single-subject | Companion runs SubscriptionLifecycleService.handleExpiration and asserts it counts overdue actives, writes only expired and never past_due, and calls no update. Checker: companion. |  |
| backend/src/subscriptions/release/release-operation-guard.us-93-2.spec.ts | 68 | backend/src/entitlements/entitlements-subscription.controller.ts | topology | TOPOLOGY marker (OpenAPI route exclusion of the prototype bindings). |  |
| backend/src/subscriptions/subscription-cron.controller.spec.ts | 148 | dynamic production corpus | single-subject | Reads made static; companion runs a real SubscriptionCronController over a real SubscriptionLifecycleService with a recording Prisma proxy and asserts no subscription_terms or collection_intents access. Checker: companion. |  |
| backend/src/tertiary/tertiary-enrolment.service.spec.ts | 328 | dynamic production corpus | class sweep | CLASS marker: the test enumerates its corpus, so a newly added sibling is swept too. | enumerates every tertiary controller and asserts none accepts an admission number as a route input |
| backend/src/tvet/institution-model-sc-001.spec.ts | 55 | dynamic production corpus | not a production read | The read is of anchor spec files; the identifier was renamed (anchorSpecPath), so the dynamic heuristic no longer counts it. The assertion is unchanged. |  |
| backend/src/tvet/tvet-placement-adversarial.us-92-8.spec.ts | 82 | dynamic production corpus | class sweep | CLASS marker: the test enumerates its corpus, so a newly added sibling is swept too. | enumerates every placement and logbook family file and asserts none imports from the research-supervision family |
| backend/src/tvet/tvet-placement-adversarial.us-92-8.spec.ts | 96 | dynamic production corpus | not a production read | Reads two spec files by name; the loop variable was renamed (specName). The assertion is unchanged. |  |
| apps/portal/src/components/identity/__tests__/identity-FR-007.test.tsx | 293 | dynamic production corpus | class sweep | CLASS marker: the test enumerates its corpus, so a newly added sibling is swept too. | every identity component, page and API source uses MUI only, no provider SDK and no browser storage |
| apps/portal/src/lib/auth/fr-002-no-direct-provider-auth.test.ts | 75 | dynamic production corpus | class sweep | CLASS marker: the test enumerates its corpus, so a newly added sibling is swept too. | no portal production source makes a direct supabase.auth credential or session call |
| apps/portal/src/lib/session-replay/fr-019-replay-default-off.test.ts | 26 | backend/src/session-replay/session-replay.policy.ts | topology | TOPOLOGY marker: parity with the backend-published replay contract, which the portal cannot import. The portal module is invoked behaviourally in the same file. |  |
| apps/portal/src/lib/session-replay/fr-020-replay-allowlist-canaries.test.ts | 24 | backend/src/session-replay/session-replay.policy.ts | topology | TOPOLOGY marker; added a non-vacuity assertion that the parsed block is the backend `export const CANARY_PATTERNS` and is not empty. |  |
| apps/portal/src/lib/session-replay/us-42-8-replay-off-by-default.test.ts | 22 | backend/src/session-replay/session-replay.policy.ts | topology | TOPOLOGY marker; added a non-vacuity assertion that the backend exports REPLAY_PRIVACY_SIGNALS. |  |
| apps/portal/src/lib/web-session/inv-authz-044-platform-elevation-purposes.test.ts | 29 | backend/src/auth/web-credentials/session-elevation.policy.ts | topology | TOPOLOGY marker; added a non-vacuity assertion that the backend exports ELEVATION_PURPOSES. |  |
| apps/portal/src/lib/web-session/us-42-1-mfa-ceremony-via-bff.test.ts | 129 | dynamic production corpus | topology | TOPOLOGY marker (import wiring of the ceremony screens); added an import check for passkey and OAuth client libraries. |  |
| apps/portal/src/pages/finance/collection/collection-online-only.fr-006.test.ts | 221 | dynamic production corpus | class sweep | CLASS marker: the test enumerates its corpus, so a newly added sibling is swept too. | no public asset installs a fetch handler, writes Cache Storage or names a collection path |
| apps/portal/src/pages/finance/collection/collection-online-only.fr-006.test.ts | 230 | apps/portal/src/main.tsx | topology | TOPOLOGY marker (main.tsx entry wiring registers no service worker). |  |
| apps/portal/src/pages/hr/work-leave/leave/__tests__/US-43.7.legacy-retired.test.tsx | 24 | apps/portal/src/routes/shared.routes.imports.ts | topology | TOPOLOGY marker (route table). |  |
| apps/portal/src/pages/hr/work-leave/leave/__tests__/US-43.7.legacy-retired.test.tsx | 26 | apps/portal/src/routes/admin.routes.tsx | topology | TOPOLOGY marker (route table). |  |
| apps/portal/src/pages/settings/integrations-settings/US-73.2.test.ts | 16 | backend/src/integrations/provider-custody.helper.ts | topology | TOPOLOGY marker (the backend OAuth return route equals the mounted portal route). |  |
| apps/portal/src/pages/settings/integrations-settings/US-73.2.test.ts | 20 | apps/portal/src/routes/shared.routes.tsx | topology | TOPOLOGY marker (route table). |  |
| apps/portal/src/pages/settings/integrations-settings/US-73.2.test.ts | 21 | apps/portal/src/App.tsx | topology | TOPOLOGY marker (App.tsx has no basename). |  |
| apps/portal/src/pages/university/department-chair/SC-001.test.tsx | 36 | dynamic production corpus | not a production read | Reads anchor test files; the identifier was renamed (anchorSpecPath). The assertion is unchanged. |  |
| apps/portal/src/pages/us-05-3-accept-invitation-bff.test.tsx | 236 | dynamic production corpus | topology | TOPOLOGY marker (import wiring); added a direct @supabase/supabase-js import check that the alias check missed. The same file renders the pages with a trapping provider-Auth mock. |  |
| apps/portal/src/tests/auth/bff-route-contract.test.ts | 14 | dynamic production corpus | topology | TOPOLOGY marker (self-host Caddyfile routing config). |  |
| apps/portal/src/tests/components/staff/identity-FR-019-FR-020-legacy-surfaces.test.tsx | 81 | dynamic production corpus | topology | TOPOLOGY marker (import wiring); added a check that the legacy @/hooks/useSetup module is not imported. AcceptInvitation is rendered behaviourally in the same file. |  |
| apps/portal/src/tests/features/feature-18/FR-006.test.ts | 35 | dynamic production corpus | class sweep | CLASS marker: the test enumerates its corpus, so a newly added sibling is swept too. | no offline-queue writer in portal sources names a finance or aid route |
| apps/portal/src/tests/features/feature-57/FR-029.portal-offline-purge.test.ts | 112 | apps/portal/src/main.tsx | topology | TOPOLOGY marker (main.tsx wiring runs the purge before createRoot); the same test runs the purge behaviourally. |  |
| apps/portal/src/tests/features/feature-57/FR-029.portal-offline-purge.test.ts | 139 | apps/portal/src/main.tsx | topology | TOPOLOGY marker (main.tsx first import is retire-legacy-sw); the same test unregisters workers behaviourally. |  |
| apps/portal/src/tests/lib/bff/web-session.FR-005.test.ts | 284 | dynamic production corpus | single-subject | Reads made static against the four modules the file already invokes (client, contract, adapter, session mode), with a trapping supabase mock and a Web Storage test. Checker: companion. |  |
| apps/portal/src/tests/lib/offline/feature-27-fr-008-portal-queue-retirement.row-proofs.test.ts | 123 | apps/portal/src/main.tsx | topology | TOPOLOGY marker (main.tsx entry import wiring); the same test drives retire-legacy-sw behaviourally. |  |
| apps/portal/src/tests/lib/offline/feature-27-fr-008-portal-queue-retirement.row-proofs.test.ts | 144 | dynamic production corpus | class sweep | CLASS marker: the test enumerates its corpus, so a newly added sibling is swept too. | no portal production source imports the retired queue, replay or IndexedDB modules |
| apps/portal/src/tests/lib/offline/fr004-no-private-cache.test.ts | 64 | dynamic production corpus | class sweep | CLASS marker: the test enumerates its corpus, so a newly added sibling is swept too. | no portal production source registers a worker, writes Cache Storage, imports the cache strategy or opens IndexedDB |
| apps/portal/src/tests/lib/offline/fr004-no-private-cache.test.ts | 70 | apps/portal/src/main.tsx | topology | TOPOLOGY marker (main.tsx start-up wiring). |  |
| apps/portal/src/tests/lib/offline/fr004-no-private-cache.test.ts | 105 | dynamic production corpus | class sweep | CLASS marker: the test enumerates its corpus, so a newly added sibling is swept too. | no portal production source registers a worker, writes Cache Storage, imports the cache strategy or opens IndexedDB |
| apps/portal/src/tests/lib/offline/fr004-no-private-cache.test.ts | 114 | dynamic production corpus | class sweep | CLASS marker: the test enumerates its corpus, so a newly added sibling is swept too. | no portal production source registers a worker, writes Cache Storage, imports the cache strategy or opens IndexedDB |
| apps/portal/src/tests/lib/offline/fr004-no-private-cache.test.ts | 123 | dynamic production corpus | class sweep | CLASS marker: the test enumerates its corpus, so a newly added sibling is swept too. | no portal production source registers a worker, writes Cache Storage, imports the cache strategy or opens IndexedDB |
| apps/portal/src/tests/pages/communication/us-09.3-emergency-console.test.tsx | 136 | apps/portal/src/pages/messaging/MessageThread.tsx | single-subject | Companion renders the real MessageThread and asserts no link, button or text into the emergency console. Checker: companion. Mutation-proved: an obfuscated link kept the text check green and failed the companion. |  |
| apps/portal/src/tests/pages/settings/locale-policy/LocalePolicy.FR-006.test.tsx | 66 | dynamic production corpus | single-subject | Reads made static; companion renders all three screens and OfflineBanner, calls fetchLevelStructures and asserts the live local and session stores are never read or written. Checker: companion. Mutation-proved. |  |
| apps/portal/src/tests/pwa-offline/fr-011-pwa-mode-switch.test.ts | 109 | apps/portal/src/main.tsx | topology | TOPOLOGY marker (main.tsx entry wiring). |  |
| apps/portal/src/tests/pwa-offline/fr-011-pwa-mode-switch.test.ts | 110 | apps/portal/src/retire-legacy-sw.ts | topology | TOPOLOGY marker (retire-legacy-sw import-time wiring of enforcePwaModeOff). |  |
| apps/portal/src/tests/security/fr-004-upload-states.test.tsx | 148 | apps/portal/src/pages/admin/DocumentManager.tsx | single-subject | Companion renders the real DocumentManager: an image document renders with no img, iframe, embed or object, and upload is disabled offline with the offline message. Checker: companion. Mutation-proved. |  |
| apps/portal/src/tests/security/lms-analytics-offline-fr-012.test.ts | 51 | dynamic production corpus | class sweep | CLASS marker: the test enumerates its corpus, so a newly added sibling is swept too. | no analytics, cue, recognition or contest source writes device storage |
| apps/portal/src/tests/security/lms-analytics-offline-fr-012.test.ts | 64 | dynamic production corpus | class sweep | CLASS marker: the test enumerates its corpus, so a newly added sibling is swept too. | no analytics, cue, recognition or contest source writes device storage |
| apps/portal/src/tests/security/us-79-2-safe-url.test.ts | 111 | dynamic production corpus | class sweep | CLASS marker: the test enumerates its corpus, so a newly added sibling is swept too. | every blank-target link or window.open in portal source carries noopener |
| apps/portal/src/tests/security/us-79-2-safe-url.test.ts | 126 | dynamic production corpus | class sweep | CLASS marker: the test enumerates its corpus, so a newly added sibling is swept too. | every blank-target link or window.open in portal source carries noopener |
| apps/flutter/test/core/auth/f9_reinstall_purge_test.dart | 138 | apps/flutter/lib/app_bootstrap.dart | topology | TOPOLOGY marker (app_bootstrap delegation order); added an assertion that the purge is imported from install_marker.dart. The purge itself is invoked behaviourally in the same file. |  |
| apps/flutter/test/core/auth/feature_42_credentials_test.dart | 163 | dynamic production corpus | class sweep | CLASS marker: the test enumerates its corpus, so a newly added sibling is swept too. | no Dart file under lib calls Supabase business APIs |
| apps/flutter/test/core/auth/fr_022_single_session_authority_test.dart | 187 | dynamic production corpus | class sweep | CLASS marker: the test enumerates its corpus, so a newly added sibling is swept too. | no Dart file under lib reads or writes a second token store |
| apps/flutter/test/core/database/local_store_key_test.dart | 226 | apps/flutter/lib/core/database/local_store_key.dart | topology | TOPOLOGY marker (custodian dependency wiring); added a closed import-directive allowlist. Mutation-proved: a dart:developer import passed the old denylist and fails the allowlist. |  |
| apps/flutter/test/core/session_replay/us_42_8_replay_off_by_default_test.dart | 84 | apps/flutter/lib/core/monitoring/sentry_privacy.dart | single-subject | Companion applies the real applySentryPrivacyOptions to flipped SentryFlutterOptions and asserts screenshots and replay are off. Mutation-proved. REMAINS DEBT: the Dart detector has no exact-subject invocation rule, so it cannot count this companion. |  |
| apps/flutter/test/features/security/conduct_draft_triggers_fr018_test.dart | 396 | dynamic production corpus | class sweep | CLASS marker: the test enumerates its corpus, so a newly added sibling is swept too. | the conduct purge is called only from the four named custody paths across lib |
| apps/flutter/test/features/security_trust/fr_015_018_native_transport_trust_row_proof_test.dart | 228 | apps/flutter/lib/core/api/api_client.dart | topology | TOPOLOGY marker (ApiClient keeps the platform adapter); the same test does a live TLS handshake against the real client. |  |
| apps/flutter/test/features/security_trust/fr_015_transport_trust_interceptor_test.dart | 192 | apps/flutter/lib/core/api/api_client.dart | topology | TOPOLOGY marker (adapter wiring); added an assertion that ApiClient imports the trust interceptor module. The interceptor order is checked behaviourally in the same file. |  |
| apps/flutter/test/sync/feature57_native_rows_e_2_test.dart | 27 | dynamic production corpus | class sweep | CLASS marker: the test enumerates its corpus, so a newly added sibling is swept too. | no hand-written lib literal or shipped ARB entry claims an unproven offline transport |

## Remaining debt and why

- `backend/src/assignments/journey/legacy/lms-assignment-legacy-fr-012.spec.ts`:
  the fixed list of six modules. A behavioural companion covers the policy
  helper and the legacy submit helper. The four other modules
  (submissions service, dual-write helper, result helper, attempt
  submit/write) are not yet invoked.
- `backend/src/disciplinary/conduct/US-60.1.triage-before-investigation.spec.ts`:
  the companion for the protective-measure service is in the sibling spec,
  and the checker counts only same-file companions. The measure-review
  service and the investigation gate have no companion yet.
- `backend/src/finance-collection/finance-audit-atomicity.fr-004.spec.ts`:
  seven of the thirteen protected writers have behavioural rollback proofs in
  the file. Six writers are still text-only.
- `apps/flutter/test/core/session_replay/us_42_8_replay_off_by_default_test.dart`:
  a behavioural companion exists and is mutation-proved. The Dart detector
  has no exact-subject invocation rule, so only a marker or feeding the text
  to a production analyser would clear it. This is a detector limitation,
  not a missing proof.
- Not a behavioural companion, but exempted by a legitimate CLASS marker in
  the same file: `clinical-medication.FR-001.spec.ts:129` (the fixed read
  boundary). This is open work.

The baseline could not be tightened (for example,
`controller-contract-invariants.spec.ts` dropped from 1 to 0). The checker's
`--update` only shrinks the baseline and refuses while any file is above
baseline.

## Gate [44] result

```
node scripts/check-behavioural-proofs.mjs --selftest && node scripts/check-behavioural-proofs.mjs
PASS
node scripts/check-cross-surface-source-proofs.mjs --selftest && node scripts/check-cross-surface-source-proofs.mjs
PASS: 16 cross-surface source-proof selftest cases
backend: 6158 tests (floor 1940); 5 debt files / 5 sites; 65 behavioural companions; 71 explicit exemptions
portal: 3248 tests (floor 2460); 5 debt files / 5 sites; 19 behavioural companions; 45 explicit exemptions
marketing: 10 tests (floor 3); 0 debt files / 0 sites; 2 behavioural companions; 0 explicit exemptions
flutter: 590 tests (floor 355); 6 debt files / 20 sites; 0 behavioural companions; 10 explicit exemptions
FAIL: cross-surface source-only proof debt increased (INV-VERIFY-024):
  backend backend/src/assignments/journey/legacy/lms-assignment-legacy-fr-012.spec.ts: 1 > 0
  backend backend/src/disciplinary/conduct/US-60.1.triage-before-investigation.spec.ts: 1 > 0
  backend backend/src/finance-collection/finance-audit-atomicity.fr-004.spec.ts: 1 > 0
  flutter apps/flutter/test/core/session_replay/us_42_8_replay_off_by_default_test.dart: 1 > 0
```

## Verifier addendum (2026-11-27)

The independent verification job finished three of the four remaining files
with same-file behavioural companions. It did not change the checker, its
selftest or its baseline.

- `lms-assignment-legacy-fr-012.spec.ts`: each of the six modules is now run
  with `late_penalty_percent=50` in its data (grade through the submissions
  service, `recordLegacyGrade`, `dualWriteLegacyResult`,
  `LmsAttemptSubmitService.submit`, `writeSubmission`). The six reads are
  static. Mutation-proved: a halved dual-write score, a penalty on the
  lateness fact and a halved legacy grade each fail.
- `US-60.1.triage-before-investigation.spec.ts`: the real
  `ConductProtectiveMeasureService.record`, `ConductMeasureReviewService.review`
  and `assertInvestigationPreconditions` run through one recording Prisma. The
  only writes are the measure, the review and their audit rows. Mutation-proved
  with obfuscated allegation and evidence writes that the text scan cannot see.
- `finance-audit-atomicity.fr-004.spec.ts`: the six text-only writers now run
  with a working audit and with a failing one. The 13 reads are static.
  Mutation-proved: a `.catch()` that swallows the audit failure in each writer
  fails its test, while the source sweep alone stays green.
- `us_42_8_replay_off_by_default_test.dart` is still debt. In
  `analyzeDartSource`, `dartProductionImports` is computed but never compared
  with an occurrence's `targetPath`. A Dart read only counts as a companion when
  it is passed straight into a non-local call. The sentry source text cannot be
  passed to `applySentryPrivacyOptions` in any meaningful way, and a CLASS or
  TOPOLOGY marker would be wrong for a single-subject read. Missing rule: an
  exact-subject invocation rule for Dart. The TypeScript side already has this
  as `invokedImportTargets` matched by `moduleKey`.

The baseline still cannot be tightened. Backend debt fell to 2 files
(`applied-schema-selects.spec.ts`, `openapi-dto-name-collision.spec.ts`), but
`--update` refuses while us_42_8 is above baseline.

```
node scripts/check-cross-surface-source-proofs.mjs --selftest && node scripts/check-cross-surface-source-proofs.mjs
PASS: 16 cross-surface source-proof selftest cases
backend: 6158 tests (floor 1940); 2 debt files / 2 sites; 87 behavioural companions; 71 explicit exemptions
portal: 3248 tests (floor 2460); 5 debt files / 5 sites; 19 behavioural companions; 45 explicit exemptions
marketing: 10 tests (floor 3); 0 debt files / 0 sites; 2 behavioural companions; 0 explicit exemptions
flutter: 590 tests (floor 355); 6 debt files / 20 sites; 0 behavioural companions; 10 explicit exemptions
FAIL: cross-surface source-only proof debt increased (INV-VERIFY-024):
  flutter apps/flutter/test/core/session_replay/us_42_8_replay_off_by_default_test.dart: 1 > 0
```
