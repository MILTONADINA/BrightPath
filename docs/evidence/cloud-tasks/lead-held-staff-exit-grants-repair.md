# b86 cloud repair: a staff exit ends the grants at the school left (finishes the hole left by J045)

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> HELD (CTO): do not start until approver grants is on dev. At the start: front of the repairs.
> Base branch: `dev`, NOT the base the rules file names. Cut from the current `origin/dev` head (it must contain `4ce73e42f1`;
> otherwise stop and report), then merge `origin/feature/cloud-staff-exit-grants-20261222` (it must be at
> `f85b0451fc3cc79464bb819d222e7ded478c3b8e`).
> Deliver ONE new branch `feature/cloud-staff-exit-grants-fix1-20261222`; push only that branch; open no pull request; merge nothing into any other branch.
> Commit `docs/evidence/cloud-staff-exit-grants-fix1-report.json` on it. Nothing is admitted, enabled or activated. Call no MCP tool.

## The verdict being repaired

A verifier on the Mac judged head `f85b0451fc`: FIX, 3 blocking, not joinable.
Gate state of the judged head: red: [scripts/scan-unbounded-materialization.mjs (not red on base: its one site is the new helper file)]; also red: jest src/users/users-tenancy-convergence.spec.ts (passes with the base helper). Other gate commands listed under runs: green. No ci-local-gates section names features/.

Blocking findings, word for word:

```json
[
 {
  "id": "B1",
  "title": "A user id written in capitals removes a school's LAST current administrator (DELETE /users/:id)",
  "file": "backend/src/staff/staff-exit-grants.helper.ts",
  "line": 138,
  "also": [
   "backend/src/users/users-deprovision.controller.ts:65 (ParseUUIDPipe validates and keeps the case)",
   "backend/src/users/users-deprovision.helper.ts:187 (the caller's string is passed on as principalId)"
  ],
  "what": "assertSchoolKeepsAdministrator compares the database principal_id (lower case) with the caller's string. With capitals the person's own grant counts as 'another administrator', the refusal is skipped and the grant is then revoked. Tenant-wide and school-scoped actors both do it.",
  "probe": "zz-verify-probe P1 (real UsersService.remove after the real ParseUUIDPipe, replayed chain)",
  "output": [
   "P1 scoped=false upper=false adminsBefore=1 adminsAfter=1 REJECTED ACCESS.GRANT.LAST_ADMINISTRATOR",
   "P1 scoped=false upper=true  adminsBefore=1 adminsAfter=0 RESOLVED",
   "P1 scoped=true  upper=false adminsBefore=1 adminsAfter=1 REJECTED ACCESS.GRANT.LAST_ADMINISTRATOR",
   "P1 scoped=true  upper=true  adminsBefore=1 adminsAfter=0 RESOLVED"
  ],
  "fix": "Put the target id in canonical form once, at the entry of deprovisionProfile (or take it from the database row), and add a capitals test. The same raw string also keys the membership advisory lock (user-role-membership-transaction.helper.ts)."
 },
 {
  "id": "B2",
  "title": "A concurrent role-grant issue or revoke overtakes the exit and the deprovision; no lock or constraint closes the race",
  "file": "backend/src/staff/staff-exit-grants.helper.ts",
  "line": 268,
  "also": [
   "backend/src/staff/staff-offboarding.helper.ts:229 (runSerializable: the snapshot is fixed at the first read, before lockSchoolGrants)",
   "backend/src/users/user-role-membership-transaction.helper.ts (the deprovision transaction, same shape)",
   "backend/src/auth/role-grants/role-grant-issue.helper.ts and role-grant-revoke.helper.ts (both write at the default READ COMMITTED, so serializable conflict detection does not see them)"
  ],
  "what": "A grant committed after the exit's first read is invisible to the exit, even though the exit later takes the school lock. The exit reports 'effected' and the grant survives: the leaver can keep an active profile and a live finance_preparer grant at the school left. With two administrators, an exit of one against a revoke of the other leaves the school with none. The builder reported this as reasoned, not reproduced; it is now reproduced. BP-GRANT-REVOKE-001, FR-019 (3). The access_grants_profile_membership_lock trigger (20261208020000) row-locks the identity and, after the exit's first user_roles write, holds back a new grant INSERT for that identity until commit; it does not make the exit see a grant committed before that write, and a revocation fact does not fire it. R1-R4 run inside that window.",
  "probe": "zz-verify-race on a throwaway local PostgreSQL 17 with all 735 migrations (replay-real-pg.mjs, 0 failures), real production helpers, two pool connections; the other write runs after the exit's first read and before its grant step",
  "output": [
   "R1 exit=effected concurrentIssue=ACTIVE openGrantsAtSchoolAfterExit=1 profile=archived",
   "R2 deprovision=done concurrentIssue=ACTIVE openGrantsAtSchoolAfter=1 profile=archived",
   "R3 adminsBefore=2 exit=effected concurrentRevoke=REVOKED adminsAfter=0",
   "R4 profile=active survivorIsLiveForTheResolver=true rolesLeftAtSchool=0"
  ],
  "fix": "Make the writers and the exit conflict: for example issue and revoke run SERIALIZABLE with retry, or both sides update one common per-school row. Moving the advisory lock earlier inside the serializable transaction is not enough by itself, because the lock statement takes the snapshot before it waits. Needs a two-connection PostgreSQL test. Sweep every unserialised grant writer: role issue, role revoke, invitation acceptance (role-grant-invitation.ports.ts:72 through writeRoleGrant), and operation-grant issue (principal-grant-issue.helper.ts, which takes no school lock)."
 },
 {
  "id": "B3",
  "title": "A legacy 'admin' label now ends a school_administrator grant that only the platform operator may revoke",
  "file": "backend/src/staff/staff-exit-grants.helper.ts",
  "line": 298,
  "also": [
   "backend/src/users/users-deprovision.helper.ts:187",
   "backend/src/auth/role-grants/first-school-role.catalogue.ts:308 (ROLE_GRANTORS.school_administrator = platform_operator)",
   "backend/src/staff/staff-offboarding-authorization.helper.ts (the ceiling reads user_roles labels only)"
  ],
  "what": "An actor with no canonical grant, only a user_roles admin row (tenant-wide or school-scoped), is refused by the grant revoke API but removes the same school_administrator grant through DELETE /users/:id, provided another administrator remains. On the base product files the same call is REFUSED by the database, so this piece turns a refusal into a success. The builder raised the missing ceiling as \"owner to confirm\".",
  "probe": "zz-verify-probe P6",
  "output": [
   "HEAD P6 scoped=false grantApi=REJECTED ACCESS.GRANT.NOT_FOUND | deprovision=RESOLVED stillOpen=false",
   "HEAD P6 scoped=true  grantApi=REJECTED ACCESS.GRANT.NOT_FOUND | deprovision=RESOLVED stillOpen=false",
   "BASE P6 scoped=false grantApi=REJECTED ACCESS.GRANT.NOT_FOUND | deprovision=REJECTED Profile departed tenant still has active membership stillOpen=true",
   "BASE P6 scoped=true  grantApi=REJECTED ACCESS.GRANT.NOT_FOUND | deprovision=REJECTED Profile departed tenant still has active membership stillOpen=true"
  ],
  "fix": "Apply the grant ceiling to the grants an exit or deprovision would end (refuse when the actor is not a grantor of a school_administrator grant). Only an owner ruling recorded in FR-019 would make this allowed behaviour."
 }
]
```

