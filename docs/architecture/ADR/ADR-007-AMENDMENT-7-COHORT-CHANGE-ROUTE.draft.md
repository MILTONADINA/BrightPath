# ADR-007 Amendment 7 — Cohort-change route, boot policy v4 and the bound invitation step-up

Status: ACCEPTED BY THE OWNER 2026-12-18 CST — SIGNED (document decision only; activates nothing).

Draft status before the decision: DRAFT — NOT ACCEPTED, NOT SIGNED.

## Scope and authority

This draft serves the existing ADR-007 D-CP-8 change-cohort design through
POST /api/v1/release-authority/cohorts/changes. It does not serve revoke-key,
change a signer class, admit a product journey or activate any release.
It also binds the platform-administrator invitation step-up as a v4
prerequisite (below). A real target may install v4 only after the owner
approves this amendment.
Agents never sign; this document is not an acceptance receipt.

Closed scope (frozen 2026-12-15): exactly the cohort-change route with boot
policy v4, and the invitation step-up binding with its storage. Tenant
subscription activation, commercial offers and trial operations are not part
of this amendment and gain nothing from it; any later change goes to
Amendment 8.

## Closed policy version

brightpath.release-boot-policy.v4 is exactly v3 plus the final operation row
control-plane:release-authority.change-cohort. Its prerequisite binding is
PLATFORM_RELEASE_CONTROL plus LIVE_RELEASE_OWNER. The anchored original v4
bytes are checked before projecting the shared contract onto unchanged v3;
v2 and v3 gain no operation, route authority or prerequisite admission.
V4 retains all v3 scheduler and v2 runtime-pin requirements.

## Bound invitation step-up

V4 additionally binds
`identity.platform_administrator.invitation_issue` to exactly
`PLATFORM_ROLE_GRANT` and `FIRST_SCHOOL_AND_PROVISION_GRANT`, the actor class
used by provision. This adds a prerequisite binding only, not a control-plane
operation or a boot bypass for invitation issuance. Admission selects the
installed policy's closed binding table; v2/v3 refuse this bound elevation.
The operator needs the live provision grant and active factor, not a
release-owner grant or an empty tenant database: invitation follows provision.
Unbound role-grant elevation remains profile-required. The invitation itself
still requires its enabled PUBLICATION profile, its catalogue gates (recent
re-authentication and AAL2) and independent handler checks. The binding admits
the pre-profile elevation; it is not a single-use proof of one invitation.
The practice PUBLICATION operation list excludes web-session elevation;
school-user elevation continues through TENANT_SCHOOL.

Storage: the additive migration
`20261215140000_control_plane_pending_elevations_amendment7.sql` admits the
cohort-change pending row only under PLATFORM_RELEASE_CONTROL and the
invitation pending row only under PLATFORM_ROLE_GRANT, and lets a
PLATFORM_ROLE_GRANT session elevation carry both digest fields or neither;
every earlier operation keeps its purpose. Its proof is
`supabase/migrations/tests/control_plane_pending_elevations_amendment7.test.mjs`.

## Transport and reconciliation

The validated body contains actor_ref, document, membership and intent_id only.
The document and membership are exact strings; no client-selected signer class
is accepted. The server parses the signed revision, verifies the membership
digest, classifies effective authority and selects the existing D-CP-8 signer
class inside the durable transaction. An owner operator session and
purpose-bound PLATFORM_RELEASE_CONTROL elevation are required; the elevation
binds the document digest and existing cohortChangeIdempotencyKey.

The readable sha256 intent_id is that existing deterministic cohort change
idempotency key (operation, target, cohort, revision and exact document digest),
not a second independent receipt identifier. A different or unreadable intent
is refused before effects. This reuses the durable revision receipt without a
schema change. GET /api/v1/release-authority/intents/:intentId resolves that
receipt only for its original target and principal, returning COHORT_CHANGED.
A commit, revision, assignment and fence remain atomic; the route adds no raw
write authority. Existing service-only callers retain their contract.

## Verification and containment

INV-SEC-267 binds exact-policy, HTTP refusal/effect and prerequisite tests.
Rollback is to leave v3 installed, which refuses the new operation and both
bound elevations; the migration only widens CHECKs and needs no data repair. Local test success is not graph admission, owner approval,
release readiness, installation or a live-target result.
