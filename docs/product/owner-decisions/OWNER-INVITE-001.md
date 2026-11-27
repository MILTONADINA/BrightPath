# OWNER-INVITE-001 — Staff invitations

| Field | Value |
| --- | --- |
| Decision IDs | `PRODUCT_SPEC.md` row `OWNER-INVITE-001`; profile rows 10-12; census LB-17 and LB-20 |
| Accountable | Product, security and tenant-governance owners (the owner) |
| Status | DECIDED 2026-11-21: Option A (CTO, spec-derived; provider choice remains OWNER-PROVIDER-001) |
| Unblocks | Invitation issue, acceptance and revocation (LB-20); the single email operation (LB-17) |

## Question

Who may invite whom, through which channel, with what expiry and binding, and
how is a wrong or lost invitation recovered?

## Facts

- Three invitation delivery paths exist today: the Edge function
  `send-invitation-email` (contained: hosted Edge entrypoints answer 503),
  Supabase `inviteUserByEmail` through hosted Auth email, and the backend email
  service. LB-17 moves delivery onto one NestJS operation.
- An invitation never proves identity by address alone and cannot widen the
  inviter's delegation ceiling (`BP-INVITATION-ACCEPT-AC-001`).

## Options

| Option | Consequence |
| --- | --- |
| **A. Staff-only invitations by email** | The platform operator invites the school's bootstrap owner; school administrators invite staff into grants they themselves may issue ([OWNER-GRANT-001](OWNER-GRANT-001.md)). One email channel ([OWNER-PROVIDER-001](OWNER-PROVIDER-001.md)). Single-use, high-entropy, hashed token bound to email, tenant, school and intended grant; 72-hour expiry. Acceptance sets a password through the BFF and enrols MFA for administrator roles. Recovery is revoke and re-issue |
| B. As A with a longer expiry (7 days) | Fewer re-sends; a stolen link stays usable longer |
| C. Guardian and student invitations too | Needs LB-04 Option B and LB-08 approval first |

## Recommendation

**Option A.** It matches the staff-only cohort and the one-provider email path,
and the short expiry limits the life of a forwarded or stolen link. The
operator can re-issue at no cost.

## Until decided

Invitation issue, accept and revoke stay disabled (`OWNER-INVITE-001`).

## How to answer

"Invitations: Option A" (or B).

## Decision

**Option A**, recorded 2026-11-21 by Claude (CTO) under the owner's standing
delegation of decisions ("every decision/blocker → advisor → record → act",
2026-11-18). This is not an owner signature. Each element of Option A was
traced to an already-approved source before recording; nothing was chosen
fresh:

| Element of Option A | Source that already fixes it |
| --- | --- |
| Operator invites the bootstrap owner; administrators invite staff only into grants they may issue | OWNER-GRANT-001 (DECIDED Option A); CTO-DELEGATED-2026-11-20 D4 (first administrator by invitation only); feature-21 FR-025 |
| Staff only (no guardian/student invitations) | Option C needs LB-04 Option B and LB-08 first (this record); FIRST_SCHOOL_PORTAL_V1 is the staff cohort |
| Single-use, high-entropy, hashed token bound to email, tenant, school and intended grant | LB-06-F08; feature-21 FR-026; BLUEPRINT §17.2 ("pending, scope/purpose-bound, single-use authorizations") |
| 72-hour expiry | feature-05 FR-013 (setup link 259200 s, "equal to the 72 h invitation expiry"), AUTH-CEREMONY-LIFETIMES |
| Acceptance sets a password through the BFF and enrols MFA for administrator roles | OWNER-IDENTITY-001 (DECIDED Option A); feature-05 US-05.3, FR-011 |
| No provider user at invitation time; the subject is created at the emailed setup step and bound only at acceptance | BLUEPRINT §17.2 ("create no active user, random password or role"); feature-96 BR-02 / FR-009 |
| Recovery is revoke and re-issue | BP-INVITATION-REVOKE-001 |

**Not decided here:** the production email provider. Delivery goes through the
single NestJS email operation (LB-17), and the provider behind it is
OWNER-PROVIDER-001 (OPEN), a launch-packet item. Local staging uses a loopback
mail catcher and needs no provider. If the owner prefers Option B (7-day
expiry), only the configured lifetime changes.

## Amendment 2026-11-24 (delegated advisor decision, Q-08)

Q-08 (how a guardian invitation binds to the verified relationship and what
counts as proof of guardianship) is answered for build step 4 of the P3
guardian/student/payer matrix (row G-10), under the same standing delegation as
the 2026-11-21 record. This is not an owner signature and the owner may reverse
it.

- The staff invitation ceremony (`POST /identity/invitations`) gains a
  `guardian` purpose. A `staff` invitation is unchanged and stays the
  OWNER-INVITE-001 Option A ceremony.
- A guardian invitation names exactly ONE existing `learner_relationships` row
  of purpose `guardian` in the inviter's leaf school, in a live state and
  effective interval, whose party is a guardian record not yet bound to any
  provider subject (`guardians.user_id IS NULL`). It grants no role and names
  no role ceiling.
- Issuing requires the release gate to admit the guardian relationship row
  (`BP-GUARDIAN-LINK-001`) and the inviter to hold
  `relationship.guardian.write` (OWNER-GRANT-001; staging-only under Q-09). A
  role label, rank or wildcard never creates that authority.
- Acceptance binds the verified accepting subject as that relationship's party
  once (PRINCIPAL-BIND-001) and grants nothing else. A revoked, disputed,
  ended, superseded or future relationship, an already-bound party, a replay,
  or a withdrawn guardian release row refuses with the same generic refusal as
  every other unusable invitation (FR-019, FR-020, FR-026). The hashed
  single-use token, the 72-hour expiry and the delivery-failure withdrawal are
  unchanged for both purposes.
- Proof of guardianship is the evidence recorded when the relationship itself
  was established (`proof_ref`, BP-GUARDIAN-LINK-001); this ceremony trusts an
  existing live relationship and adds no second evidence step, no contact
  equality check (FR-010) and no new relationship. Which evidence may establish
  a guardian relationship, and any custody or consent restriction, remain under
  FR-018 and LB-08.
- The legacy parent OTP verification ceremony is not reused or extended; it
  stays disabled.

