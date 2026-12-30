# ADR-007 Amendment 4 — release-control runtime (DRAFT)

Superseded: the final text is
[ADR-007-AMENDMENT-4-RELEASE-CONTROL-RUNTIME.md](ADR-007-AMENDMENT-4-RELEASE-CONTROL-RUNTIME.md).

Status: DRAFT / PROPOSED. Not accepted, not signed, activates nothing. Decision
id: CTO-RELEASE-CONTROL-PROPOSAL-001 (CTO, under the owner's delegation). The
owner accepts by signature only; agents never sign. This file does not edit
`ADR-007-SIGNED-RELEASE-AUTHORITY.md`. It answers the five open decisions
OD-RUNTIME-1..5 recorded in
`docs/evidence/release-control-runtime-20261208.md:153-220`.

## Rule while this stays a draft

The answers below may be rehearsed only on a practice runtime: a verified
practice boot policy on a practice-marked SELF_HOSTED target (TRUST-R3,
`docs/product/owner-decisions/ADR007_TRUST_R3_PRACTICE_STACK_RECEIPT.md:19`;
`backend/src/release-authority/practice-release-stack.helper.ts:63-87`). Every
other runtime stays uninstalled and refusing until the owner signs this
amendment. This is now code: `releaseControlRuntimeRefusal`
(`backend/src/release-authority/release-control-runtime-admission.helper.ts`)
decides whether the control authority may be installed, the provider factory
(`release-authority-control.providers.ts`, `runtimeControlAuthority`) applies
it, and `RELEASE_CONTROL_AMENDMENT_ACCEPTED = false` pins the missing
acceptance. Clause: INV-AUTHZ-110.

## OD-RUNTIME-1 — release-control step-up purpose

**Proposal.** Add one dedicated purpose to the closed catalogue,
`PLATFORM_RELEASE_CONTROL`: one purpose, one power. It is a platform purpose
(tenant = null), honoured only for a tenant-less session whose principal holds a
live release-owner grant (OD-RUNTIME-2), proved by the existing ceremony
(password + fresh TOTP, `ELEVATION_METHOD`), bound to session, generation,
principal and current factor. Freshness window: 5 minutes, shorter than the
general 15-minute window. Admission, transition, recovery and lookup all need
it. `PLATFORM_ROLE_GRANT` and `PLATFORM_TENANT_LIFECYCLE` are not reused.

**Extends.** ADR-007 D-CP-2 (`ADR-007-SIGNED-RELEASE-AUTHORITY.md:192-197`: "MFA
step-up" with no named purpose), `:96-98` ("remain blocked by the decision list
below, not defaulted to an operator session"); INV-AUTHZ-044
(`PLATFORM_INVARIANTS_SPEC.md:4638-4646`), which names exactly two platform
purposes.

**Contradiction check.** No accepted ADR-007 line names a purpose, so none is
contradicted. INV-AUTHZ-044 is a spec clause that has to be amended in the same
signed change.

**What blocks it in code (found while implementing).**

- The purpose list is closed in code at
  `backend/src/auth/web-credentials/session-elevation.policy.ts:12-30`
  (`ELEVATION_PURPOSES`, `PLATFORM_ELEVATION_PURPOSES`).
- The database refuses the value.
  `supabase/migrations/20261120150000_42_session_elevations_platform_scope.sql:13-19`
  adds `session_elevations_purpose_check` (five purposes) and
  `session_elevations_scope_matches_purpose`, which ties a null tenant to the
  two existing platform purposes.
- So a `PLATFORM_RELEASE_CONTROL` elevation cannot be stored without a new
  migration. Migrations are outside this job's write lanes, and the practice
  database is built from the same migrations, so there is no practice-only way
  around it.

## OD-RUNTIME-2 — who the owner operator is

**Proposal.** The owner operator is a tenant-less platform principal holding a
dedicated, non-delegable PLATFORM release-owner grant. Only two acts create it:

- the hosted first-operator bootstrap ceremony, in the same transaction and
  under the same advisory lock as the first operator grant; or
- an existing live release owner, under a fresh `PLATFORM_RELEASE_CONTROL`
  step-up, with a control-plane audit fact. Self-issue is refused.

The grant is re-read at use time, with revocation and profile liveness honoured
as `livePlatformRoleGrantRead` does
(`backend/src/auth/role-grants/role-grant.resolver.ts:175-215`). It is never
derived from a role label (RBAC.md:59-71) or from the boot receipt's
`owner_ref`, which stays informational (ADR-007 `:1162`: "it does not authorize
anything").

**Contradiction check.** It agrees with ADR-007 D-CP-2/D-CP-3 and `:1162`. It
does change two lines that are not ADR-007 lines and need the owner's signature:

- INV-AUTHZ-090 (`PLATFORM_INVARIANTS_SPEC.md`, "the fixed
  PLATFORM/platform_operator capability binding"; "Role, scope and operation
  inputs are forbidden"; "No HTTP route, release-control exemption, owner
  signature ... is created by this ceremony"). A release-owner grant is not an
  exemption: a session alone still never widens, and WIDEN still needs a
  root-key receipt (D-CP-4). But the ceremony would write a second fixed
  binding, so the clause must name it.
- OWNER-GRANT-001 ("the platform operator role itself is never issued through
  the API ... it is a bootstrap fact"). Issuing a release owner through the API
  by an existing release owner extends that rule and needs the owner's word.

**What blocks it in code.** `access_grants` is closed by
`supabase/migrations/20261117200000_30_first_school_role_grants.sql:33-62`:

- PLATFORM scope requires `role = 'platform_operator'`;
- `access_grants_role_closed` lists five roles.

A dedicated `platform_release_owner` role therefore needs a migration. The
nearest variant without a migration is a second PLATFORM `platform_operator` row
marked `purposes = ['RELEASE_OWNER']`, `delegable = false`,
`mfa_condition = 'REQUIRED'`. That still changes the bootstrap helper and the
hosted CLI `backend/scripts/bootstrap-hosted-operator.mjs:134-157`, which is
outside this job's lanes. It was not done.

## OD-RUNTIME-3 — origin of `observed_build` and `profile_contract`

**Proposal.** Both come only from the verified boot installation, never from a
request:

- `observed_build` is the measured artifact members and provenance digest that
  `installProductionBoot` already verifies before recording the receipt
  (`production-boot-policy.loader.ts:107-130`;
  `build-artifact-identity.helper.ts:94-134`).
- `profile_contract` is a reviewed contract file shipped in the release root as
  a separate protected installation input, pinned by its own digest and checked
  before parsing, in the same way as the policy (`:150-170`).

If either is absent, the context is incomplete and admission refuses (today's
behaviour, `manifest-admission.helper.ts:149-159,224,309-328`).

**Contradiction check.** It agrees with ADR-007 §2 (`:330-339,377-392`: "Neither
an artifact manifest nor a profile manifest may declare ...") and D-AC12-4.

**What blocks it in code.** `ReleaseAuthorityBootSource`
(`release-authority-gate.helper.ts:60-69`) has neither field. Its installed
`observation` (`BootObservation`, `boot-policy-verifier.helper.ts:76-90`)
carries the measured `build_provenance_digest` but not the artifact members that
`artifactBuildFindings` requires (`artifact-build-observation.helper.ts:13-45`).
So `observed_build` cannot be assembled from what the boot installation holds
today. Adding them changes `release-authority-gate.helper` and
`production-boot-policy.loader`, which are measured TCB modules
(`production-boot-probe.helper.ts:37-83`: FENCE_READER_OPERATION_GATE,
BOOT_POLICY_KEY_CLOCK_READER). So every boot policy pins a new TCB digest.
ADR-007 `:151-174` requires "a new content-addressed, separately authenticated
boot-policy version with owner receipt ... and the complete TCB adversarial
suite" for control-plane changes. That is a deployment act, not an agent change.
It was not done.

## OD-RUNTIME-4 — one route set for the control plane

**Recommended answer as ruled:** bind the catalogue's `release.control.*` ids to
the routes the release-authority controller already serves, so no route moves.

**Why it cannot be done as written.** The `release.control.*` ids are already
bound to routes another controller really serves: `/api/v1/release-control/*`,
served by `ReleaseControlController`
(`backend/src/release-control/release-control.controller.ts:58`; entries at
`release-catalogue.entries.ts:690-830`). Rebinding them to
`/release-authority/manifests/*` would unmap those feature-39 routes. That would
grow `backend/release-catalogue-unmapped.baseline`, which is shrink-only
(INV-AUTHZ-028, `scripts/check-release-catalogue.mjs` header). It would also
break the fr-007 unique-binding rule, as
`docs/audit/P2_A9_CONTROL_PLANE_20261125.md:8` already found. The ratchet is an
accepted gate, so it wins.

**Nearest answer.**

- Add new catalogue entries for the ADR's control-plane operations that
  `ReleaseAuthorityControlController` already serves, one-to-one: five routes,
  namely `admit-artifact`, `admit-profile`, `transitions` (the `transition` id),
  `recover` and `GET intents/:intentId` (the `lookup` id) (D-CP-1, `:182-191`;
  controller `release-authority-control.controller.ts:64-150`). Each entry would
  carry scope `CONTROL_PLANE`, idempotency `INTENT_ID`, effect `ZERO_OR_ONE` and
  boot rule `TCB_ONLY`. This shrinks the unmapped baseline by those five rows
  (`backend/release-catalogue-unmapped.baseline:1157,2686-2689`).
  `change-cohort` and `revoke-key` have service methods
  (`release-authority-control.service.ts`, `changeCohort`, `revokeKey`) but no
  route today; serving them is a later route addition, not a rebinding.
- Keep the feature-39 `/release-control/*` routes bound and deny-only. Their
  retirement is a separate OpenAPI-breaking change with its own review.

No route moves, so there is no OpenAPI break.

**Second blocker (accepted ADR line).** Binding alone does not make the routes
reachable. In a release-restricted runtime, the first refuser of an unmapped
binding is the feature-39 `ReleaseOperationGuard`: 404
`RELEASE.OPERATION.DISABLED` for any binding without a compiled typed entry
(`common/guards/release-operation.guard.ts:30-34,100-108`). With a typed entry
it is deny-only and defers to the ADR-007 decision (`:101-102`). That decision
(`ReleaseAdmissionGuard` → `ReleaseAuthorityGate.admitRestricted` →
`decideAdmission`) denies `NOT_ENABLED` unless a trusted ENABLED or STAGED
in-window manifest lists the operation
(`release-authority-decision.helper.ts:64-90`, `opensIngress` at `:143-161`). It
has no control-plane exemption. The first admission cannot come from a manifest
that does not exist yet. (In the p2-serve test the 404 at
`release-auth-p2-serve.e2e.spec.ts:585-588` occurs because that test module does
not mount the control controller: "the route is not mounted at all",
`:578-579`.)

ADR-007 `:151-174` makes the control-plane exemption the boot policy's closed
list. It is replaced only "after the open decisions and required owner approval"
in a new boot-policy version, and "This documentation changes no backend
constant and does not bypass today's health-only refusal". Mapping each HTTP
control route to its `control-plane:release-authority.*` id inside the gate
changes the measured `release-authority-gate.service`. That is the same signed
boot-policy act as OD-RUNTIME-3. It was not done, and the catalogue entries were
not added on their own: they would open nothing.

## OD-RUNTIME-5 — first-school provisioning route

**Proposal.** `POST /api/v1/platform/tenants/provision` is a closed PLATFORM
control-plane operation. It needs:

- a tenant-less platform principal holding the named capability
  `BP-TENANT-PROVISION-001` (`first-school-role.catalogue.ts:171-180`);
- the existing `PLATFORM_TENANT_LIFECYCLE` step-up, added to
  `ELEVATION_PURPOSE_ROUTES` for `TenantPlatformLifecycleController.provision`;
- a server-derived scope: the new tenant id is minted by the server and never
  selected by the caller;
- idempotency by intent id, as `TenantProvisioningService` already does;
- an audit record.

**Contradiction check.** It agrees with RBAC.md:59-71 ("Platform provisioning
... distinct operation classes") and the CLAUDE.md rule that a control-plane
operation has a closed catalogue class and server-derived scope.

**What blocks it.** A profile can enable an operation only in a
`TaggedProfileScope`. The closed kinds are `PUBLICATION`, `TENANT` and `SCHOOL`
(`release-authority.types.ts:112-115`), and there is no PLATFORM kind. Adding
one changes the profile manifest schema, whose digest
(`PROFILE_MANIFEST_SCHEMA_DIGEST`) is pinned in every boot policy. Listing
provisioning on the closed control-plane list instead changes
`RELEASE_AUTHORITY_CONTROL_PLANE_OPERATIONS` and the boot policy. Both are
digest-pinned artefacts, so neither was changed.

## What the code holds today (this commit)

- `releaseControlRuntimeRefusal` and `runtimeControlAuthority`: the control
  authority is installed only on a verified practice runtime. A verified
  production boot answers `RELEASE_CONTROL_AMENDMENT_NOT_ACCEPTED`, even with an
  operator-session source registered. An unverified boot answers
  `RELEASE_CONTROL_BOOT_UNVERIFIED`. A practice policy unmarked, on Vercel or on
  a production-identified target, and the marker with a production policy, all
  answer `RELEASE_CONTROL_PRACTICE_TARGET_REFUSED`.
- The operator-session source itself is not registered, because of the
  OD-RUNTIME-1/2 storage blockers above. A second gap: the adapter contract
  `OperatorSessionSource.resolve(reference)`
  (`release-authority-operator-session.adapter.ts:23-26`) receives only the
  session reference, while the closed session shape needs this request's
  idempotency key, evidence digest, channel, CSRF and rate-limit facts
  (`release-authority-control-auth.helper.ts:22-37`). The source therefore needs
  a request-bound resolver: the request passed explicitly, as
  `SessionElevationTenancyLifecycleStepUp.hasFreshElevation` does. That changes
  the adapter and transport contract, and belongs in the same change as the
  migration.

## Signing readiness

**Pattern used by the repository.** No `show`/`SIGN` signing script exists in
`scripts/`, `backend/scripts/` or `deploy/`. Owner acceptances are a receipt
file under `docs/product/owner-decisions/` whose status-changing commit the
owner signs with their registered key, carrying the exact amended bytes and
their SHA-256 (`ADR007_TRUST_R4_PREPRINCIPAL_RECEIPT.md:3-19`). The agent
drafts; the owner runs the signing command. So no script was written and no SIGN
mode exists to run.

**What the owner would sign (one receipt, TRUST-R5 if still free).**

1. This amendment, promoted from `.draft.md` to its final text, with its
   SHA-256.
2. The ADR-007 bytes, if the owner chooses to fold the five answers into ADR-007
   itself. That supersedes the TRUST-R4 digest binding for that file
   (`ADR007_TRUST_R4_PREPRINCIPAL_RECEIPT.md:13-19`).
3. The flip of `RELEASE_CONTROL_AMENDMENT_ACCEPTED` to `true` in
   `release-control-runtime-admission.helper.ts`, in that same signed commit.
4. Spec clauses amended in the same commit: INV-AUTHZ-044 (third platform
   purpose), INV-AUTHZ-090 (bootstrap writes the release-owner grant),
   INV-AUTHZ-110 (the acceptance exists).

**Artefacts whose bytes or digests change, and need re-signing or a new
version.** No artefact signed or pinned today was changed by this commit.

- A new boot-policy version, which every installed target must re-install
  through a root-signed boot-installation receipt (BR-3/BR-23/BR-24). Three
  things change the measured TCB digests in it:
  - the gate's control-route mapping (OD-RUNTIME-4);
  - the boot source carrying `observed_build`/`profile_contract` (OD-RUNTIME-3);
  - optionally, the PLATFORM profile scope kind (OD-RUNTIME-5), which changes
    `PROFILE_MANIFEST_SCHEMA_DIGEST`.
- Every profile manifest signed under the old schema digest, if the PLATFORM
  scope kind is chosen. Today no real profile is signed. Practice profiles are
  regenerated by the practice generator.
- Two migrations: `session_elevations_purpose_check` and
  `..._scope_matches_purpose` with `PLATFORM_RELEASE_CONTROL`, and
  `access_grants_role_closed`/`_role_scope`/`_scope_shape` for a
  `platform_release_owner` role (or the purpose-marker variant). These are
  reviewed schema changes, not signatures, but the receipt should name them.

**Deployment-time acts, never agent acts.**

- Root key generation and custody (BR-22/BR-23, ADR-007 `:1208-1209`).
- Protected installation of the boot policy, its digest, the root public key and
  the boot-installation receipt per target.
- Real target and cohort identities.
- The per-manifest `STAGED -> ENABLED` owner receipt (BR-17, `:1197`).
- Running the hosted first-operator bootstrap.
