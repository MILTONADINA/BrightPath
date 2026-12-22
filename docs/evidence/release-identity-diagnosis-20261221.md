# Release execution-identity diagnosis — 2026-12-21

Verdict: DONE for read-only diagnosis; neither a product fix nor a new live rehearsal.

52 additional first-school portal-call bindings share the pending-tenant execution-identity failure condition. Including the observed status and elevate bindings, the source-bound caller inventory has 54 bindings. The practice manifest recipe selects 65 generic tenant/school identity bindings; 11 have no identified current portal caller and are listed separately. These are conditional source predictions, not 52 observed HTTP failures.

OUT-OF-LANE: backend/src/release-authority/release-authority-bff-session-execution.helper.ts:6-11 and release-authority-execution-registry.helper.ts:226-283,397-410 require authentication/release-authority ownership; backend/src/release-catalogue/release-catalogue.entries.ts:1098-1123,1552-1631 cannot safely be relabelled by the catalogue lane to solve both cases. Operator product elevation needs a reviewed platform execution contract, not another boot exception.

## Scope, source identity and evidence level

Launch HEAD: 1e0d2dc6957d6e3f135b6f129f9caef3ca42e541, branch docs/release-identity-diagnosis-20261221. The initial `git status --short` had no output. Only this evidence file is changed. No product files, catalogue entries, baseline, threshold, migration, signature or lifecycle state are changed.

The earlier live observation is supplied by:

- /Users/milton/Projects/BrightPath-runtime/work/w-ops-release-journey-1221/docs/evidence/release-mode-journey-20261221-r2.md:37-57,73-108,172-182.
- Its adjacent release-mode-journey-20261221-r2-transport.mjs:65-68,92-108 supplies the exact restriction-elevation request shape. It is source, not a credential capture.

That report identifies its backend image's OCI source revision as this HEAD (:40), production mode (:44), accepted setup/login followed by the status 503 (:77-79), the operator elevation 503 (:87), and two EXECUTION_IDENTITY_UNRESOLVED reason lines (:92-93). Those historical results were read, not rerun here. This session uses only read-only source/table probes; no HTTP server, Docker, database, port 8080, hosted service, test suite or owner signing is used.

Specification integrity: ADR-007:784-786 explicitly keeps status out of the three pre-principal operations. INV-SEC-268, PLATFORM_INVARIANTS_SPEC.md:10204-10211, explicitly preserves SCHOOL elevation and separately closed operator prerequisites. INV-AUTHZ-175 (:19618-19632) does not grant operator elevation merely by installing the subscription/offer adapters. A diagnosis must preserve all three boundaries rather than interpret a successful login as school/business admission.

## 1. Where the reason is raised and what execution identity means

The HTTP reason is raised at backend/src/release-authority/release-authority-http-completion.helper.ts:37-41. `resolveExecutionBoundary(boot.execution, context.getHandler(), request)` rejects and its catch invokes `deny(EXECUTION_IDENTITY_UNRESOLVED)`. ReleaseAuthorityGate.completeAdmission delegates there at release-authority-gate.service.ts:126-133. `deny` at :194-198 logs the closed reason and throws the registered refusal. The wire body is defined at backend/src/common/guards/preprincipal-unavailable.helper.ts:4-11: HTTP 503, code RELEASE_AUTHORITY_UNAVAILABLE. The same reason is also used for non-HTTP child/job resolution at release-authority-gate.service.ts:141-145; that is not either observed route.

The gate's execution identity is not the provider user id, a BFF cookie, role label, request-selected tenant, or merely a route's catalogue id. release-authority-execution-boundary.helper.ts:22-40 defines it as:

- server-resolved execution scope (SCHOOL includes tenant_id and leaf_school_id; TENANT, PUBLICATION and CONTROL_PLANE have their own tagged contracts);
- installed surface/channel, authentication class, and `checks: PERMITTED`;
- for applicable child effects, intent/effect identity as well.

Resolution and admission are distinct:

1. A compiled Nest method/template becomes `backend:<METHOD> /api/v1/<template>` at release-authority-gate.helper.ts:106-114. `handlerBindings`, release-catalogue-binding.helper.ts:44-61, derives the same binding from executable decorator metadata.
2. The boot provider installs the registry (release-authority-boot.provider.ts:61). installExecutionRegistry, release-authority-execution-registry.helper.ts:430-445, lazily joins the actual controller handlers and typed catalogue after Nest registration; a policy-less boot installs none.
3. buildExecutionRegistry (:307-415) requires one compiled binding, one matching eligible entry and translatable dependencies (:350-357). Function identity is the registry key, not a caller-supplied operation name. Both observed handlers have eligible AUTHENTICATION_BFF / TENANT_SCHOOL / USER entries and therefore SCHOOL definitions (:50-65,391-410).
4. The normal BFF adapter, release-authority-bff-session-execution.helper.ts:6-11, checks BFF_SESSION and then invokes the SAME attested business identity resolver. That resolver requires a user, a live attached snapshot, userActive, tenantActive, non-revocation, a tenant and (for SCHOOL) one durable leaf (:233-280). Credential-channel provenance comes from the actual BFF intake WeakMap, credential-channel.ts:18-22, not a request field.
5. resolveExecutionBoundary (:78-112,118-122) rejects absent definitions, null/invalid identities and unproved channels. completeHttpAdmission catches all these as EXECUTION_IDENTITY_UNRESOLVED. Only after identity succeeds does it check operation/binding agreement and call the profile decision (:42-51).
6. Manifest membership opens provisional ingress, not identity. decideAdmission, release-authority-decision.helper.ts:106-129, admits provisional ingress if an in-window trusted ENABLED/STAGED manifest lists the operation; actual scope/channel/profile/dependencies/fence are decided later (:131-184). Boot prerequisite admission is a separate exact-operation path, not a scope fallback.

Thus this is neither NOT_CATALOGUED nor a missing handler binding, and changing only manifest membership cannot repair either null identity.

## 2. Status: a pending school's session read reuses business-active liveness

Route: BffWebSessionController.status, backend/src/auth/bff-web-session.controller.ts:102-110. It is AllowWithoutMfa, uses SupabaseGuard, BffRoute('principal') and returns the caller's principal/CSRF projection, bff-web-session.response.ts:120-133.

Catalogue: release-catalogue.entries.ts:1098-1123, `auth.bff.web_session_status`, AUTHENTICATION_BFF / TENANT_SCHOOL / USER, dependency `auth.bff.web_session_login`. The PRE_PRINCIPAL_THROTTLED boot-rule label does NOT add it to the closed pre-principal registry.

The deterministic sufficient failure in the from-zero path is:

