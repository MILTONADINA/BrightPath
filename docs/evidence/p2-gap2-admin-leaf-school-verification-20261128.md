# P2 gap 2 independent verification: a grant-only principal's ADR-007 leaf school

Status: engineering verification record (evidence only). Nothing here approves a release, edits ADR-006/ADR-007,
signs a receipt or changes a ceiling. Under review: `7178447d0d` (fix) and `eaa19423c0` (record
`docs/evidence/p2-gap2-admin-leaf-school-20261128.md`) after merge `d260a98a58`.

Verdict: **ACCEPT_WITH_CHANGES** (list in section 9). The change admits nothing a principal's own live grant does not
already authorize, every read in the new path carries the principal-tenant predicate, and revocation takes effect on
the next request. Two things are not as presented: the ADR text does not decide the rule (section 1), and the
first school's real account shape, the grant-only request, now issues 18 guard-chain operations against the pinned
ceiling of 15 and reads the same grant rows twice in one request (section 7).

## 1. Conformance (ADR-006 / ADR-007)

The sentences that bear on it:

- ADR-007 `:705-706` stage two: "AND the exact TENANT(tenant_id) or SCHOOL(tenant_id, leaf_school_id) scope matches
  the authenticated principal's durable relationship".
- ADR-007 `:630` "The gate derives one selection context from trusted server state"; `:646-648` "Tenant or school
  switching and resource movement recompute the context from current durable relationships; stale cohort membership
  or a former scope cannot follow the actor."
- ADR-006 `:41-47` "School-scoped `user_roles`, staff, students, ... use the leaf `organization_id`. ... `SCHOOL`
  requires that non-null leaf plus exact tenant; ... A null `organization_id` alone is never a wildcard or a grant."
- OWNER-GRANT-001 (`docs/product/owner-decisions/OWNER_DECISIONS_2026-10-07.md:699`): "Role names are labels:
  authority is per catalogued operation, scope and effective dates in each grant, with no wildcard or rank." and
  "revocation takes effect at the next protected boundary (BP-REVOCATION-001)".

Finding: neither ADR defines "durable relationship". ADR-006 says which organization a school-scoped `user_roles`
row uses; it does not say the leaf is selected from `user_roles`, and it does not mention grants. ADR-007 names no
table. The text therefore **does not decide** whether a live SCHOOL grant is "the authenticated principal's durable
relationship". The change is consistent with OWNER-GRANT-001 (scope lives in each grant), which the builder's own
record notes is a delegated decision treated as a proposal until the PROFILE/TRUST receipts are signed. This change
must be presented as an implementation of an owner reading (OWNER-GRANT-001), not as ADR conformance; the record's
open owner question (label at A plus grant at B; is a `user_roles` label still a durable relationship) stands and
should be widened to the base rule itself.

## 2. Every reader of `leafSchoolId` (non-test, `grep -rn "leafSchoolId" backend/src --include="*.ts"`)

| Reader | Before (grant-only) | Now | Gated by a carried capability? |
|---|---|---|---|
| `auth-ceremonies/capability-decision.helper.ts:50` `decideOperation` (via `AuthorizationSnapshotService.require`, `graph-auth-ceremonies-policy-helper.ts:226`) | leaf null, SCOPE_MISMATCH or NO_CAPABILITY | leaf set, still NO_CAPABILITY | Yes: `capabilities` come from `AuthorizationSnapshotService.grants()`, which returns `[]` (`authorization-snapshot.service.ts:100-102`); every decision denies |
| `identity-link.service.ts:46`, `identity-repair.service.ts:54` | require leaf = own snapshot leaf; denied NO_CAPABILITY | same | Yes, same empty capability set |
| `application-intake.{controller,service}.ts` (`leafSchoolId: body.organization_id`) | session hint; an existing request snapshot wins | same | Yes, same empty set; route disabled in release 1 (authority-field-denylist note) |
| `identity-link.controller.ts:63` (`leafSchoolId: null` hint) | hint only | same | n/a |
| `release-authority-execution-registry.helper.ts:116` `resolveAttestedHttpIdentity` | null, so `EXECUTION_IDENTITY_UNRESOLVED` 503 on every SCHOOL operation | `SCHOOL(tenant, leaf)` identity, which profile selection then matches | The leaf is a scope selector for the ADR-007 gate, a restriction. Stage two runs in `ReleaseAuthorityFenceInterceptor`, after every guard; the operation's own authorization (`SchoolCapabilityGuard`, `admitAcademicOperation`) reads the grant store itself. A named school may only confirm the leaf (`:120-123`), and a route-guard `organizationScope` must cover it (`:128-131`) |
| `record-boundaries/transfers/transfer-decision.helper.ts:172` | different variable (`leafSchoolIds` argument), not the snapshot | unchanged | n/a |

