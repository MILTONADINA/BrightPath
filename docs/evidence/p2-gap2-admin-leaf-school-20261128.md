# P2 production mode, gap 2: an invited school administrator has no leaf school

Status: engineering record (evidence only). Nothing here approves a release, signs a receipt, edits ADR-007 or
changes a profile, key or digest. Practice material is throwaway and never satisfies RELEASE-AUTH-AC-012.

Finding under work: `docs/evidence/p2-production-mode-practice-run-20261127.md` section 5, finding 2 (as corrected
by `docs/evidence/p2-practice-stack-verification-20261128.md`, item 7): `synthetic.stepup` holds a live
`school_administrator` grant, but the ADR-007 execution identity has no leaf school for it, so every school-scoped
operation answers 503 `EXECUTION_IDENTITY_UNRESOLVED` (practice run 4.2, rows S1, S3/S4).

## 1. The sentences that decide this gap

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

`resolveLeafSchool` (moved unchanged in shape to `backend/src/auth/leaf-school-resolution.helper.ts`) considers, as
the principal's durable school-scoped relationships, both what it read before (the principal's `user_roles`
organizations in its tenant) and the principal's CURRENT SCHOOL grants in its tenant, read through the existing one
"current school role grants" helper (`currentSchoolRoleGrants`: status ACTIVE, effective now, no revocation fact,
explicit tenant predicate, active unarchived leaf of type `school`). The existing rule is then applied unchanged:

- exactly one organization named across those facts, else null (two schools resolve no leaf: deny by default);
- the profile organization, when it names one, must agree, else null (the veto stays);
- the organization must be an active non-group organization of the same tenant, else null.

Nothing is read from the request (headers, query, body, token claims). No data migration: the fact already exists
for every accepted invitation, so existing grant-only principals resolve their leaf at their next request. An
operator needs to do nothing. Read-only query to list who changes (run by an operator against a target database;
not executed here, no database was started):

```sql
-- Principals whose ADR-007 leaf changes with this rule (read only).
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
), r AS (
  SELECT ur.tenant_id, ur.user_id AS principal_id, ur.organization_id
    FROM public.user_roles ur WHERE ur.organization_id IS NOT NULL
)
SELECT p.id AS principal_id, p.tenant_id,
       array_agg(DISTINCT g.organization_id) FILTER (WHERE g.organization_id IS NOT NULL) AS grant_schools,
       array_agg(DISTINCT r.organization_id) FILTER (WHERE r.organization_id IS NOT NULL) AS label_schools,
       p.organization_id AS profile_school
  FROM public.profiles p
  JOIN g ON g.principal_id = p.id AND g.tenant_id = p.tenant_id
  LEFT JOIN r ON r.principal_id = p.id AND r.tenant_id = p.tenant_id
 GROUP BY p.id, p.tenant_id, p.organization_id;
-- grant_schools of one element and label_schools NULL: gains that leaf (the gap).
-- grant_schools and label_schools naming different schools: resolves NO leaf now (was the label school).
```

## 4. What stays decided elsewhere, and the one question left open

- Unchanged: each operation's own authorization (SchoolCapabilityGuard, admitAcademicOperation, RolesGuard), the
  registry's checks that a named school only confirms the leaf and that the route's school scope covers it, profile
  selection, cohort match, fence and every refusal code.
- Not decided by ADR-006/ADR-007/feature 21, so not designed here: whether a principal holding a legacy `user_roles`
  label at school A and a live grant at school B should resolve A, B or none. The closest sentences are ADR-007
  `:705-706` ("matches the authenticated principal's durable relationship", singular) and ADR-006 `:57-58`. This
  change keeps the existing rule (more than one named school resolves none), which is deny by default; it is the one
  place this change narrows a principal (a label-only leaf at A is lost when a live grant at B also exists). Owner
  question: is a `user_roles` label still a durable relationship for the ADR-007 SCHOOL scope once OWNER-GRANT-001 is
  signed, or only the grant?
- Not in scope: finding 1 (pre-principal sign-in adapter), finding 3 (build-absent route code), finding 4 (finance
  PENDING cells), the staging-navigation limitation of ADR-007 section 2a.

## 5. Changed functions and why none admits more than before

Filled in with the behaviour commit (section 6).