- writeProvisioningAggregate creates tenants.status='pending' and subscription_status='pending', tenant-provisioning-aggregate.helper.ts:56-63. The earlier run had not activated a subscription; its activation-offer probe itself was 403 and no offer existed (earlier evidence :86,101,117-118).
- The authentication boundary permits that live pending tenant: tenantLifecycleFromRow, backend/src/auth/tenant-active.guard.ts:102-111, rejects terminal/deactivated states but otherwise returns 'active'. `pending` is not terminal. assertSnapshotTenantActive (:133-147) uses that rule. Successful sign-in does not assert the stronger business-active bit.
- buildRequestAuthorizationSnapshot, request-authorization-snapshot.helper.ts:228-245,303-320, derives the core tenant state using tenantStateFromRow. authorization-snapshot.service.ts:24-39 recognizes only 'active' and 'trial' as core `tenantActive`; 'pending' gives false. subscriptionActive is independently false too, but the identity resolver's immediate failure is tenantActive, not its subscriptionActive field.
- The BFF principal's snapshot is adopted by SupabaseGuard at supabase.guard.ts:31-38,82-84 and request-authorization-snapshot.helper.ts:456-466. AllowWithoutMfa is not itself proof of a missing snapshot: the real authenticator carries one, and the route guard adopts it.
- resolveAttestedHttpIdentity, release-authority-execution-registry.helper.ts:238-241, returns null on `!principal.userActive || !principal.tenantActive`. A fresh pending tenant is enough to fail that expression even with a valid active user, correct grant and one school. The HTTP completion catch then emits the observed reason before sessionStatus executes.

This reconciles the existing school grant and accepted login with the refusal. It does NOT diagnose a missing school grant, wrong password, raw-response ownership or absent compiled adapter. No private snapshot from that torn-down run was captured, so this evidence does not claim tenantActive was its ONLY false field; it proves a sufficient failure mandated by the shipped pending-state creation and state projection.

The executed source-function probe returned:

    DIAG_STATUS pending_tenant_active=false pending_identity=null active_control=SCHOOL

The source-extracted resolveExecutionBoundary and completeHttpAdmission were also executed with a controlled provisional admission and authentication snapshot. They returned the mapped refusal before the selection callback:

    DIAG_HTTP_COMPLETION method=GET path=/api/v1/auth/web-session/status status=503 reason=EXECUTION_IDENTITY_UNRESOLVED selection_called=false

## 3. Elevate: an unbound operator product ceremony falls into a SCHOOL resolver

Route: ElevationCeremonyController.elevate, backend/src/auth/web-ceremonies/elevation-ceremony.controller.ts:55-83. Catalogue entry :1552-1631 is AUTHENTICATION_BFF / TENANT_SCHOOL / USER, with a retained PREREQUISITE table; the installed generic definition is SCHOOL, not a tenant-less platform definition.

The r2 transport calls `elevate('PLATFORM_TENANT_LIFECYCLE')` with NO bound_operation or digest binding (:100). Its elevate function (:65-68) serializes the undefined bound_operation away. It does not send the earlier valid provisioning/invitation/control request binding.

Code path:

1. ReleaseAuthorityGate.admitRestricted first calls ControlPlanePrerequisiteAdmission (:78-85).
2. The elevate route is a prerequisite candidate, but control-plane-prerequisite-admission.helper.ts:96-103 calls prerequisiteBinding and returns false with audit outcome PROFILE_REQUIRED when no valid exact binding exists. prerequisiteBinding, control-plane-prerequisite-binding.helper.ts:43-70, requires the closed bound operation, matching purpose and both correctly shaped digests. A purpose alone is not a boot entitlement.
3. Consequently the SCHOOL manifest's listed elevate binding can open provisional ingress. The prerequisite WeakMap contains no admitted operation for this request, so completeAdmission in that helper (:128-134) returns false and the general HTTP identity resolver runs.
4. A platform operator is deliberately tenant-less. The core snapshot has tenantActive=false (no tenant row), tenantId=null and leafSchoolId=null. The SCHOOL resolver first fails :238-241; even setting that bit true would fail :243-244 and could never legitimately produce SCHOOL. The executed probe demonstrates both failures.
5. completeHttpAdmission:41 maps null resolution to EXECUTION_IDENTITY_UNRESOLVED, before the handler/password/TOTP ceremony runs. This is not a bad TOTP diagnosis.

Earlier operator elevations succeeded because they supplied exact bound prerequisites. The v2 table, boot-policy-v2.helper.ts:75-100, binds PLATFORM_TENANT_LIFECYCLE only to first-school provision. V4 adds cohort-change and administrator-invitation prerequisites, boot-policy-v4.helper.ts:26-33; it does NOT add purpose-only restriction/activation elevation. ADR-007 Amendment 7:17-21,34-47 freezes that separation. The underlying ElevationProofCeremony is capable of purpose-only platform proofs (elevation-proof.helper.ts:112-145; session-elevation.policy.ts:60-74), but that does not install release execution authority for its transport.

The executed source-function probe returned:

    DIAG_ELEVATE operator_identity=null operator_with_tenantActive_true=null
    DIAG_HTTP_COMPLETION method=POST path=/api/v1/auth/web-session/elevate status=503 reason=EXECUTION_IDENTITY_UNRESOLVED selection_called=false

## 4. Why setup-complete and login passed

| Binding | Typed entry and installed definition | Why it differs |
| --- | --- | --- |
| POST /api/v1/auth/web-session/login | entries.ts:1066-1097; AUTHENTICATION_BFF / PUBLICATION / PRE_PRINCIPAL | Closed pre-principal leaf; fixed installed deployment PUBLICATION scope and PORTAL/web-production label, not an authenticated school/business snapshot. |
| POST /api/v1/auth/web-session/setup/complete | entries.ts:3145-3185; AUTHENTICATION_BFF / PUBLICATION / PRE_PRINCIPAL | Explicit installed Amendment-5 setup id, with non-boot signed publication authority; the claim owns tenant/school binding. Not a blanket extension to all authentication routes. |
| GET /api/v1/auth/web-session/status | entries.ts:1098-1123; AUTHENTICATION_BFF / TENANT_SCHOOL / USER | Calls the generic attested SCHOOL resolver and hits the pending-tenant false bit. |
| POST /api/v1/auth/web-session/elevate | entries.ts:1552-1631; AUTHENTICATION_BFF / TENANT_SCHOOL / USER | Only exact boot prerequisites take their separate path; the observed purpose-only operator request falls through and cannot be SCHOOL. |

The registry's PUBLIC/PUBLICATION definition is at release-authority-execution-registry.helper.ts:116-139,378-387. Its scope is supplied by installed deployment identity and reads nothing from the caller. The practice publication recipe names login, refresh, logout, administrator invitation and setup exactly, practice-root-core.cjs:297-310. Status stays on the school side; step-up is not a publication operation just because that route is used during bootstrap.

The December-12 passthrough repair concerns response ownership/fencing, not identity. release-authority-fence.interceptor.ts:81-102 completes admission BEFORE inspecting passthrough ownership and invoking the handler. The current 503 occurs earlier. Historical P8 is documented in docs/evidence/hosted-runbook-rehearsal-20261210-b.md:246-282; reverting that repair or installing a raw-response bypass would solve neither null identity.

## 5. Same-class route census and shell exclusions

Counting contract:

- Evaluate the actual typed catalogue, not regular expressions over entry objects (finance and other entries are factory-built).
- Reproduce practice-root-core.cjs:113-133,296-319 with LIST_A_OPERATION_IDS from first-school-role.catalogue.ts:31-97, its literal TCB_ALLOWED and publication requirements, and its three explicit school step-up additions. This computes the recipe on this source tree, not an uninspected historical manifest file.
- Intersect eligible BUSINESS_HTTP/AUTHENTICATION_BFF tenant/school entries with current portal source paths; review assembled-base callers explicitly. Paths alone are not method proof: the listed citations were checked against their transport wrappers. A client constant may be cited where its transport uses that exact constant.
- Count distinct METHOD + template, not UI widgets, requests, requirement rows or credential channels. Exclude status/elevate from the requested OTHER count.
- Every entry in the table uses the common resolver that rejects pending tenantActive. That predicts EXECUTION_IDENTITY_UNRESOLVED IF authentication/other guards permit it to reach stage two with that pending snapshot and ingress is open. Earlier MFA/capability/entitlement/feature denials can win first; ordinary school business work SHOULD remain closed until legitimately active. This is not a request to enable all these operations.

Executed totals:

    DIAG_TABLES catalogue=157 generic_tenant=116 practice_enabled=72 practice_tenant=65
    DIAG_PORTAL_BOUND other=52 including_status_elevate=54 unbound_candidates=11

### Additional portal-call bindings (52)

| # | Exact binding | Catalogue operation | Portal caller/transport |
| --- | --- | --- | --- |
| 1 | `GET /api/v1/academic-publication/grades/drafts/:assessmentId/cohort` | `publication.grade.draft.cohort.read` | `apps/portal/src/lib/api/academic-publication/grade-drafts.ts:250` |
| 2 | `GET /api/v1/academic-publication/grades/history/:learnerId` | `publication.grade.history.read` | `apps/portal/src/lib/api/academic-publication/grade-publication.ts:203` |
| 3 | `GET /api/v1/academic-publication/grades/published` | `publication.grade.published.read` | `apps/portal/src/lib/api/academic-publication/grade-publication.ts:181` |
| 4 | `GET /api/v1/academic/level-structures/in-force` | `academic.level_structure.in_force` | `apps/portal/src/lib/api/locale-policy.ts:120` |
| 5 | `GET /api/v1/academic/subject-versions/in-force` | `academic.subject.in_force` | `apps/portal/src/lib/api/locale-policy.ts:151` |
| 6 | `GET /api/v1/auth/web-session/mfa/factors` | `auth.bff.web_session_mfa_factors` | `apps/portal/src/lib/api/auth/web-session.ts:119` |
| 7 | `GET /api/v1/finance/corrections` | `finance.correction.list` | `apps/portal/src/lib/api/financial/finance-adjustments/client.ts:151` |
| 8 | `GET /api/v1/finance/corrections/:id` | `finance.correction.get` | `apps/portal/src/lib/api/financial/finance-adjustments/client.ts:157` |
| 9 | `GET /api/v1/finance/ledger-reports/:kind` | `finance.report.view` | `apps/portal/src/lib/api/financial/finance-adjustments/client.ts:171` |
| 10 | `GET /api/v1/finance/reversals` | `finance.reversal.list` | `apps/portal/src/pages/finance/collection/collection-reversal-api.ts:28` |
| 11 | `GET /api/v1/finance/settlements/:id` | `finance.settlement.get` | `apps/portal/src/lib/api/financial/finance-adjustments/client.ts:105` |
| 12 | `PATCH /api/v1/finance/fee-policy-drafts/:id` | `finance.fee_policy_draft.revise` | `apps/portal/src/pages/finance/collection/collection-api.ts:52` |
| 13 | `POST /api/v1/academic-publication/grades/:versionId/corrections` | `publication.grade.correct` | `apps/portal/src/lib/api/academic-publication/grade-publication.ts:155` |
| 14 | `POST /api/v1/academic-publication/grades/:versionId/withdrawal` | `publication.grade.withdraw` | `apps/portal/src/lib/api/academic-publication/grade-publication.ts:168` |
| 15 | `POST /api/v1/academic-publication/grades/submissions` | `publication.grade.submit` | `apps/portal/src/lib/api/academic-publication/grade-drafts.ts:180` |
| 16 | `POST /api/v1/academic/assessments` | `academic.assessment_definition.define` | `apps/portal/src/pages/academic/AssessmentDefinitionForm.tsx:70` |
| 17 | `POST /api/v1/academic/assignments` | `academic.assignment.assign` | `apps/portal/src/lib/api/academic-versions.ts:143` |
| 18 | `POST /api/v1/academic/calendar-years` | `academic.year.create` | `apps/portal/src/hooks/useAcademicData/academic-years.ts:49` |
| 19 | `POST /api/v1/academic/calendars` | `academic.calendar.draft` | `apps/portal/src/lib/api/academic-versions.ts:93` |
| 20 | `POST /api/v1/academic/calendars/:id/publish` | `academic.calendar.publish` | `apps/portal/src/lib/api/academic-versions.ts:106` |
| 21 | `POST /api/v1/academic/cohorts` | `academic.cohort.publish` | `apps/portal/src/lib/api/academic-versions.ts:124` |
| 22 | `POST /api/v1/academic/level-structures` | `academic.level_structure.create` | `apps/portal/src/lib/api/locale-policy.ts:133` |
| 23 | `POST /api/v1/academic/subject-versions` | `academic.subject.create` | `apps/portal/src/lib/api/locale-policy.ts:167` |
| 24 | `POST /api/v1/academic/subject-versions/:id/archive` | `academic.subject.archive` | `apps/portal/src/lib/api/locale-policy.ts:177` |
| 25 | `POST /api/v1/access/role-grants` | `access.role_grant.issue` | `apps/portal/src/pages/admin/role-grants/grants-api.ts:33-35` |
| 26 | `POST /api/v1/access/role-grants/:id/revocations` | `access.role_grant.revoke` | `apps/portal/src/pages/admin/role-grants/grants-api.ts:34` |
| 27 | `POST /api/v1/attendance/commits/:id/corrections` | `attendance.mark.correct` | `apps/portal/src/pages/attendance/correction/AttendanceMarkCorrection.tsx:58` |
| 28 | `POST /api/v1/attendance/configured-sessions` | `attendance.session.open` | `apps/portal/src/lib/api/attendance-configured.ts:190-191` |
| 29 | `POST /api/v1/attendance/configured-sessions/:id/commits` | `attendance.session.commit` | `apps/portal/src/lib/api/attendance-configured.ts:245` |
| 30 | `POST /api/v1/attendance/policies` | `attendance.policy.draft` | `apps/portal/src/lib/api/attendance-configured.ts:134-135` |
| 31 | `POST /api/v1/attendance/policies/:id/publish` | `attendance.policy.publish` | `apps/portal/src/lib/api/attendance-configured.ts:147` |
| 32 | `POST /api/v1/auth/web-session/mfa/challenge` | `auth.bff.web_session_mfa_challenge` | `apps/portal/src/components/auth-ceremonies/mfa/mfa-transport.ts:92` |
| 33 | `POST /api/v1/auth/web-session/mfa/enroll` | `auth.bff.web_session_mfa_enroll` | `apps/portal/src/components/auth-ceremonies/mfa/mfa-transport.ts:87` |
| 34 | `POST /api/v1/auth/web-session/mfa/replace` | `auth.bff.web_session_mfa_replace` | `apps/portal/src/lib/web-session/bff-ceremonies-client.ts:256` |
| 35 | `POST /api/v1/auth/web-session/mfa/verify` | `auth.bff.web_session_mfa_verify` | `apps/portal/src/lib/api/auth/web-session.ts:142` |
| 36 | `POST /api/v1/enrollments/:id/withdraw` | `progression.enrolment.withdraw` | `apps/portal/src/lib/api/enrolment-exit.ts:76` |
| 37 | `POST /api/v1/finance/corrections` | `finance.correction.prepare` | `apps/portal/src/lib/api/financial/finance-adjustments/client.ts:115` |
| 38 | `POST /api/v1/finance/corrections/:id/approve` | `finance.correction.approve` | `apps/portal/src/lib/api/financial/finance-adjustments/client.ts:131` |
| 39 | `POST /api/v1/finance/fee-items` | `finance.fee_item.create` | `apps/portal/src/pages/finance/collection/fee-item-api.ts:17` |
| 40 | `POST /api/v1/finance/fee-items/:id/supersede` | `finance.fee_item.supersede` | `apps/portal/src/pages/finance/collection/fee-item-api.ts:18` |
| 41 | `POST /api/v1/finance/fee-policy-drafts` | `finance.fee_policy_draft.create` | `apps/portal/src/pages/finance/collection/collection-api.ts:51` |
| 42 | `POST /api/v1/finance/fee-policy-drafts/:id/publish` | `finance.fee_policy.publish` | `apps/portal/src/pages/finance/collection/collection-api.ts:54` |
| 43 | `POST /api/v1/finance/obligation-batches` | `finance.obligation.batch.create` | `apps/portal/src/pages/finance/collection/collection-batch-api.ts:20` |
| 44 | `POST /api/v1/finance/obligation-batches/:id/resume` | `finance.obligation.batch.resume` | `apps/portal/src/pages/finance/collection/collection-batch-api.ts:26` |
| 45 | `POST /api/v1/finance/reversals` | `finance.reversal.record` | `apps/portal/src/pages/finance/collection/collection-reversal-api.ts:28` |
| 46 | `POST /api/v1/finance/reversals/:id/decision` | `finance.reversal.decide` | `apps/portal/src/pages/finance/collection/collection-reversal-api.ts:29` |
| 47 | `POST /api/v1/finance/settlements/:id/allocations` | `finance.settlement.allocate` | `apps/portal/src/pages/finance/collection/collection-api.ts:57` |
| 48 | `POST /api/v1/finance/settlements/manual` | `finance.settlement.record_manual` | `apps/portal/src/lib/api/financial/finance-adjustments/client.ts:98` |
| 49 | `POST /api/v1/identity/invitations` | `identity.invitation.issue` | `apps/portal/src/lib/api/identity/identity-api.ts:88` |
| 50 | `POST /api/v1/identity/invitations/:id/revoke` | `identity.invitation.revoke` | `apps/portal/src/lib/api/identity/identity-api.ts:109` |
| 51 | `POST /api/v1/schools/:organizationId/learner-onboarding` | `learner.onboard.create` | `apps/portal/src/lib/api/learner-onboard.ts:85` |
| 52 | `PUT /api/v1/academic/assessments/:id` | `academic.assessment_definition.change` | `apps/portal/src/pages/academic/AssessmentDefinitionChangeDialog.tsx:81` |

