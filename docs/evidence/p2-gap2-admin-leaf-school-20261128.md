# P2 production mode, gap 2: an invited school administrator has no leaf school

Status: engineering record (evidence only). Nothing here approves a release, signs a receipt, edits ADR-007 or
changes a profile, key or digest. Practice material is throwaway and never satisfies RELEASE-AUTH-AC-012.

Finding under work: `docs/evidence/p2-production-mode-practice-run-20261127.md` section 5, finding 2 (as corrected
by `docs/evidence/p2-practice-stack-verification-20261128.md`, item 7): `synthetic.stepup` holds a live
`school_administrator` grant, but the ADR-007 execution identity has no leaf school for it, so every school-scoped
operation answers 503 `EXECUTION_IDENTITY_UNRESOLVED` (practice run 4.2, rows S1, S3/S4).

## 1. The sentences that bear on this gap (they do not decide it: section 1a)

ADR-007 (`docs/architecture/ADR/ADR-007-SIGNED-RELEASE-AUTHORITY.md`, read only, not edited):

- `:637-638` the gate derives "an explicit `PUBLICATION`, `TENANT(tenant_id)` or `SCHOOL(tenant_id, leaf_school_id)`
  scope" from trusted server state.
- `:645-648` "Request headers, query parameters, token custom claims, object paths and callback payloads cannot
  override that context. Tenant or school switching and resource movement recompute the context from current durable
  relationships; stale cohort membership or a former scope cannot follow the actor."
- `:705-706` stage two: "AND the exact TENANT(tenant_id) or SCHOOL(tenant_id, leaf_school_id) scope matches the
  authenticated principal's durable relationship".
- `:726-728` (PRE_PRINCIPAL invitation accept): "the tenant or grant effect derives only from the server-held
  single-use token, a keyed hash bound to email, tenant, school and grant."
- `:453-457` (section 2a) names the "grant-only (invited) administrator" gap for *staging navigation* and calls it an
  accepted staging limitation, "not a reason to widen the staging manifest". It concerns the staging manifest; it
  does not decide the production leaf rule and nothing below touches the staging path.

ADR-006 (`docs/architecture/ADR/ADR-006-SCHOOL-AUTHORIZATION-SCOPE.md`):

- `:36-37` "Every school in a group has one direct child organization of type `school`. This leaf organization is
  the canonical role and domain-data scope."
- `:41-47` "School-scoped `user_roles`, staff, students, ... and other operational data use the leaf
  `organization_id`. ... `SCHOOL` requires that non-null leaf plus exact tenant; ... A null `organization_id` alone
  is never a wildcard or a grant."
- `:57-58` "School-specific principal selection and assignment resolve the selected school's leaf scope".
- `:74-76` SCHOOL-SCOPE-AC-003: "inviting or assigning the principal of school A creates/uses only school A's leaf
  role and staff scope; that role cannot authorize school B."

The grant model the specs bind (OWNER-GRANT-001 / OWNER-IDENTITY-001, `docs/product/owner-decisions/
OWNER_DECISIONS_2026-10-07.md`; delegated decisions, treated by feature 21 as proposals until PROFILE/TRUST receipts
are signed, but they are what list A is implemented against):

- `:699` OWNER-GRANT-001: "Role names are labels: authority is per catalogued operation, scope and effective dates in
  each grant, with no wildcard or rank."
- `:624` OWNER-IDENTITY-001: the MFA population is "defined by the live grants they hold ..., never by a role label".

Feature-spec rows that name the operations involved (`features/feature-21-identity-relationships.md`):

- `:141` FR-019 (BP-INVITATION-ACCEPT-001): "bind one enabled identity ceremony to one still-current pending
  invitation ... one hash-bound secret yields one scoped grant or generic refusal, never a random password or
  preaccepted role."
- `:142` FR-020 (BP-INVITATION-ISSUE-001): "issue one hashed, high-entropy, purpose/scope-bound pending invitation".
- Neither row says acceptance writes a `user_roles` row. The staging journey record says so explicitly:
  `docs/evidence/staging-journeys-20261127-run5.md:182` "FR-019 rules out a role before acceptance, it does not say
  what acceptance writes."