No reader found where a leaf alone grants access. Residual note: on a SCHOOL-scoped route that has neither a
roles guard nor an `organizationScope`, the registry's two cross-checks are skipped and only the handler's own
authorization remains; that was already true for label principals and is not widened here.

## 3. Who newly gets a leaf

| Shape | Before | After | Test |
|---|---|---|---|
| no label, one grant | null | grant school | builder spec "grant-only school administrator"; e2e "serves" |
| no label, grants at two schools | null | null | builder spec "deny by default"; verification e2e "live grants at two schools" |
| no label, two grants same school | null | that school | builder spec "two grants in the same school" |
| tenant-level label (`organization_id` null) + one grant | null | grant school | builder spec "a label row naming no school" |
| label at A + grant at B | A | A (unchanged; owner question) | builder spec + verification spec "label at school A and a grant at school B" |
| revoked grant | null | null | builder spec; verification e2e (reason `EXECUTION_IDENTITY_UNRESOLVED`) |
| expired grant | null | null | builder spec; builder e2e |
| not yet effective | null | null | builder spec |
| archived / inactive school | null | null | builder spec |
| group organization | null | null | builder spec |
| grant in another tenant / principal of tenant B with a tenant A row | null | null | builder spec; verification spec "principal of tenant B never obtains a leaf in tenant A" |
| grant row of own tenant naming another tenant's school | null | null | verification spec |
| platform-revoked principal (`public_users.status = 'revoked'`) | null | leaf may be set, snapshot `revoked = true`, registry refuses | verification spec + verification e2e (reason `EXECUTION_IDENTITY_UNRESOLVED`) |
| SCHOOL grant whose role is not a school role (`platform_operator`, legacy `admin`, `parent`) | null | null | verification spec |
| SCHOOL grant with no organization | null | null | verification spec |
| tenantless principal with a grant row | null | null, no grant-leaf read issued | verification spec |
| disagreeing profile organization | null | null (veto) | builder spec + e2e |

## 4. Revocation freshness

The snapshot is built per request (`requestAuthorizationSnapshot`; the `pending` WeakMap and the attach symbol are
keyed on the request object). The BFF path validates the provider token on every request
(`BffSessionAuthenticator.authenticate` -> `validateProviderAccessToken`) and carries the snapshot only on that
request's fresh principal object (`supabase.strategy.ts:315`). No cache keyed on the principal was found in `auth`,
`auth-ceremonies` or `common/guards` (the only in-memory caches are JWKS, BFF key versions and the tenant-keyed
subscription status). Behaviour: verification spec "a revoked grant loses its leaf on the very next request" and
"a grant that expires between two requests loses its leaf on the next request"; builder e2e and verification e2e
show the revoked administrator refused on its next request.

## 5. Tenant isolation

