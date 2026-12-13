# First-school production admission authority — 2026-12-13

Status: BLOCKED — authority review only; no operation enabled.

## Scope and authority

Reviewed on `fix/prodadmit-20261213`, starting at integration head
`a8cbe8fb519e50d44a0a239b513eb61a4fadf9ff`. This is the authority-first stop
required by this job, not an implementation or production-readiness claim. The
F04a-c observations are reported rehearsal evidence from
`/Users/milto/Projects/BrightPath-runtime/work/bp-job-dry-rehearsal-b76-Rwh4rF/repo/docs/evidence/dry-rehearsal-b76-20261213.md:178-180`,
not HTTP results reproduced in this session.

- ADR-007 is accepted through TRUST-R2 and TRUST-R4 despite its historical
  Proposed status line:
  `docs/product/owner-decisions/ADR007_TRUST_R2_RECEIPT.md:3-15` and
  `docs/product/owner-decisions/ADR007_TRUST_R4_PREPRINCIPAL_RECEIPT.md:13-19`.
  Its exact pre-principal list is only sign-in, refresh and logout:
  `docs/architecture/ADR/ADR-007-SIGNED-RELEASE-AUTHORITY.md:748-753`. Lines
  809-817 explicitly withhold setup/acceptance pending another amendment and
  state that the first school cannot be onboarded in production mode.
- Amendment 4 is owner-signed, not an outstanding signature request. Commit
  `c543aecf4e` introduces the acceptance receipt and detached signature;
  `backend/release-control-acceptance/ADR-007-AMENDMENT-4.receipt:1-5` binds
  SHA-256 `01e8ba0cb532a7dd586b7d9fdcc5c40c6a294100f509720aa5783891f36cc51e`.
  `shasum -a 256 docs/architecture/ADR/ADR-007-AMENDMENT-4-RELEASE-CONTROL-RUNTIME.md`
  returned that same digest in this session. The amendment's historical
  signature-pending heading does not negate that later receipt. Its section 7
  names five release-control operations and provisioning, not invitation issue
  or administrator activation; its section 8 keeps the baseline at exactly three
  pre-principal operations:
  `docs/architecture/ADR/ADR-007-AMENDMENT-4-RELEASE-CONTROL-RUNTIME.md:317-357,359-405`.
- Amendment 3 is rejected and grants no authority:
  `docs/architecture/ADR/ADR-007-AMENDMENT-3-PRE-PRINCIPAL-CEREMONIES.draft.md:3-9`.
  Amendment 5 remains draft, not accepted or signed:
  `docs/architecture/ADR/ADR-007-AMENDMENT-5-PRE-PRINCIPAL-FIRST-SCHOOL.draft.md:3-17`.
- PROFILE-R2 is unsigned and approves nothing:
  `docs/product/receipts/PROFILE-R2-FIRST_SCHOOL_PORTAL_V1.md:3-8,28-31`. Its
  section 8 prerequisites remain required before offering it to sign
  (`:344-410`); even a signature is design confirmation, not runtime activation
  (`:299-320`). Proposed profile rows are not an admitted operation set:
  `docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1.md:3-10,91-99`.

## Exact-binding authority table

Every route below is POST. No accepted authority already admits any of these
three exact bindings; requirement-level intent is not operation admission.