All findings, word for word:

```json
[
 {
  "id": "B1",
  "class": "blocking",
  "what": "capitals bypass the last-administrator refusal"
 },
 {
  "id": "B2",
  "class": "blocking",
  "what": "concurrent issue or revoke overtakes exit and deprovision"
 },
 {
  "id": "B3",
  "class": "blocking",
  "what": "legacy admin label ends a school_administrator grant; refused on base"
 },
 {
  "id": "F1",
  "class": "follow-up",
  "merge_bar": "RED",
  "file": "backend/src/staff/staff-exit-grants.helper.ts",
  "line": 67,
  "what": "Gate red caused by this piece: node scripts/scan-unbounded-materialization.mjs -> 'FAIL: unbounded materialisation sites 1 > baseline 0'; --list names this for(;;). The builder did not run this gate. Add a real ceiling that fails closed; no baseline entry."
 },
 {
  "id": "F2",
  "class": "follow-up",
  "merge_bar": "RED",
  "file": "backend/src/users/users-tenancy-convergence.spec.ts",
  "what": "1 of 3 tests fails on this head (TypeError reading 'findMany'). The file is hash-pinned in scripts/masterpiece/state.json; the needed two-line change and re-pin are in the builder's report. With exactly those two lines applied in the verifier copy: Tests 3 passed (restored after), so the cause is the test double. With the base deprovision helper: 3 passed, so the red is this piece's."
 },
 {
  "id": "F3",
  "class": "follow-up",
  "what": "A school-scoped actor's exit keeps the leaver's TENANT-scope grants, so AC1 stays open for them (the builder lists it). Probe P7 with registered operations: schoolOpAtSchoolLeft=false/NO_GRANT, tenantOp=true/ALLOW. So it admits no school-scoped operation at the school left, but keeps tenant-wide authority. Owner decision: keep, or refuse the exit."
 },
 {
  "id": "F4",
  "class": "follow-up",
  "what": "Two mixed operation grants that narrow to the same preserved shape make the exit fail for good on access_grants_active_identical_key (probe P5: P2002, openAfter=2, userRoles=1), so the person keeps everything. Not reachable through the issue API today, which admits only access.* operations."
 },
 {
  "id": "F5",
  "class": "follow-up",
  "what": "A leaver holding only a preserved payslip or recovery grant is no longer archived or banned. Also not issuable through the API today. Owner to confirm (builder design choice)."
 },
 {
  "id": "F6",
  "class": "follow-up",
  "what": "Role grants ended by fact keep status ACTIVE, and findLiveGrantSet (principal-grant.store.ts:138) reads status only. No admission found: probe P2 gives allowed=false reason=METADATA_MISSING for a role capability, because only access.* operations are registered. Pre-existing for the revoke route; register no BP-* operation before this reads facts."
 },
 {
  "id": "F7",
  "class": "follow-up",
  "what": "Test gaps: removing lockSchoolGrants (mutant M17) or the tenant predicate on the revocation read (M13, helper line 94) leaves the repo-contract and unit specs green."
 },
 {
  "id": "F8",
  "class": "follow-up",
  "what": "deprovision has no refusal for acting on oneself (pre-existing); with this change self-deprovision also ends the actor's own grants."
 },
 {
  "id": "F9",
  "class": "follow-up",
  "what": "Spec gap: no PLATFORM_INVARIANTS clause for 'removing a person from a scope ends their grants there' (builder's owner_must_add; the project rule asks for the clause with the fix)."
 },
 {
  "id": "F10",
  "class": "follow-up",
  "what": "Other removal paths still leave grants active (builder's sweep list, not re-derived except the first: tenancy-lifecycle/staff-transfer.helper.ts:276-279 deletes or moves the source-school role row and the helper touches no grant there); also role-context delete and update, role-set replacement, principal transfer. Pre-existing and outside this brief, but the same bypass on dev."
 },
 {
  "id": "F11",
  "class": "follow-up",
  "what": "Builder's open item, not re-probed: a school-scoped deprovision still answers 403 for a target that holds grants but no role row in the actor's school, so those grants cannot be ended that way."
 },
 {
  "id": "F12",
  "class": "follow-up",
  "what": "Builder's open item, not re-probed: DELETE /users/:id and the staff exit routes can now answer 409 ACCESS.GRANT.LAST_ADMINISTRATOR, which backend/openapi.json does not document."
 }
]
```

