# OWNER-INVITE-002 — Platform administrator invitation admission

Status: ACCEPTED BY THE OWNER 2026-12-18 CST — SIGNED (document decision only; activates nothing).

Draft status before the decision: DRAFT — NOT ACCEPTED, NOT SIGNED. No operation is admitted or enabled.

## Exact proposed contract

This is a separate admission contract, not an inference from OWNER-INVITE-001,
PROFILE-R2 row 10, or Amendment 4's provisioning authority. Its acceptance would
approve only the contract below. Runtime activation still requires the exact
reviewed artifact, catalogue, profile, manifest and activation receipt.

- Catalogue operation id: `identity.platform_administrator.invitation_issue`.
- Execution binding:
  `backend:POST /api/v1/platform/tenants/:tenantId/administrator-invitations`.
- Requirement: `BP-INVITATION-ISSUE-001`; acceptance:
  `BP-INVITATION-ISSUE-AC-001`. This is the platform bootstrap variant, not the
  tenant/school staff invitation binding `identity.invitation.issue`.
- Actor: a live, non-impersonating platform operator, authenticated through the
  same-origin BFF cookie and CSRF contract, with current AAL2 and recent
  purpose-bound reauthentication. A role label, request tenant, owner signature
  or provisioning success is not actor authority. Re-read the live grant and
  profile, and refuse self-invitation.
- Scope: one server-validated tenant and exactly one leaf school belonging to
  that tenant. Validate lifecycle/entitlement before issue; no platform-wide
  school-content authority is conferred. The only ceiling is
  `ceiling:school_administrator`; the caller cannot select another grant.
  Manifest scope is the fixed deployment-target PUBLICATION; authentication is
  CONTROL_PLANE over BFF_SESSION only. This is a manifest-gated BUSINESS_HTTP
  operation, not an addition to Amendment 4's closed boot bypass list. The
  existing handler independently proves the live operator and target leaf.
- Effect: one pending invitation per issuance intent, with no provider subject,
  password, principal binding or grant at issue time. Setup completion, not
  `POST /api/v1/identity/invitations/accept`, is row 11's acceptance ceremony
  under Amendment 5. No separate accept operation is admitted by this contract.
- Budget: the route's existing 20-per-60-second throttle, plus the invitation
  quota enforced by `assertInvitationQuota`: O-21-1 permits at most 20 issues
  per inviter per hour and 150 live pending invitations per leaf. Missing or
  invalid ceremony configuration refuses issue; retries do not reset the quota.
  The single-use invitation and setup lifetime is the configured 72 hours
  (259200 seconds), never extended by replay.
- Link custody: the product's in-app delivery port returns the one-purpose HTTPS
  portal setup URL only in the first authenticated 201 response. The operator
  hands it to the intended administrator in person or through an approved
  private channel. No email delivery, captured email, staging capture, database
  token read, general provider credential or logged link is authorized. The
  token is high-entropy, hashed at rest and bound to contact, tenant, leaf
  school, purpose and grant ceiling. It is a capability, not account discovery.
- Projection: `id`, `state`, `expires_at`, `version`, `link_shown`, and only on
  first delivery `setup_link`. Use the existing one-time-link response guard:
  no-store and no idempotency-response cache. No token, link, email, credential
  or password enters logs, audit payloads, metrics or exported evidence.
- Audit: issue and its tenant/school-scoped audit row commit atomically;
  platform refusals record the operator and closed outcome code without target
  identifiers or payload. Setup records claim/completion and the existing-
  subject-not-bound outcome without identifiers in the public answer. Audit
  failure cannot silently authorize a business mutation.
- Replay: the same issuance intent and same semantic request returns the same
  invitation metadata without its link; changed content refuses. A lost link
  requires the authorized revoke/reissue journey, not retrieval of stored
  plaintext. Concurrent issue, setup, revocation and reissue must have one
  database-arbitrated outcome and no duplicate grant.

## SETUP-EXISTING-SUBJECT (CTO decision, 2026-12-13 02:42 CST)

First-school administrators must be invited with an address that has no account.
A subject not created by this invitation's claim is never bound by contact
equality: set no credential, link nothing, leave the invitation pending, record
"existing subject, not bound", and answer exactly like successful setup
(including the anti-enumeration timing floor). V1 has no separate
proof-of-control or authenticated invitation acceptance escape hatch.

When this invitation creates a provider subject, its subject reference and claim
time must be durably bound to this claim as part of the creation protocol; the
claim is the idempotency key. Retry after interruption uses only that recorded
reference and binds at most once. An unrecorded contact match is the existing-
subject case, never recovery evidence. An expired link requires authorized
reissue; the replacement inherits the recorded reference through explicit
`reissued_from` lineage with deletion restricted, not by contact lookup.

## Required conformance before activation

1. A typed catalogue entry and all execution/projection/tenancy/security census
   checks for this exact binding, initially disabled and absent from any enabled
   manifest. No addition to Amendment 4's closed boot/control-plane bypass list.
2. Production-mode proof of invitation -> setup/complete -> fresh sign-in, with
   no separate accept request, capture file, mail sink or database credential
   shortcut. Verify exactly one leaf-school administrator grant.
3. Interrupted-setup retry binds once; a pre-existing subject never binds; both
   answers are identical. Reissue preserves only claim lineage. Prove refusal on
   expiry, revocation, wrong contact, narrowed inviter and foreign school.
4. Approved profile, frozen catalogue/artifact digests, manifest signatures and
   the target-specific live-activation receipt. Contract acceptance alone is not
   that evidence and cannot activate the operation.

## Owner decision

Accepting this exact contract together with Amendment 5 approves in-app,
owner-custody setup under the email-off O10 ruling. For this setup path only, it
supersedes Amendment 5's blanket statement that setup cannot serve real users
until system mail is admitted. It grants no mail authority; recovery delivery
remains excluded. Neither signature enables an operation without the separately
reviewed frozen artifact, manifest and live-activation receipt.

ACCEPT approves the exact proposed contract, including SETUP-EXISTING-SUBJECT,
subject to every activation prerequisite above. REJECT approves nothing. Either
choice is made only by the owner's own signed commit; agents never sign.
