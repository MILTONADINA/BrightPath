VERDICT: ACCEPT — the backend/** integration of PR #916 (origin/dev...b655076481) shows no lost or duplicated hunk, no contradiction between branches, no role-label authority, no unscoped query, no weakened test and no forbidden cast; three notes below are behaviour the owner should know, not defects.

Scope: ONLY `backend/**` in `git diff origin/dev...b655076481` (37 files, +1571/-70), 15-minute integration check, medium effort. Verifier: scheduled cloud session, 2026-12-18 10:33-10:40 UTC.

## Findings

1. note — backend/src/notifications/notification-push.service.ts:13 and notification-push-admission.helper.ts:49. `Notification.organizationId` is new and no production producer sets it (`git grep -n organizationId b655076481 -- backend/src/notifications ':!*.spec.ts'` lists only the type and the helper). With `DenyAllCommCapabilityGrants` also bound in notification.module.ts:53, every push now ends `PUSH_NOT_ADMITTED` and is recorded failed (notification-delivery.service.ts:135-136). Fail-closed and labelled NOT_PROVEN (push-channel-admission.NOT_PROVEN.spec.ts:135); push delivery is effectively off until producers carry school scope and OWNER-GRANT-001 is decided.
2. note — communication-announcements.controller.ts:114-116,136-137 and communication.controller.ts:98-100. PATCH/DELETE /communication/announcements/:id and PATCH /communication/messages/:id now require `CommCapabilityRouteGuard`; the only bound grant source is deny-all (communication.module.ts:144), so these three routes answer 403 for every caller. Correct per FR-024 (capability, not role); a portal-visible functional loss until grants are decided. Guard order is sound: class-level SupabaseGuard+RolesGuard (line 47) run first and set `organizationScope` (roles.guard.ts:301). Catalogue adds the guard to exactly these 3 entries (operation-catalogue.json, 3 `+CommCapabilityRouteGuard` lines).
3. note — identity-invitation-replay.helper.ts:16-17. Removing the `consumed_by_subject !== session.subjectId` check alone SURVIVES every identity and G6.3 test (mutation below: 869/869 pass). It is defence in depth: the grant read is keyed by `principal_id: session.subjectId` and `@@unique([tenant_id, intent_id])` on access_grants. Removing both IS caught. The grant read has no `status` filter, so a later-revoked grant still tells its own consuming subject ALREADY_ACCEPTED (self-disclosure only, `disclosure: 'opaque'`).

## Integration checks (all clean)

- Lost/duplicated hunks: two-tenant G6.3 spec (G6.3.two-tenant-sibling-school.spec.ts:1333-1336) was re-targeted to the new IDENTITY_INVITATION_ALREADY_ACCEPTED code and still asserts `issuedGrants(t)).toHaveLength(1)` — the invitation branch and the G6.3 branch agree. Error code is registered once in error-codes.ts, ERROR_STATUS_MAP (409), error-contract.registry.ts and the V1-reachable list.
- SoD census (separation-of-duty.census.spec.ts): four timetable ids moved from FINDINGS to SINGLE_ACTOR_ENTRIES with a new test asserting their duty text names no second actor; cited docs/evidence/g1-6-decisions-20261218.md exists on the branch.
- Tenant/school scope: new queries — access_grants.findFirst (tenant_id, organization_id, scope_kind SCHOOL, principal_id, intent_id); push admission uses tenantId+organizationId and refuses when either is absent. Guard takes tenant/actor from the session only.
- Role labels: no new `@Roles`-only authority; the three changed routes gained a capability check.
- Removed `expect(` lines in backend diff: 0; added: 75. Describe/it renames only ADD `NOT_PROVEN (...)` qualifiers (credit downgrades, no assertion change).
- Forbidden forms in added backend lines (`as any`, `as unknown as`, ts-ignore/expect-error, eslint-disable, .skip/.only/.todo, xit): none (grep exit 1). push-admission.spec-helper.ts uses a plain `as T` on `Object.create(prototype)`.
- God-file caps: push.service 170, delivery.service 171 (<=200); communication.controller 143, announcements.controller 150 (<=150, at cap).
- No backend jest config, package.json, coverage floor or baseline file changed in backend/**.

## Commands (last lines)

- `npx jest src/notifications/push-channel-admission.NOT_PROVEN.spec.ts src/identity/identity-invitation-already-accepted.spec.ts src/communication/fr-024-announcement-change-capability.spec.ts --coverage=false` → `Tests: 41 passed, 41 total` (exit 0), on a worktree at b655076481 after `CI=true pnpm install --frozen-lockfile --prefer-offline --filter backend...` (exit 0).

## Mutation proofs (restored by copying saved files; `git status --short` empty after each)

- M1 push: `if (false && admitted !== true)` in notification-push.service.ts → push NOT_PROVEN spec FAIL, `Tests: 12 failed, 17 passed, 29 total`; restored → `Tests: 29 passed, 29 total`.
- M2 invitation: drop subject check only → `src/identity` + G6.3 two-tenant `Tests: 869 passed, 869 total` (SURVIVES, finding 3).
- M3 invitation: drop subject check AND `principal_id` predicate → identity-invitation-already-accepted.spec.ts FAIL, `Tests: 1 failed, 49 passed, 50 total`; restored.

## Not checked

- Anything outside backend/** (scripts, gates, floors, spec clauses, portal, flutter, selfhost, shrink-only-ratchet.mjs and performance-baseline.js changes are in the PR but out of my scope).
- Full backend suite, coverage gate, canonical Docker verification, backend tsc, OpenAPI freshness/back-compat, spec traceability, clause-id collisions.
- fr-024-send-step-capability.census.spec.ts and G6.3.grade-writes-sibling-school.spec.ts were read only at describe/it level, not run.
- `npm ci --workspaces=false` in backend/ failed with EUSAGE (lock out of sync: chokidar@4.0.3, readdirp@4.1.2 missing); no backend package file changed in this PR, so it is pre-existing and was worked around with pnpm.