### Catalogue candidates without an identified portal caller (11; not in 52)

- `GET /api/v1/enrolment-batches/:batchId` (`enrolment.existing_batch.read`)
- `GET /api/v1/enrolment-batches/:batchId/items` (`enrolment.existing_batch.items`)
- `POST /api/v1/academic/assignments/:assignmentKey/end` (`academic.assignment.end`)
- `POST /api/v1/academic/assignments/:assignmentKey/supersede` (`academic.assignment.supersede`)
- `POST /api/v1/academic/cohorts/:cohortKey/supersede` (`academic.cohort.supersede`)
- `POST /api/v1/academic/level-structures/:id/supersede` (`academic.level_structure.supersede`)
- `POST /api/v1/academic/subject-versions/:id/supersede` (`academic.subject.supersede`)
- `POST /api/v1/enrolment-batches` (`enrolment.existing_batch.validate`)
- `POST /api/v1/enrolment-batches/:batchId/cancel` (`enrolment.existing_batch.cancel`)
- `POST /api/v1/enrolment-batches/:batchId/commit` (`enrolment.existing_batch.commit`)
- `POST /api/v1/enrolment-memberships` (`enrolment.membership.create`)

The other 51 generic tenant/school catalogue entries are outside this practice-recipe subset; being present in the catalogue grants nothing and does not authorize any list-C journey. LIST-C-AUTHORIZED is none. BP-PROGRESSION-GRADUATE-001 remains disabled; this job neither includes it in the selected recipe nor changes admission.

### Portal shell: different refusal class, not extra identity failures

| Call | Current caller | Gate table evidence | Classification |
| --- | --- | --- | --- |
| GET /api/v1/auth/roles | apps/portal/src/lib/web-session/bff-principal-data.ts:95-105 | backend/release-catalogue-unmapped.baseline:359 | Unmapped; not another identity-resolution failure. |
| GET /api/v1/users/me/profile | bff-principal-data.ts:129-131 | baseline:1500 | Unmapped. |
| GET /api/v1/me/capabilities | apps/portal/src/components/navigation/capability-projection/capabilityProjectionClient.ts:31,81 | baseline:920 | Unmapped; capability navigation is not an authority source. |
| GET /api/v1/audit-logs | apps/portal/src/lib/api/auditEvidence.ts:174 | baseline:347 | Earlier live 404 RELEASE.OPERATION.DISABLED; do not count it as the canonical /audit/search failure. |

ReleaseOperationGuard's restricted path, release-operation.guard.ts:100-109, only defers for a compiled typed entry; unmapped bindings receive RELEASE.OPERATION.DISABLED. Status/elevate are typed and reach a different boundary. This distinction prevents reporting every portal denial as one bug.

## 6. Smallest reproductions to hand to the implementation lane

The following is proposed diagnostic spec code, NOT added as a source file and NOT run as Jest in this job. Relative imports assume placement beside release-authority-http-completion.helper.ts. It exercises the real decorated route identities, actual registry and actual HTTP completion catch; authentication provenance and durable state are controlled doubles. Provisional ingress is supplied directly, so it isolates stage two and makes no claim of a live boot/profile/provider journey. Both cases assert that no profile decision/handler is reached.