| Rehearsal / exact execution binding                                                | Accepted authority already admitting this binding                                                                                                                                                                                                                                                                                                                                                    | Current catalogue / implementation evidence                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | Unsigned authority needed and precise signature boundary                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | Disposition                                                                                                  |
| ---------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| F04a — `backend:POST /api/v1/platform/tenants/:tenantId/administrator-invitations` | None. `docs/product/owner-decisions/OWNER-INVITE-001.md:28,48-61` records the delegated bootstrap-invitation design, explicitly not an owner signature. Amendment 4's provisioning authority (`docs/architecture/ADR/ADR-007-AMENDMENT-4-RELEASE-CONTROL-RUNTIME.md:247-266`) is not authority for this separate route; `:340-357,398-405` prohibit inference for routes outside its closed rulings. | Controller exists at `backend/src/identity/platform-administrator-invitations.controller.ts:64-90`, including the one-time-link response. No exact typed entry exists. The different binding `POST /api/v1/identity/invitations` is `identity.invitation.issue`, tenant/school-scoped USER, and projects no token (`backend/src/release-catalogue/release-catalogue.entries.ts:2860-2898`); it cannot be reused for a tenant-less platform operator's one-time setup-link response. `docs/deployment/HOSTED_RUNBOOK.md:873-878` expressly reserves unsigned catalogue admission for that changed 201 body. | The owner must sign a reviewed admission contract/profile covering this exact platform binding, scope, custody and one-time-link projection, after its applicable review/evidence. PROFILE-R2's proposed row 10 is only administrator-to-staff intent (`docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1.md:97`); signing the current draft does not by inference supply this missing exact contract. Amendment 5's four-operation table does not name this route (`docs/architecture/ADR/ADR-007-AMENDMENT-5-PRE-PRINCIPAL-FIRST-SCHOOL.draft.md:30-35`). No existing Amendment 5 signature alone unblocks it.                                                                                                                                                                                                               | BLOCKED; do not add a binding or widen the control-plane/profile list.                                       |
| F04b — `backend:POST /api/v1/auth/web-session/setup/complete`                      | None. Accepted ADR-007 explicitly admits only three pre-principal ids and withholds setup completion (`docs/architecture/ADR/ADR-007-SIGNED-RELEASE-AUTHORITY.md:748-753,809-817`). Signed Amendment 4 preserves the three-only baseline (`docs/architecture/ADR/ADR-007-AMENDMENT-4-RELEASE-CONTROL-RUNTIME.md:359-405`).                                                                           | Handler exists at `backend/src/auth/web-ceremonies/recovery-ceremony.controller.ts:103-130`; no exact typed catalogue entry exists. `backend/src/common/release-pre-principal-ids.ts:22-36` contains only login, refresh and logout. Rehearsal reports HTTP 404 `RELEASE.OPERATION.DISABLED`; this session makes no new HTTP claim.                                                                                                                                                                                                                                                                        | The owner must accept/sign Amendment 5 for `auth.bff.setup_complete` (`docs/architecture/ADR/ADR-007-AMENDMENT-5-PRE-PRINCIPAL-FIRST-SCHOOL.draft.md:30-35`), issue its receipt superseding TRUST-R4 for the named new ids, and sign the applicable reviewed profile (PROFILE-R2 remains unsigned). Reviewed catalogue/channel/TCB changes and new artifact/manifest signatures are separate prerequisites (`:93-125`). Its non-boot ENABLED PUBLICATION manifest must replace the three-only baseline (`:83-91`); signing Amendment 5 activates nothing. Mail remains excluded (`:46-49,114-115`); no rejected Amendment 3 mail authority is inherited.                                                                                                                                                                          | BLOCKED pending those owner acts and reviewed implementation; preserve refusal.                              |
| F04c — `backend:POST /api/v1/identity/invitations/accept`                          | None. Accepted ADR-007 withholds invitation-accept ids (`docs/architecture/ADR/ADR-007-SIGNED-RELEASE-AUTHORITY.md:809-817`). Amendment 4 does not add this binding.                                                                                                                                                                                                                                 | Existing controller still requires a verified subject and invokes separate acceptance (`backend/src/identity/identity-invitations.controller.ts:106-133`). Catalogue commentary deliberately omits row 11 (`backend/src/release-catalogue/release-catalogue.entries.ts:2850-2859`); `backend/src/release-catalogue/release-catalogue-rows10-14.spec.ts:148-161` pins its absence from both catalogue and execution registry. Rehearsal reports HTTP 404 `RELEASE.OPERATION.DISABLED`; no reproduction is claimed here.                                                                                     | Signing Amendment 5 or PROFILE-R2 alone cannot admit this separate route. Amendment 5 explicitly says it does not become PRE_PRINCIPAL and makes setup completion row 11's acceptance (`docs/architecture/ADR/ADR-007-AMENDMENT-5-PRE-PRINCIPAL-FIRST-SCHOOL.draft.md:41-44`). The owner must first resolve that proposed ceremony versus the current two-call setup/accept journey (`docs/deployment/HOSTED_RUNBOOK.md:879-902`), then sign an exact reviewed amendment/admission contract for any retained separate acceptance binding, its authentication/scope/effect/replay contract and applicable profile. Alternatively, a reviewed owner-approved setup-only ceremony needs implementation/conformance proof; it does not authorize this old binding. No signature-ready authority for the separate route is identified. | BLOCKED on a material ceremony/admission decision; never infer permission from row 11 or a verified subject. |

## Stop boundary and verification scope

- F04a: an owner-signed exact platform invitation admission contract is missing.
- F04b: Amendment 5, its TRUST-R4 successor receipt and the applicable profile
  remain owner-gated.
- F04c: Amendment 5 excludes the separate accept route; a new exact
  owner-approved contract is required if it is retained.

The draft Amendment 5 setup-only wording and the runbook/current controller's
separate acceptance call are an unresolved contract mismatch, not a missing
catalogue binding that this worker may repair. PROFILE-R2 is not permission to
resolve it by enabling both routes.

No backend, DTO, route, catalogue, profile, invariant or generated contract is
changed. The only deliverable is this authority table, committed before any
implementation. No accepted-authority fix was identified, so no failing-first,
mutation, touched-suite/coverage, backend tsc/eslint, traceability, G3.x/G5.5 or
INV-AUTHZ-167/169 run is claimed. Those implementation checks are deferred, not
waived or reported as passing. No live deployment, provider operation or school
onboarding was performed. Resume only after the named owner decisions and
signatures, then implement within their exact scope and run the required proof.