- `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md:3724` (INV-AUTHZ-046) already treats "a grant-only school
  administrator (live grant, no user_roles row)" as a legitimate principal whose journeys must complete.
- The served operation used for the proof: BP-GRADE-PUBLISH-001 `publication.grade.published.read`
  (GET /academic-publication/grades/published), list A, the S1 row of the practice run.

### 1a. What the ADRs do not decide (correction, after the independent verification)

Neither ADR defines "durable relationship". The phrase appears in ADR-007 at exactly two places and in ADR-006 not at
all (ADR-006 contains no occurrence of "durable"):

- ADR-007 `:646-648`: "Tenant or school switching and resource movement recompute the context from current durable
  relationships; stale cohort membership or a former scope cannot follow the actor."
- ADR-007 `:705-706`: "AND the exact TENANT(tenant_id) or SCHOOL(tenant_id, leaf_school_id) scope matches the
  authenticated principal's durable relationship".

Neither sentence names a table or a fact. ADR-006 `:41-47` ("School-scoped `user_roles`, staff, students, ... use the
leaf `organization_id`. ... A null `organization_id` alone is never a wildcard or a grant.") says which organization a
school-scoped `user_roles` row carries; it does not say that the ADR-007 leaf is selected from `user_roles`, and it
does not mention grants. The ADR text therefore does not decide whether a live SCHOOL grant is "the authenticated
principal's durable relationship".

So this change is NOT ADR-006/ADR-007 conformance, and an earlier wording of this record that read as if it were is
withdrawn. Treating the principal's live SCHOOL grant as that durable relationship is a reading of OWNER-GRANT-001
(`OWNER_DECISIONS_2026-10-07.md:699`: "Role names are labels: authority is per catalogued operation, scope and
effective dates in each grant, with no wildcard or rank."). OWNER-GRANT-001 is a delegated decision, treated by
feature 21 as a proposal until the PROFILE/TRUST receipts are signed, so the reading is the owner's to confirm; it is
put to the owner in section 7 below. Until the owner answers, the rule is an implementation of a proposed owner
reading, not an accepted ADR rule.

## 2. Which durable fact names an invited administrator's school, who writes it, when

Read in the real code paths (not the seed):

- Issue: `backend/src/identity/platform-administrator-invitation.helper.ts` (operator) and the tenant invitation
  path write an `identity_invitations` row carrying `tenant_id` and `organization_id` (the leaf), server-validated at
  issue. No role or grant exists yet (FR-019).
- Acceptance: `backend/src/identity/identity-invitation-accept.helper.ts:223-308`, inside ONE transaction: consume
  the invitation (CAS on state/version), bind a tenant-less profile to the invitation's tenant (`:249-258`, tenant
  only, no organization), then `ports.grantOnAcceptance` (`:275-282`) with `tenantId`/`organizationId` taken from the
  invitation row, never from the body.
- Grant: `backend/src/auth/role-grants/role-grant-invitation.ports.ts:54-86` -> `writeRoleGrant`
  (`backend/src/auth/role-grants/role-grant-issue.helper.ts:95-126`) writes one `access_grants` row
  `scope_kind='SCHOOL'`, `organization_id=<leaf>`, `status='ACTIVE'`, effective-dated, plus its event and audit fact.
  The same write path serves BP-GRANT-ISSUE-001. Neither path writes `user_roles`.

So the durable fact that names the invited administrator's school is the live SCHOOL grant in the grant store
(`access_grants`, `organization_id`), written at acceptance, in the acceptance transaction, derived from the
invitation. Every list A authorization already reads exactly that fact: `SchoolCapabilityGuard`
(`backend/src/auth/role-grants/school-capability.guard.ts:97-129`), `admitAcademicOperation`
(`backend/src/academic-publication/academic-publication-actor.helper.ts:63-78`), `GET /identity/contexts` and
`GET /auth/roles` (`backend/src/auth/role-grants/current-school-role-grants.helper.ts`).

The ADR-007 leaf rule reads a different fact: `resolveLeafSchool`
(`backend/src/auth/request-authorization-snapshot.helper.ts:363-384`, before this change) takes the leaf only from the
principal's `user_roles.organization_id` values; the profile organization can only veto. A principal created
through the real invitation path has no `user_roles` row, so its leaf is null and
`resolveAttestedHttpIdentity` (`backend/src/release-authority/release-authority-execution-registry.helper.ts:116-117`)
returns null.

Verdict: **(b) the leaf rule reads the wrong fact for a grant-only principal.** Not (a): no spec row requires the
acceptance or grant path to write `user_roles` (FR-019/FR-020 name a grant; OWNER-GRANT-001 makes the grant the
authority), and writing a label row would create the label authority OWNER-GRANT-001 forbids. Not (c): the seed
creates `synthetic.stepup` through the product path (operator invitation, setup ceremony, acceptance;
`deploy/selfhost/seed/e2e-principals.sql:19-21`), so its state is exactly what the real path writes.

## 3. The smallest change the documents support

As committed (revised from the first draft of this record, which unioned the two facts for every principal; see
"Why the first draft was narrowed" below). `resolveLeafSchool` moves to
`backend/src/auth/leaf-school-resolution.helper.ts`; its rule becomes:

- the school-naming facts are the principal's `user_roles` organizations in its tenant, exactly as before;
- only when those name NO school (the grant-only principal) are the facts instead the principal's CURRENT SCHOOL
  grants in its tenant, read through the existing one "current school role grants" helper
  (`currentSchoolRoleGrants`: status ACTIVE, effective now, no revocation fact, explicit tenant predicate, active
  unarchived leaf of type `school`; the same read `GET /identity/contexts` and `GET /auth/roles` answer from);
- then the existing rule, unchanged: exactly one named organization, else null (grants in two schools resolve no
  leaf: deny by default); the profile organization, when it names one, must agree, else null (the veto stays); the
  organization must be an active non-group organization of the same tenant, else null.

Nothing is read from the request (headers, query, body, token claims). No data migration: the fact already exists
for every accepted invitation, so existing grant-only principals resolve their leaf at their next request. An
operator needs to do nothing. Read-only query listing the principals whose leaf changes (to be run by an operator
against a target database; NOT executed here, no database was started):

```sql
-- Principals who gain an ADR-007 leaf with this rule (read only): no user_roles school,
-- live SCHOOL grants naming exactly one active leaf school of their tenant.
WITH g AS (
  SELECT g.tenant_id, g.principal_id, g.organization_id
    FROM public.access_grants g
    JOIN public.organizations o
      ON o.id = g.organization_id AND o.tenant_id = g.tenant_id
     AND o.type = 'school' AND o.is_active IS NOT FALSE AND o.archived_at IS NULL
   WHERE g.scope_kind = 'SCHOOL' AND g.status = 'ACTIVE'
     AND g.effective_from <= now() AND (g.effective_to IS NULL OR g.effective_to > now())
     AND NOT EXISTS (SELECT 1 FROM public.access_grant_revocations r
                      WHERE r.tenant_id = g.tenant_id AND r.grant_id = g.id)
)
SELECT p.id AS principal_id, p.tenant_id, min(g.organization_id::text) AS leaf_school,
       p.organization_id AS profile_school
  FROM public.profiles p
  JOIN g ON g.principal_id = p.id AND g.tenant_id = p.tenant_id
 WHERE NOT EXISTS (SELECT 1 FROM public.user_roles ur
                    WHERE ur.user_id = p.id AND ur.tenant_id = p.tenant_id
                      AND ur.organization_id IS NOT NULL)
 GROUP BY p.id, p.tenant_id, p.organization_id
HAVING count(DISTINCT g.organization_id) = 1;
-- A row whose profile_school is set and differs from leaf_school still resolves none (veto).
```

Why the first draft was narrowed. The union rule failed the pinned INV-SCALE-001 measurement
(`backend/src/auth/scale-request-query-count.spec.ts`, ceiling 15: the representative label-holding teacher request
issued 18 operations), and the ceiling may not be raised. Reading the grant store only for a principal with no label
school leaves that representative request at its measured count and leaves every label principal's leaf exactly as
before.

Correction (follow-up, after the independent verification section 7): the grant-only request was not measured in the
first commit. Measured with the real guard chain it issued 18 operations against the ceiling of 15, because the
snapshot build read the principal's grant rows (`access_grants.findMany`, `access_grant_revocations.findMany`,
`organizations.findMany`) for the leaf and `SchoolCapabilityGuard` then read the same three again. INV-SCALE-001: "The
same row MUST NOT be read twice in one request"; "A duplicate MAY be removed only by memoisation whose lifetime is the
one request". The follow-up reads them once: the snapshot build keeps its one current-grant read
(`currentSchoolGrantRead`, the same predicate: ACTIVE, effective now, no revocation fact, explicit tenant predicate,
active unarchived leaf school), remembered for that request's snapshot object only (a WeakMap keyed by the frozen
snapshot, `rememberSchoolGrants` / `schoolGrantsOf` in `leaf-school-resolution.helper.ts`; the snapshot type is
unchanged), the leaf is derived from it, and `SchoolCapabilityGuard`
derives its capability grants from the same rows (`requestSchoolCapabilityGrants` /
`schoolCapabilityGrantsFrom`) only for the same subject and tenant and only when that read was complete and covered
every role holding the capability; otherwise it reads live as before. The grant-only principal is now a measured
case (`SCALE-1-grant-only` in `backend/src/auth/scale-request-query-count.spec.ts`) at 15, under the unchanged ceiling
of 15; the label request stays at 15.