```typescript
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { BffWebSessionController } from '../auth/bff-web-session.controller';
import { ElevationCeremonyController } from '../auth/web-ceremonies/elevation-ceremony.controller';
import { tenantStateFromRow } from '../auth-ceremonies/authorization-snapshot.service';
import { attachSnapshot, buildAuthorizationSnapshot } from '../auth-ceremonies/authorization-snapshot.helper';
import { releaseAuthorityUnavailable } from '../common/guards/preprincipal-unavailable.helper';
import { discoverReleaseControllers } from '../release-catalogue/adr007-release-inventory.helper';
import { RELEASE_CATALOGUE_ENTRIES } from '../release-catalogue/release-catalogue.entries';
import { prerequisiteBinding } from './control-plane-prerequisite-binding.helper';
import { buildExecutionRegistry } from './release-authority-execution-registry.helper';
import { uninstalledBootSource } from './release-authority-gate.helper';
import { completeHttpAdmission } from './release-authority-http-completion.helper';

const mockValidatedBff = new WeakSet<object>();
jest.mock('../auth/bff-request-intake.guard', () => ({
  hasValidatedBffPrincipal: (req: object) => mockValidatedBff.has(req),
}));
const cases = [
  { name: 'pending-school status', controller: BffWebSessionController,
    handler: BffWebSessionController.prototype.status,
    method: 'GET', path: '/api/v1/auth/web-session/status', tenantId: 'tenant-1' },
  { name: 'unbound operator elevation', controller: ElevationCeremonyController,
    handler: ElevationCeremonyController.prototype.elevate,
    method: 'POST', path: '/api/v1/auth/web-session/elevate', tenantId: null },
];
it.each(cases)('$name refuses at identity, before selection', async (item) => {
  const request = {
    method: item.method, route: { path: item.path }, headers: {},
    user: { sub: 'subject-1' },
    body: { purpose: 'PLATFORM_TENANT_LIFECYCLE' },
  };
  const snapshot = await buildAuthorizationSnapshot({
    user: async () => ({ active: true, tenantId: item.tenantId }),
    tenant: async () => tenantStateFromRow({ status: 'pending', subscription_status: 'pending' }),
    grants: async () => [], revoked: async () => false,
  }, { subjectId: 'subject-1', assurance: 'aal1',
    leafSchoolId: item.tenantId === null ? null : 'school-1' });
  attachSnapshot(request, snapshot);
  mockValidatedBff.add(request);
  if (item.method === 'POST') expect(prerequisiteBinding(request.body)).toBeNull();
  const registry = buildExecutionRegistry(RELEASE_CATALOGUE_ENTRIES,
    discoverReleaseControllers([BffWebSessionController, ElevationCeremonyController]),
    'target-1');
  expect(registry.definitions.get(item.handler)?.scope_kind).toBe('SCHOOL');
  const context = new ExecutionContextHost([request], item.controller, item.handler);
  const operationId = `backend:${item.method} ${item.path}`;
  const reasons: string[] = [];
  const decide = jest.fn(async () => {
    throw new Error('selection must not run for an unresolved identity');
  });
  await expect(completeHttpAdmission({
    ...uninstalledBootSource({ NODE_ENV: 'production' }), execution: registry,
  }, context, {
    target_key: 'target-1', manifest_digest: null, generation: 1n,
    operation_id: operationId, stream_bound: null,
  }, decide, reason => {
    reasons.push(reason);
    throw releaseAuthorityUnavailable();
  })).rejects.toMatchObject({
    status: 503, response: { code: 'RELEASE_AUTHORITY_UNAVAILABLE' },
  });
  expect(reasons).toEqual(['EXECUTION_IDENTITY_UNRESOLVED']);
  expect(decide).not.toHaveBeenCalled();
});
```

For closing proof, add an actual production-mode HTTP handoff test that runs provisioning -> invitation -> setup -> login -> status with the REAL pending tenant and grant-only principal, plus operator purpose-only elevation after provisioning. Keep bound provisioning/invitation prerequisites as positive controls, SCHOOL elevation as a separate positive control, and expired/revoked/foreign/school-as-platform/manifest-omitted cases as negative controls. The real provider/durable transport and complete signed-profile/fence proof belongs to the implementation/rehearsal lanes; the above unit isolation cannot replace it.

## 7. Smallest correct repair and ownership (recommendation, not an applied patch)

There is no correct one-line catalogue edit for both failures. The current status and school-elevation tuples are already modelled. In particular, copying an existing PUBLICATION tuple onto either entry would erase an existing school boundary rather than fix pending-state liveness or provide a separate operator contract.