Every read in the new path is predicated on the profile tenant: `access_grants.findMany` (`tenant_id`, SCHOOL scope,
principal), `access_grant_revocations.findMany` (`tenant_id`), `organizations.findMany` (`tenant_id`) in
`school-capability-grants.helper.ts`, and `organizations.findFirst` (`tenant_id`) in the leaf helper. Pinned by the
verification spec "every read of the grant leaf path carries the principal tenant predicate" (a tenant A revocation
fact does not reach a tenant B grant) and by behaviour in "a principal of tenant B never obtains a leaf in tenant A".
`node scripts/check-tenancy-invariants.mjs` exits 0.

## 6. The production-mode test

Real: generated practice release root, production boot loader and receipt installation, registry, gate, fence,
build allowlist, request snapshot and leaf rule, operator invitation and acceptance helpers with the OWNER-GRANT-001
template, `admitAcademicOperation`, `GradePublishedReadService`. Faked: `PrismaService` (one in-memory store),
`ReleaseAuthorityStore` (STAGED row and cohort assignment built from the generated files), `SupabaseGuard`
(names the subject only), the BFF intake marker, `GradeReviewQueueService`, `CacheService`; `MfaPolicyGuard` not
mounted.

Finding: under mutation M1 (the pre-fix rule restored) the builder's "sibling school administrator is refused" and
"another tenant ... is refused" cases still pass: they are refused by profile selection either way, so they did not
discriminate the leaf. Added (`verification:` cases in the e2e) a spy on `ReleaseAuthorityGate.deny` so each refusal
is pinned to its reason: revoked grant, two-school grants and platform-revoked principal refuse with
`EXECUTION_IDENTITY_UNRESOLVED`; the sibling and other-tenant administrators now DO resolve a leaf and refuse with
`NO_MATCH`. Own school 200, sibling assessment 404, omitted op, veto and bad profiles reach the gate as claimed.

## 7. Query budget (INV-SCALE-001)

Measured with a temporary copy of `scale-request-query-count.spec.ts` (user_roles empty, profile organization null,
one teacher SCHOOL grant; the copy was deleted, nothing committed): the grant-only request issues **18** operations
(the pinned representative label request: 15). The three extra reads are `access_grants.findMany`,
`access_grant_revocations.findMany`, `organizations.findMany` in the snapshot build, and `SchoolCapabilityGuard`
then reads the same three again. INV-SCALE-001 says "The same row MUST NOT be read twice in one request" and "A
duplicate MAY be removed only by memoisation whose lifetime is the one request". The builder's statement that the
ceiling is unchanged is literally true (the pinned request is a label principal) but every first-school account is
created by invitation, so the representative production request is the grant-only one. The ceiling was not changed.

## 8. Mutations (each restored with `git show HEAD:path > path`)

The builder's four mutations are not listed in its record; the two below are the ones its spec titles target.

- M1 (builder) grant fallback removed: 19 tests fail, including the e2e "serves".
- M2 (builder) union of labels and grants for every principal: 2 tests fail (label principals unchanged).
- M3 (own) first of many schools instead of exactly one: 3 tests fail.
- M4 (own) profile veto removed: 2 tests fail (spec and e2e).

## 9. Changes required for ACCEPT

1. Present the rule as implementing OWNER-GRANT-001, not ADR-006/ADR-007 conformance; raise to the owner whether a
   live SCHOOL grant is the ADR-007 "durable relationship" (and the label-vs-grant case).
2. INV-SCALE-001: remove the duplicate grant-row read for grant-only principals with request-scoped memoisation
   shared by the snapshot build and `SchoolCapabilityGuard`, or record an owner/CTO decision re-measuring the
   representative request as grant-only. Until then a grant-only request is 18 against 15.
3. Spec-only type error, not caught by transpile-only jest: `release-auth-p2-gap2-admin-leaf.repo-contract.test.ts:152`
   (`cohort: { ...body.cohort }`, TS2322) under the project `tsconfig.json`.

Added by this verification (one commit): `backend/src/auth/leaf-school-resolution.verification.spec.ts`, the four
`verification:` cases in `backend/src/release-authority/release-auth-p2-gap2-admin-leaf.repo-contract.test.ts`, this record.
