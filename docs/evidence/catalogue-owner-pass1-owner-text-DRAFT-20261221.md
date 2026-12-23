DRAFT - NOT SIGNED

Catalogue owner pass 1 — proposed owner wording, 2026-12-21

This file is proposal text, not a receipt, authority grant, enabled-operation
list, approval or signature. No canonical profile or receipt was changed.
The current implementation is PARTIAL; do not use this text to activate it.

Proposed bounded catalogue acknowledgement

I acknowledge that the reviewed catalogue source adds exactly these existing
FIRST_SCHOOL_PORTAL_V1 list-A prerequisites/operations:

- identity.self.roles.read — GET /api/v1/auth/roles, school principal's own roles.
- identity.self.password_status.read — GET /api/v1/users/me/password-status,
  school principal's own must-change-password flag.
- platform.tenant.restrict — POST /api/v1/platform/tenants/:tenantId/restrictions.
- platform.tenant.restriction_lift — POST /api/v1/platform/tenants/:tenantId/restrictions/:restrictionId/lift.
- operations.signal.journey.read — GET /api/v1/ops/signals/:journey.

Catalogue inclusion does not enable an operation. The exact signed manifest,
credential-channel contract, live grants, required purpose-bound elevation,
intent semantics and effect/read boundary remain independently mandatory.
The two own reads disclose only their authenticated subject. The three
platform routes use the pre-existing publication/deployment baseline model;
they do not gain TCB_ONLY or boot-exemption authority, synthetic school scope,
signal-inventory approval or access to school records.

I do not acknowledge operator ceremony closure, completion of the portal shell,
row-45 audit-lane closure, acceptance of any disabled list-B/list-C operation,
release readiness, a fresh canonical backend receipt or deployment approval.
Those outcomes are not established by this pass.

Unresolved decisions — owner or authorized cross-lane follow-up required

1. Decide the exact admission contract for the five dual-principal BFF
   MFA/elevation routes. Preserve school manifests and school-purpose checks.
   Tenantless operators must be authenticated through real BFF intake, derive
   their own principal/deployment authority server-side and require live
   platform grants. Unbound elevation must permit only
   PLATFORM_TENANT_LIFECYCLE; operation-bound bootstrap prerequisites remain
   separately constrained. Choose a reviewed versioned principal-class
   selection contract or authorize separate platform routes with both client
   projections migrated. Do not replace SCHOOL with PUBLICATION for all users.
   The same decision must cover tenantless own-shell reads and capabilities.
2. Authorize the users-lane repair for GET /users/me/profile: make an own read
   truthful about its effects rather than cataloguing its current implicit
   upsert as NONE. Keep PATCH /users/me/profile denied while the disabled
   account/contact requirement remains disabled; any change to that release
   decision requires the normal profile process, not this catalogue entry.
3. Authorize the UX-journeys lane to repair capability pagination metadata
   before cataloguing GET /me/capabilities. No paging-census exception is
   proposed.
4. Authorize the audit-lane split required by the delegated catalogue decision,
   coordinating controller and portal callers. Do not put both principal
   classes behind an inaccurate school-only entry.

Proposed PROFILE-R2 rebind wording — conditional, not executable

After all remaining admission decisions, integration classifications,
generated refresh, required canonical checks and owner review are complete,
rebind PROFILE-R2-FIRST_SCHOOL_PORTAL_V1.md section 5 and its per-id
traceability document to the actual final source tree. Re-evaluate the
artifact/profile/boot observation bindings for that same tree. The receipt
currently records DRAFT — NOT SIGNED; this proposal does not upgrade it.

The source file changed by this worker is:

    backend/src/release-catalogue/release-catalogue.entries.ts
    launch-base SHA-256: d1c3f3a970eae4833e66153e103e7e04847a5b7dd3f66e16cfaeadb553b4ce81
    current proposal SHA-256: ec8430aa41b88269b8e59395b55bb46f32880766f8564962b33001749e632554

These digests identify this worker's observed bytes only. They are not new
accepted receipt values. Recompute after integration; never sign a copied
value merely because it appears here. The new platform execution helper and
registry change also require fresh exact-artifact evidence; they are not
covered by an old boot observation.

Any eventual owner acknowledgement must state the exact artifact/source,
profile, admitted operation/channel set and current evidence references.
It must explicitly exclude the unfinished journeys until their own binding
checks pass. Milton signs any actual owner act in his own Terminal; this
worker neither signs nor supplies signing material.