## Task (CTO)

Approver grants is changing the same files (`principal-exit-fence.helper.ts` and the grant store: ONE canonical id form at
every writer's boundary, the school lock then the person lock, ceilings that fail loudly). Build on those, never beside them.

1. B1: use the same canonical-id boundary; capitals test (failing first).
2. B2: take the same locks in the same order as the other writers, with a REAL-DATABASE two-connection proof for R1 to R4;
   sweep every unserialised grant writer the finding names.
3. B3: restore the base's refusal, with a test. No owner ruling allows it.
4. The two merge-bar reds: the unbounded-materialisation gate (a real ceiling that fails closed, no baseline entry) and the
   pinned convergence spec (the two-line change and re-pin in the builder's report).
5. F1 to F12 beyond these: list under `not_done` unless fixed inside the same lines.

This is the ONE repair round; a limited re-check of B1, B2, B3, F1 and F2 follows. No allow marker, no baseline moved, no
assertion weakened. Run your own tests and every section of `scripts/ci-local-gates.sh` the changed files feed that needs
no Docker ([36], [43], [44] at least) and `node scripts/scan-unbounded-materialization.mjs`. Report `verdict`, `spec_map`,
`two_connection_proof`, `gates_on_head`, `lane`, `commits`, `not_done`.

## Done means registered (CTO 12-23, binding)

This piece is NOT done until `node scripts/generate-operation-catalogue.mjs --check` passes on it.

PROTECTED PATHS (CTO 08:2x): commit nothing under `docs/product/release-profiles/` or `docs/product/receipts/` and nothing in `docs/product/PRODUCT_REQUIREMENT_REGISTER.csv`. The one exception is the generated `docs/product/receipts/PROFILE-R2-PER-ID-TRACEABILITY.md`, written only by `scripts/profile-r2-per-id-traceability.mjs --write`.