## 4. What stays decided elsewhere, and the questions left open

- Unchanged: each operation's own authorization (SchoolCapabilityGuard, admitAcademicOperation, RolesGuard), the
  registry's checks that a named school only confirms the leaf and that the route's school scope covers it, profile
  selection, cohort match, fence and every refusal code.
- Not decided by ADR-006/ADR-007/feature 21, so not designed here: whether a principal holding a legacy `user_roles`
  label at school A and a live grant at school B should resolve A, B or none. The closest sentences are ADR-007
  `:705-706` ("matches the authenticated principal's durable relationship", singular) and ADR-006 `:57-58`. This
  change leaves that principal exactly as before (leaf A from the label; on a grant-guarded route the registry still
  refuses because the route's granted school scope {B} does not cover A). Owner question: is a `user_roles` label
  still a durable relationship for the ADR-007 SCHOOL scope once OWNER-GRANT-001 is signed, or only the grant?
- The INV-SCALE-001 question is closed by measurement, not by a ceiling change: the grant-only request is pinned as
  its own measured case at or under the same ceiling of 15 (section 3, correction). The ceiling is untouched.
- Not in scope: finding 1 (pre-principal sign-in adapter), finding 3 (build-absent route code), finding 4 (finance
  PENDING cells), the staging-navigation limitation of ADR-007 section 2a. MFA assurance (MfaPolicyGuard) is not
  exercised by the production-mode test below.

## 5. Changed functions and why none admits more than before

- `resolveLeafSchool` (`backend/src/auth/leaf-school-resolution.helper.ts`): for a principal whose `user_roles` name
  a school it computes exactly the previous value from exactly the previous inputs; for a principal whose
  `user_roles` name none it previously returned null, and now returns a school only when that principal's own live,
  unrevoked, in-window SCHOOL grants in its own tenant name exactly one active leaf school that the profile does not
  contradict. A leaf only selects the SCHOOL scope the gate matches; it grants no capability, and every operation's
  own guard still decides.
- `buildRequestAuthorizationSnapshot` (`backend/src/auth/request-authorization-snapshot.helper.ts`): passes the
  authenticated subject id (already the key of every other read in the build) to `resolveLeafSchool`; its
  `SnapshotPrisma` type is intersected with `LeafSchoolPrisma` (which carries `profiles` and `organizations`, so
  those two names left the local pick and `profiles.findUnique` stays at the line
  `scripts/tenancy-blindspot-triage.md:164` cites). No other value it returns changes.
- `deepFreeze`, `requestAuthorizationSnapshot` and the `mfa.factor` expression of the same file: eslint
  `--max-warnings=0` (required on changed files) removed three type assertions it reports as unnecessary; the
  emitted code is identical (a type assertion has no runtime effect).
- Test-only: `requestSnapshotReads` (`backend/src/auth/request-snapshot-prisma.spec-helper.ts`) gains an
  `organizations.findMany` answering like its existing `findFirst`, and its three `async` stubs became
  `Promise.resolve` returns (eslint `require-await`). New: `leaf-school-resolution.helper.spec.ts`,
  `release-authority/p2-gap2-admin-world.spec-helper.ts`, `release-authority/release-auth-p2-gap2-admin-leaf.repo-contract.test.ts`.

## 6. Proof (commands and results are in the worker's final report)

- `backend/src/auth/leaf-school-resolution.helper.spec.ts`, through the real snapshot builder over the in-memory
  grant store: grant-only administrator and teacher resolve their leaf; grants in two schools, a revoked, an expired,
  a not-yet-effective and a status-fenced grant resolve none; the veto refuses; another tenant's grant, a group-root,
  an inactive or archived school and another principal's grant name nothing; label principals are unchanged and the
  all-roles grant read is not issued for them; client-supplied tenant, school and principal fields are ignored.
- `backend/src/release-authority/release-auth-p2-gap2-admin-leaf.repo-contract.test.ts`, production mode
  (`NODE_ENV=production`) on a freshly generated throwaway practice release root (outside the git tree), real boot
  loader, receipt installation, registry, gate and fence; three administrators created only by the operator's
  invitation and acceptance helpers: the cohort-school administrator reads one published row of its own school
  (200); the sibling school's assessment answers 404 `GRADE.ASSESSMENT.NOT_FOUND`; the sibling school's own
  administrator and another tenant's administrator are refused 503 `RELEASE_AUTHORITY_UNAVAILABLE`; forged tenant,
  school and principal headers/query are ignored; the compiled op omitted from the profile, a revoked or expired
  grant, a disagreeing profile school, an unsigned, tampered, expired or wrong-key profile, an unmarked stack all
  refuse with the registered code; a staging release variable stops the restricted runtime from starting; no
  session is 401.
- Follow-up: every negative case of that e2e now pins the REASON, not only the status, through a spy on
  `ReleaseAuthorityGate.deny`: sibling-school and other-tenant administrators (also with forged headers) `NO_MATCH`
  (they resolve their own leaf; profile selection finds no manifest for it), revoked, expired and vetoed
  `EXECUTION_IDENTITY_UNRESOLVED`, the omitted operation and the unsigned, tampered, expired and wrong-key profiles
  `NOT_ENABLED` (no trusted profile enables the operation), the unmarked stack `BOOT_POLICY_NOT_INSTALLED`; the
  sibling assessment 404 and the no-session 401 pin that the gate recorded no refusal. Under the pre-fix rule the
  builder's sibling and other-tenant cases would now fail (they would refuse `EXECUTION_IDENTITY_UNRESOLVED`).

## 7. Owner question

Question: Is a principal's live SCHOOL grant (OWNER-GRANT-001) "the authenticated principal's durable relationship"
from which ADR-007 selects its SCHOOL(tenant_id, leaf_school_id) scope, when that principal holds no school-scoped
`user_roles` row?

- Answer YES (the grant is that relationship). The rule as implemented stands. In production mode an administrator
  created by invitation and acceptance, whose only fact is its live SCHOOL grant at one school, resolves that school as
  its ADR-007 leaf and is served the operations its own grant and the signed cohort profile enable; a revoked, expired
  or second-school grant, or a disagreeing profile school, resolves no leaf and is refused
  `EXECUTION_IDENTITY_UNRESOLVED`. The follow-on question stays open: whether a legacy `user_roles` label remains a
  durable relationship at all once OWNER-GRANT-001 is signed (the label at A plus grant at B case, section 4).
- Answer NO (only some other fact, e.g. a `user_roles` row, is that relationship). The grant fallback in
  `resolveLeafSchool` has to be removed. In production mode every invited administrator, i.e. every first-school
  account (they are all created by invitation, which writes only the grant), has no leaf and every SCHOOL-scoped
  operation answers 503 `RELEASE_AUTHORITY_UNAVAILABLE` (`EXECUTION_IDENTITY_UNRESOLVED`) until some path writes the
  fact the owner names; FR-019/FR-020 name no such write today, so that would be a new product decision.
