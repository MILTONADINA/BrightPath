VERDICT: ACCEPT — no finding in the reviewed slice breaks a rule this review checks (role-label authorization, unscoped query, weakened test, forbidden cast, contradictory change, lost hunk).

Slice: `git diff --name-only origin/dev...b655076481 -- backend/ | LC_ALL=C sort`, 0-based index % 4 == 1.
Files reviewed: 9 of 9 in this slice (37 backend files in the diff in total).

## Files reviewed

1. `backend/src/academic-versions/academic-resource-version.row-proof-w15-31.spec.ts`: only the describe title changes, adding the FR-038 NOT_PROVEN label. No assertion changes. OK.
2. `backend/src/common/errors/error-contract-v1-reachable.spec.ts:158`: adds `IDENTITY.INVITATION.ALREADY_ACCEPTED`. The code is registered (`error-codes.ts:799`, status map 409 at `:2189`, `error-contract.registry.ts:93`). OK.
3. `backend/src/common/tenancy/G6.3.two-tenant-sibling-school.spec.ts:1333-1336`: the same-subject replay assertion changes from the generic `refused` to `ALREADY_ACCEPTED`. The test is not weakened: the grant-count check `toHaveLength(1)` is kept, and the cross-tenant replay (`:1277`, `:1324`) and null-tenant replay (`:1311`) still expect `refused`. A dedicated spec, `identity-invitation-already-accepted.spec.ts`, covers the new branch. OK.
4. `backend/src/communication/communication.controller.ts:97-101`: `PATCH messages/:id` adds `CommCapabilityRouteGuard` and `@RequireCommCapability('communication.message.send')` (FR-024). This adds a capability check. The existing `@Roles(...)` label stays as an extra restriction and is not the only authority. Note, not a finding: the role label remains on this route, which is a pre-existing pattern.
5. `backend/src/communication/outbox/comm-dispatch-accept.row-proof-feature-09-fr-023.spec.ts`: only the describe title changes, adding the NOT_PROVEN label. No assertion changes. OK.
6. `backend/src/identity/identity-invitation-accept.helper.ts:222-238`: on a `replayed` refusal, the code still calls `refuse(reason)` first, which records the audit and throws. Only when the caller is the consuming subject does it rethrow `ALREADY_ACCEPTED`. The ownership read in `identity-invitation-replay.helper.ts` requires the same subject, the same tenant and an unexpired invitation. Its `access_grants.findFirst` is filtered by `tenant_id`, `organization_id`, `scope_kind: 'SCHOOL'`, `principal_id` and `intent_id`. A read error returns false (fail closed). Scoped. OK.
7. `backend/src/notifications/credit.bp-push-wake-001.spec.ts:54-60`: wires an admission double that admits. This is needed because the service now refuses when admission is absent. No assertion is removed. OK.
8. `backend/src/notifications/notification-push.service.ts:83-100`: `sendPushNotification` now returns `'PUSH_NOT_CONFIGURED' | 'PUSH_NOT_ADMITTED'` instead of throwing. Its only production caller, `notification-delivery.service.ts:135-136`, converts any truthy outcome into a thrown Error before `reconcile()`, so the R17-07 rule that nothing is falsely marked 'sent' holds. Admission is `@Optional()` and denies when missing (`admitted !== true`). `notification-push-admission.helper.ts:49` requires both tenantId and organizationId. OK.
9. `backend/src/notifications/push-admission.spec-helper.ts`: a new 4-line test double. It uses `Object.create(...) as T`, which is a plain cast and not one of the forbidden forms (`as any`, `as unknown as`, `ts-ignore`). OK.

## Findings

None.

## Files not reached

None. All 9 files in the slice were reviewed. Tests were not run; this is a diff-level review only.
