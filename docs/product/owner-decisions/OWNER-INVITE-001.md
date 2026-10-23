# OWNER-INVITE-001 — Staff invitations

| Field | Value |
| --- | --- |
| Decision IDs | `PRODUCT_SPEC.md` row `OWNER-INVITE-001`; profile rows 10-12; census LB-17 and LB-20 |
| Accountable | Product, security and tenant-governance owners (the owner) |
| Status | OPEN |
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
