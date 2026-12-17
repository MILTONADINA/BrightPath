# ADR-007 Amendment 7 — Cohort-change route and boot policy v4

Status: DRAFT — NOT SIGNED

## Scope and authority

This draft serves the existing ADR-007 D-CP-8 change-cohort design through
POST /api/v1/release-authority/cohorts/changes. It does not serve revoke-key,
change a signer class, admit a product journey or activate any release.
A real target may install v4 only after the owner approves this amendment.
Agents never sign; this document is not an acceptance receipt.

## Closed policy version

brightpath.release-boot-policy.v4 is exactly v3 plus the final operation row
control-plane:release-authority.change-cohort. Its prerequisite binding is
PLATFORM_RELEASE_CONTROL plus LIVE_RELEASE_OWNER. The anchored original v4
bytes are checked before projecting the shared contract onto unchanged v3;
v2 and v3 gain no operation, route authority or prerequisite admission.
V4 retains all v3 scheduler and v2 runtime-pin requirements.

OPERATOR-STEPUP-BOUND additionally binds
`identity.platform_administrator.invitation_issue` to exactly
`PLATFORM_ROLE_GRANT` and `FIRST_SCHOOL_AND_PROVISION_GRANT`, the actor class
used by provision. This adds a prerequisite binding only, not a control-plane
operation or a boot bypass for invitation issuance. Admission selects the
installed policy's closed binding table; v2/v3 refuse this bound elevation.
The operator needs the live provision grant and active factor, not a
release-owner grant or an empty tenant database: invitation follows provision.
Unbound role-grant elevation remains profile-required. The invitation itself
still requires its enabled PUBLICATION profile and independent handler checks.
The practice PUBLICATION operation list excludes web-session elevation;
school-user elevation continues through TENANT_SCHOOL.

Storage prerequisite (not installed by this draft): the pending-elevation
operation/purpose CHECK and session-elevation binding CHECK must admit this
exact invitation/PLATFORM_ROLE_GRANT pair and its two digest fields. The
current narrower CHECKs refuse the write. An additive migration and its SQL
proof remain required before this path is executable against PostgreSQL.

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
Rollback is to leave v3 installed, which refuses the new operation and its
bound elevation. Local test success is not graph admission, owner approval,
release readiness, installation or a live-target result.