1. Authentication/release-authority lane: release-authority-bff-session-execution.helper.ts:6-11 and release-authority-execution-registry.helper.ts:54-65,226-283,397-410. Install a narrowly reviewed, exact-operation BFF session-support identity resolver. Separate authenticated account/session/school relationship liveness from business/commercial activation for the session reads and necessary MFA bootstrap operations. Preserve the same durable tenant/leaf, BFF provenance, non-revocation, profile membership and fence. Keep pending-state business operations denied. Do NOT change authorization-snapshot.service.ts:24-39 to treat every pending tenant as business-active. The closed set and its permitted lifecycle states must be reviewed; start with the status/MFA bootstrap dependency chain, not an auth/* family exception.
2. Authentication/security architecture lane, with catalogue owner: provide a distinct manifest-gated platform product-elevation execution contract for the already-required operator lifecycle journey. The existing one-binding/one-entry registry cannot simply have duplicate SCHOOL and PUBLICATION entries (:350-357). A separate explicitly catalogued platform ceremony binding is the straightforward additive option that preserves the current school contract; use the existing ElevationProofCeremony, never copy password/TOTP policy. Review the route/id and publication/control scope before implementation. Existing edit points are elevation-ceremony.controller.ts:57-101, elevation-proof.helper.ts:106-145 and release-authority-execution-registry.helper.ts:142-203,307-410; the new binding/entry belongs with release-catalogue.entries.ts:1552-1631. Do not invent a school identity for a tenant-less operator. Do not add restriction/activation to the immutable v4 boot-prerequisite list. This is a product adapter, not permission to broaden Amendment 7.
3. Catalogue owner then binds only the reviewed operation/dependency/channel tuples, updates the pinned generated catalogue/client projections and relevant census pins through their canonical tools, and obtains new measured artifact/profile evidence. Existing entry semantic ids are immutable (entries.ts:13-15); semantic changes cannot silently reuse them. A positive installed definition alone must never enable an operation. The release-catalogue job alone cannot supply the missing auth semantics.
4. Portal/practice callers must use the reviewed operator ceremony. Current callers are apps/portal/src/lib/web-session/bff-elevation.ts:99-120, deploy/selfhost/practice/rehearsal.mjs:111-117, and the r2 diagnostic transport:100. Keep existing exact bound release-control/provisioning/invitation flows on their original path. If the chosen fix changes caller requirements, update all affected clients and add the exact-wire transport proof in that implementation commit.
5. Regression owners: extend sec127-school-mfa-admission.spec.ts:210-225,287-312,381-388 to obtain real pending-state snapshots instead of pre-attaching an active fixture; extend release-auth-ac-006.execution-registry.spec.ts:324-348 to retain the intended SCHOOL/tenant-less separation. Add the from-zero HTTP handoff above. Reissue measured boot/artifact inputs after code changes; this evidence does not sign or activate anything.

Prohibited: wildcard admission; prefix/controller-family gate bypass; treating PRE_PRINCIPAL_THROTTLED/TCB_ONLY labels as unconditional runtime grants; client-selected scope; weakening pending business liveness globally; using a provisioning-bound proof for restriction or subscription; classifying status as the fourth boot pre-principal operation; expanding list C. The gate's fail-closed refusal is containment and must stay intact until the exact adapters and signed authority exist.

## 8. Why the 2026-12-17 evidence did not establish these paths

Two different evidence populations must not be conflated:

- The 47/55 comparison is the historical seeded staging journey inventory, not 47 from-zero release-mode passes on December 17. The score audit read here, /Users/milton/Library/Application Support/BrightPath/roadmap/score-audit-20261217.md:289, explicitly derives 47 from the existing inventory plus older run logs. docs/release/V1_LIST_A_INVENTORY.md:3,7,17 identifies those older staging runs; its totals were later reduced to 45 by the audit-row evidence correction (:43-44). deploy/selfhost/docker-compose.staging.yml:12-13,65 uses NODE_ENV=development. ReleaseAdmissionGuard:95 bypasses release admission there; ReleaseOperationGuard:37-39,111-114 is report-only. Seeded identities/data and active fixtures do not exercise a freshly provisioned pending tenant through the production stage-two gate.
- The December-17 from-zero production UNCOUNTED dry-run record actually inspected is /Users/milton/Projects/BrightPath-runtime/work/bp-job-p-c4f1-20261217/repo/docs/evidence/rehearsal-dryrun-c3de3d9e88-20261217.md:10-18,89-94,135-171. It reached bound operator elevations/provisioning but stopped at administrator invitation 404 before setup/login/status. Its independent restriction purpose-only elevation was not in that ledger. Successful bound operator elevations therefore do not contradict this later purpose-only failure. Its school smoke was not reached.
- Current source-level tests also differ: sec127-school-mfa-admission.spec.ts:223-225,298-300 directly attaches a prepared administrator snapshot and mocks BFF validation; :281-282 overrides SupabaseGuard in its HTTP test. production-mode-admission-census.spec.ts:1-7 explicitly uses authentication/durable doubles. Those tests are useful adapter evidence, not the missing empty-database pending-state handoff. Their positive controls cannot certify it.

No assertion is made that every December-17 rehearsal used development mode: the inspected from-zero dry run explicitly used production. The exact completed report for the separate 05447d4f13 COUNTED assignment was not found at its brief's named evidence path; this job does not fabricate its outcome. The supplied historical comparison and the directly inspected early-stop record are sufficient to explain why the available evidence was not proof of either newly reached boundary.

## 9. Executable read-only source probe

Run from this repository root (no extracted file is written):

    node -e 'const fs=require("node:fs");const s=fs.readFileSync("docs/evidence/release-identity-diagnosis-20261221.md","utf8");eval(s.slice(s.lastIndexOf("<!-- BEGIN SOURCE PROBE -->")).split("```javascript\n")[1].split("\n```")[0]);'

The probe evaluates the literal/factory-built catalogue in an isolated VM with no `require`, extracts the named state/resolver functions without loading decorated services, and supplies ONLY the authentication/snapshot boundary doubles. It never invokes signing, provider, HTTP or database code. This is source-function execution, not a passed Jest suite or a live reproduction. The hand-reviewed map supplies assembled-base callers missed by a deliberately non-evaluating URL-literal scan; unseen dynamic paths are not guessed.

<!-- BEGIN SOURCE PROBE -->
```javascript
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');
function transpile(text) {
  return ts.transpileModule(text, { compilerOptions: {
    module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022,
  }}).outputText;
}
function data(path) {
  const box = { exports: {} };
  vm.runInNewContext(transpile(fs.readFileSync(path, 'utf8')), box, { filename: path });
  return box.exports;
}
function declaration(source, name) {
  const tree = ts.createSourceFile('input.ts', source, ts.ScriptTarget.Latest, true);
  let found;
  function visit(n) {
    if ((ts.isVariableDeclaration(n) || ts.isFunctionDeclaration(n)) && n.name?.getText(tree) === name) found = n;
    ts.forEachChild(n, visit);
  }
  visit(tree);
  if (!found) throw new Error(`Missing declaration: ${name}`);
  return ts.isVariableDeclaration(found) ? `const ${found.getText(tree)};` : found.getText(tree);
}
const entries = data('backend/src/release-catalogue/release-catalogue.entries.ts').RELEASE_CATALOGUE_ENTRIES;
const listA = new Set(data('backend/src/auth/role-grants/first-school-role.catalogue.ts').LIST_A_OPERATION_IDS);
const core = fs.readFileSync('deploy/selfhost/practice/practice-root-core.cjs', 'utf8');
const literal = name => vm.runInNewContext(`${declaration(core, name)}\n${name}`);
const tcb = literal('TCB_ALLOWED');
const publication = literal('publicationRequirements');
let enabled = entries.filter(e => listA.has(e.requirement_id) || tcb.includes(e.catalogue_operation_id));
const forbidden = ['auth.bff.recovery_start', 'auth.bff.recovery_complete', 'identity.principal.bind'];
enabled = enabled.filter(e => !forbidden.includes(e.catalogue_operation_id) && !e.catalogue_operation_id.startsWith('meta.health.'));
for (const id of [...publication, 'auth.bff.web_session_mfa_challenge', 'auth.bff.web_session_mfa_verify', 'auth.bff.web_session_elevate']) {
  if (!enabled.some(e => e.catalogue_operation_id === id)) enabled.push(entries.find(e => e.catalogue_operation_id === id));
}
const attested = e => ['BUSINESS_HTTP', 'AUTHENTICATION_BFF'].includes(e.operation_class) && ['TENANT', 'TENANT_SCHOOL', 'TENANT_SCHOOL_RESOURCE'].includes(e.scope_kind);
const school = enabled.filter(attested).sort((a,b) => a.binding.localeCompare(b.binding));
console.log(`DIAG_TABLES catalogue=${entries.length} generic_tenant=${entries.filter(attested).length} practice_enabled=${enabled.length} practice_tenant=${school.length}`);
console.log(`DIAG_OUTSIDE_PRACTICE generic_tenant=${entries.filter(attested).length-school.length}`);
function strings(path) {
  const source = fs.readFileSync(path, 'utf8');
  const tree = ts.createSourceFile(path, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const found = [];
  function visit(n) {
    let text;
    if (ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n)) text = n.text;
    else if (ts.isTemplateExpression(n)) text = n.head.text + n.templateSpans.map(s => ':v' + s.literal.text).join('');
    if (text?.startsWith('/')) found.push({ text: text.split('?')[0], source: `${path}:${tree.getLineAndCharacterOfPosition(n.getStart(tree)).line + 1}` });
    ts.forEachChild(n, visit);
  }
  visit(tree);
  return found;
}
function portalFiles(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap(d => {
    const p = `${dir}/${d.name}`;
    if (d.isDirectory()) return /^(tests|__tests__|integrations)$/.test(d.name) ? [] : portalFiles(p);
    return /\.tsx?$/.test(p) && !/\.(test|spec|spec-helper)\./.test(p) ? [p] : [];
  });
}
const paths = portalFiles('apps/portal/src').flatMap(strings);
const normalize = p => p.replace(/^\/api\/v1/, '').replace(/:[A-Za-z][A-Za-z0-9_]*/g, ':v');
const reviewed = {
  'publication.grade.history.read': 'apps/portal/src/lib/api/academic-publication/grade-publication.ts:203',
  'publication.grade.published.read': 'apps/portal/src/lib/api/academic-publication/grade-publication.ts:181',
  'publication.grade.correct': 'apps/portal/src/lib/api/academic-publication/grade-publication.ts:155',
  'publication.grade.withdraw': 'apps/portal/src/lib/api/academic-publication/grade-publication.ts:168',
  'auth.bff.web_session_status': 'apps/portal/src/lib/web-session/bff-session-http.ts:103',
  'auth.bff.web_session_elevate': 'apps/portal/src/lib/web-session/bff-elevation.ts:107',
  'auth.bff.web_session_mfa_replace': 'apps/portal/src/lib/web-session/bff-ceremonies-client.ts:256',
  'attendance.mark.correct': 'apps/portal/src/pages/attendance/correction/AttendanceMarkCorrection.tsx:58',
};
const matches = school.map(e => ({ ...e, callers: paths.filter(p => normalize(p.text) === normalize(e.binding.split(' ')[1])).map(p => p.source) }));
for (const e of matches) if (reviewed[e.catalogue_operation_id]) e.callers.push(reviewed[e.catalogue_operation_id]);
for (const e of matches) console.log('DIAG_ROUTE ' + JSON.stringify({ binding: e.binding, operation: e.catalogue_operation_id, callers: [...new Set(e.callers)] }));
const called = matches.filter(e => e.callers.length);
const others = called.filter(e => !['auth.bff.web_session_status','auth.bff.web_session_elevate'].includes(e.catalogue_operation_id));
console.log(`DIAG_PORTAL_BOUND other=${others.length} including_status_elevate=${called.length} unbound_candidates=${matches.length-called.length}`);
console.log('DIAG_FIRST_TEN ' + JSON.stringify(others.slice(0,10).map(e => e.binding)));
console.log('DIAG_CANDIDATE_ONLY ' + JSON.stringify(matches.filter(e => !e.callers.length).map(e => e.binding)));
const service = fs.readFileSync('backend/src/auth-ceremonies/authorization-snapshot.service.ts', 'utf8');
const stateCode = ['ACTIVE_TENANT_STATUSES', 'ACTIVE_SUBSCRIPTIONS', 'tenantStateFromRow'].map(n => declaration(service,n)).join('\n');
const state = vm.runInNewContext(transpile(stateCode + '\ntenantStateFromRow'), {exports:{}});
const registrySource = fs.readFileSync('backend/src/release-authority/release-authority-execution-registry.helper.ts','utf8');
const resolveCode = ['INSTALLED_SURFACE_CHANNELS', 'resolveAttestedHttpIdentity'].map(n => declaration(registrySource,n)).join('\n');
const resolver = vm.runInNewContext(transpile(resolveCode + '\nresolveAttestedHttpIdentity'), {
  exports: {}, readSnapshot: r => r.snapshot, deriveCredentialChannel: () => 'BFF_SESSION',
  nativeExecutionPermitted: () => { throw new Error('native path not in probe'); },
  snapshotVerdict: () => { throw new Error('roles path not in probe'); },
  scopeCoversOrganization: () => { throw new Error('organization path not in probe'); },
});
const pending = state({status:'pending',subscription_status:'pending'});
const active = state({status:'active',subscription_status:'active'});
const live = {user:{sub:'subject-1'},snapshot:{userActive:true,tenantActive:true,tenantId:'tenant-1',leafSchoolId:'school-1',revoked:false}};
const run = s => resolver('SCHOOL',s,'backend:GET /api/v1/auth/web-session/status',null,function status() {});
console.log(`DIAG_STATUS pending_tenant_active=${pending.active} pending_identity=${run({...live,snapshot:{...live.snapshot,tenantActive:pending.active}}) === null ? 'null' : 'resolved'} active_control=${run({...live,snapshot:{...live.snapshot,tenantActive:active.active}})?.scope.kind}`);
const operator = {...live,snapshot:{...live.snapshot,tenantActive:false,tenantId:null,leafSchoolId:null}};
console.log(`DIAG_ELEVATE operator_identity=${run(operator) === null ? 'null' : 'resolved'} operator_with_tenantActive_true=${run({...operator,snapshot:{...operator.snapshot,tenantActive:true}}) === null ? 'null' : 'resolved'}`);
const inventory = JSON.parse(fs.readFileSync('backend/operation-catalogue.json', 'utf8'));
const inventoryIds = new Set(inventory.operations.map(e => e.id));
if (school.some(e => !inventoryIds.has(`backend:${e.binding}`))) throw new Error('candidate missing from compiled route inventory');
if (new Set(school.map(e => e.binding)).size !== school.length) throw new Error('duplicate candidate binding');
console.log(`DIAG_COMPILED_INVENTORY matched=${school.length} duplicate_bindings=0`);
const boundarySource = fs.readFileSync('backend/src/release-authority/release-authority-execution-boundary.helper.ts', 'utf8');
const unavailable = () => Object.assign(new Error('diagnostic refusal'), { status: 503, response: { code: 'RELEASE_AUTHORITY_UNAVAILABLE' } });
const boundaryCode = ['refuse', 'validScope', 'resolveExecutionBoundary'].map(n => declaration(boundarySource,n)).join('\n');
const boundary = vm.runInNewContext(transpile(boundaryCode + '\nresolveExecutionBoundary'), {
  exports: {}, releaseAuthorityUnavailable: unavailable, deriveCredentialChannel: () => 'BFF_SESSION',
});
const completionPath = 'backend/src/release-authority/release-authority-http-completion.helper.ts';
const completionSource = fs.readFileSync(completionPath, 'utf8');
const reasonSource = fs.readFileSync('backend/src/release-authority/release-authority-gate.helper.ts', 'utf8');
const completion = vm.runInNewContext(transpile(declaration(reasonSource, 'EXECUTION_IDENTITY_UNRESOLVED') + '\n' + declaration(completionSource, 'completeHttpAdmission') + '\ncompleteHttpAdmission'), {
  exports: {}, resolveExecutionBoundary: boundary, usesRawResponse: () => false,
});
const raisedLine = completionSource.split('\n').findIndex(l => l.includes('.catch(() => deny(EXECUTION_IDENTITY_UNRESOLVED))')) + 1;
if (raisedLine === 0) throw new Error('HTTP refusal mapping not found');
console.log(`DIAG_RAISED_AT ${completionPath}:${raisedLine} reason=EXECUTION_IDENTITY_UNRESOLVED`);
const oldScore = fs.readFileSync('/Users/milton/Library/Application Support/BrightPath/roadmap/score-audit-20261217.md', 'utf8');
const oldRun = fs.readFileSync('/Users/milton/Projects/BrightPath-runtime/work/bp-job-p-c4f1-20261217/repo/docs/evidence/rehearsal-dryrun-c3de3d9e88-20261217.md', 'utf8');
const staging = fs.readFileSync('deploy/selfhost/docker-compose.staging.yml', 'utf8');
if (!oldScore.includes('47/55') || !oldScore.includes('run-224341') || !staging.includes('NODE_ENV: development') ||
    !oldRun.includes('UNCOUNTED') || !/PRACTICE_HTTP method=POST path=\S+\/administrator-invitations status=404/.test(oldRun) ||
    /PRACTICE_HTTP method=GET path=\/api\/v1\/auth\/web-session\/status/.test(oldRun)) throw new Error('historical evidence premise changed');
