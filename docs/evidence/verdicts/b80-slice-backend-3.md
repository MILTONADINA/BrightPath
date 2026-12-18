VERDICT: ACCEPT — no reviewed hunk adds role-label-only authorization, an unscoped tenant/school query, a weakened or deleted test, a forbidden cast, a contradiction or a lost hunk.

Slice: `git diff --name-only origin/dev...b655076481 -- backend/ | LC_ALL=C sort`, files with 0-based index % 4 == 3.
Files reviewed: 9 of 9 in this slice (37 backend files in total in the diff).

## Files reviewed
1. backend/src/audit/security-audit-fr-005.row-proof.spec.ts — describe title only, now says NOT_PROVEN. Assertions unchanged. No finding.
2. backend/src/common/separation-of-duty.census.spec.ts — four timetable ids (draft.read, version.exceptions_read, version.student_projection_read, version.withdraw) move from FINDINGS to SINGLE_ACTOR_ENTRIES through `TIMETABLE_SINGLE_ACTOR_BY_DOCUMENTS`. A new test (:377) keeps them out of FINDINGS and reopens them if their duty text names a second actor. The expected unproved list (:361) was changed to match. Consistent, not a weakened test. Note: the reclassification rests on docs/evidence/g1-6-decisions-20261218.md. That decision record was not reviewed in this slice.
3. backend/src/communication/communication-announcements.controller.ts — PATCH/DELETE `announcements/:id` gain `CommCapabilityRouteGuard` + `@RequireCommCapability('communication.broadcast.send')` (:114-116, :136-137). `@Roles(ADMIN, PRINCIPAL)` stays as an extra presentation gate, not the only authority. The tenant is still taken from `requireTenantId(req.user?.tenant_id)`. The other changes are refactors with no change in behaviour. No finding.
4. backend/src/communication/fr-024-announcement-change-capability.spec.ts (new, 201 lines) — tests cover: own tenant and single school, a tenant-wide grant, the actor fallback, refusal when the grant source fails, and refusal when the route names no capability. No forbidden casts or skips found by grep. No finding.
5. backend/src/communication/outbox/fr-023-gate-recheck.spec.ts — test title only, now says NOT_PROVEN. No finding.
6. backend/src/identity/identity-invitation-replay.helper.ts (new) — the `access_grants.findFirst` query is limited by tenant_id, organization_id, scope_kind SCHOOL, principal_id and intent_id. The schema has all of these columns, with `@@unique([tenant_id, intent_id])`. On error it fails closed. Used from identity-invitation-accept.helper.ts:225. No finding.
7. backend/src/notifications/notification-push-admission.helper.ts (new) — admission combines four checks: channel admission, then `requireCommCapability` for the tenant and organization, then provider facts, then `providers.assertAdmitted`. It refuses when tenantId or organizationId is missing and catches every error as a refusal. The default grant source is DenyAll. No finding.
8. backend/src/notifications/notification.service.spec.ts — adds a `NotificationPushAdmission` provider double to each testing module. The expected error string changes from 'FCM not configured' to 'PUSH_NOT_CONFIGURED', which matches notification-push.service.ts:85-87 at b655076481. No assertion removed. No finding.
9. backend/src/notifications/push-test-mode-e2e.spec.ts — passes an admission double (`admit` → true) into the `NotificationPushService` constructor. The imported `push-admission.spec-helper.ts` exists at b655076481. No finding.

## Findings
None blocking.
- Observation (not a defect): push admission denials are now tested with doubles in these specs. A real denial path through the provider-decision store was not exercised in this slice (it is covered, if anywhere, in notification-push-admission.row-77b.spec.ts, which is outside this slice).

## Files not reached
None. Every file in the slice was reviewed. Tests were not run: this was a diff-only review.