console.log('DIAG_HISTORY comparison47=older-seeded-staging staging_mode=development inspected_production_dry_run=invitation404-before-status');
(async () => {
  for (const [method, path, input] of [
    ['GET', '/api/v1/auth/web-session/status', {...live,snapshot:{...live.snapshot,tenantActive:pending.active}}],
    ['POST', '/api/v1/auth/web-session/elevate', operator],
  ]) {
    const handler = function diagnosticHandler() {};
    const definition = { operation_id: `backend:${method} ${path}`, kind: 'HTTP', scope_kind: 'SCHOOL', authentication: 'USER', dependencies: [],
      resolve: r => Promise.resolve(resolver('SCHOOL',r,`backend:${method} ${path}`,null,handler)) };
    let selected = false;
    let reason;
    const context = { getHandler: () => handler, getClass: () => null, switchToHttp: () => ({getRequest: () => input}) };
    try {
      await completion({execution:{definitions:new Map([[handler,definition]])}},context,{operation_id:definition.operation_id},
        async () => { selected = true; throw new Error('selection unexpectedly reached'); },
        r => { reason = r; throw unavailable(); });
      throw new Error('unresolved identity unexpectedly admitted');
    } catch (error) {
      if (reason !== 'EXECUTION_IDENTITY_UNRESOLVED' || selected || error.status !== 503) throw error;
      console.log(`DIAG_HTTP_COMPLETION method=${method} path=${path} status=${error.status} reason=${reason} selection_called=${selected}`);
    }
  }
})().catch(error => { console.error(error.message); process.exitCode = 1; });
console.log('DIAG_BOUNDARY source_functions=tenantStateFromRow,resolveAttestedHttpIdentity authentication=BFF-double no_http=true no_database=true no_signing=true');
```
<!-- END SOURCE PROBE -->

## 10. Verification, limitations and lessons

The source probe was executed successfully in this session, producing the exact DIAG totals, null/resolved controls and both HTTP-completion refusal mappings above. The exception factory in that isolated completion probe is a double; it is not an actual served response. The initial isolated function probe failed with `SyntaxError: Unexpected token 'export'`; adding explicit CommonJS transpilation and an exports object fixed the probe, not the product. The final embedded probe is rerunnable without materializing a script.

Document validation confirmed 52 consecutive table rows and 52 populated caller citations, using 21 unique source files. The proposed TypeScript spec was syntax-transpiled in memory only: `DIAG_PROPOSED_SPEC syntax_errors=0 jest_run=false typecheck_run=false`. Every selected candidate was present in backend/operation-catalogue.json: `DIAG_COMPILED_INVENTORY matched=65 duplicate_bindings=0` (generated inventory, not a newly booted Nest process).

The catalogue was also directly evaluated with TypeScript transpileModule and VM to verify `DIAG_CATALOGUE entries=157 attested_tenant_definitions=116`. A preliminary regex-based inspection saw only 37 literal-entry blocks: it omitted factory-built entries and was explicitly discarded, never used for a final count.

No Jest/Vitest/Playwright suite, build, migration replay, full gate, deployment or live reproduction was run. The proposed spec is not reported as passing. This document establishes neither code convergence nor release readiness; only diagnosis and handoff are complete.

### LESSONS

| Anomaly | Instance handling | Tool/source cause | Earliest class check | Proof/limit |
| --- | --- | --- | --- | --- |
| Accepted school login followed by status identity refusal | Trace the pending-state mapping and preserve refusal; no product patch in a read-only lane | authorization-snapshot.service.ts:24-39 versus execution-registry.helper.ts:238-241 and tenant-active.guard.ts:102-111 | Real from-zero pending-state HTTP handoff, not an active attached snapshot | Source probe: pending null, active SCHOOL; live post-fix proof intentionally not claimed |
| Bound operator bootstrap worked, general lifecycle elevation failed | Distinguish exact prerequisite binding from purpose-only request | prerequisite-admission.helper.ts:96-103; SCHOOL registry definition; r2 transport:100 | Paired production tests: valid bound prerequisite and unbound operator product elevation under their separately reviewed contracts | Source probe: tenant-less identity null even with tenantActive forced true; no gate weakening |
| Text scan undercounted catalogue | Discarded literal-only count and evaluated canonical data/factories | release-catalogue.entries.ts:248-281 and other entry builders | Same-table evaluation; no require/network capability in VM | Literal inspection 37 versus evaluated 157; final counts use 157 |
| Probe initially retained export syntax | Explicit CommonJS transpilation and exports object | Diagnostic harness, not backend product code | Execute embedded probe in both failure/control cases | Initial SyntaxError; corrected pending-null/active-SCHOOL output |
| Embedded-probe marker also occurred in its invocation example | Extract from the final marker occurrence, not the first | Documentation harness delimiter collision | Execute the literal documented command | Initial TypeError on undefined split; corrected command must return the DIAG controls |
| Per-row citation verification exceeded the tool wrapper's 50-call budget | Deduplicated reads by source path | Diagnostic verification loop read the same source repeatedly | Check unique source count before the loop | Corrected validation used 21 unique source files for 52 populated citations |
| Guessed optional source/report paths were absent | Locate definitions/callers with search; do not infer unseen content | Diagnostic discovery, not product state | Existing file tools refuse missing paths; only resolved sources enter causal claims | Missing counted report remains a disclosed historical limitation |

## Handoff fields

- verdict: DONE (read-only diagnosis only).
- raised_at: backend/src/release-authority/release-authority-http-completion.helper.ts:41; logger/throw at release-authority-gate.service.ts:194-198.
- cause_status: pending tenant produces tenantActive=false; BFF support read reuses the business-active SCHOOL resolver.
- cause_elevate: purpose-only tenant-less operator request is not an exact boot prerequisite and falls into a SCHOOL-only product resolver.
- same_class_routes: 52 other identified portal bindings; full list and explicit counting conditions above. 54 includes status/elevate; 65 is the broader selected catalogue candidate set.
- fix / owner_of_fix: authentication + release-authority lane first, catalogue owner for the reviewed contract/projections, portal/practice lane for any new wire contract. No catalogue-only relabelling or boot-list expansion.
- why_not_seen_on_1217: old seeded staging evidence did not exercise production pending-state resolution; the inspected production from-zero dry run stopped earlier at invitation 404 and used bound rather than general operator elevations.
- commits: discover this single evidence commit with `git log -1 --format=%H -- docs/evidence/release-identity-diagnosis-20261221.md` (avoids a self-referential commit hash).
- open_questions: select the reviewed exact pending-state session-support operation/lifecycle set and platform product-elevation binding; retain old SCHOOL and bound-prerequisite semantics. Exact outcome of the separate 05447d4f13 counted assignment is not established by the located dry-run record. No live post-fix continuation is authorized or claimed here.
