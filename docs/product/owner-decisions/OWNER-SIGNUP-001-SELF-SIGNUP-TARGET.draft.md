# OWNER-SIGNUP-001 — Self sign-up target and the 30-day trial

Status: DRAFT — NOT SIGNED. Not accepted. This document approves, admits and
enables nothing. Only the owner accepts it, by his own signed commit; agents
never sign or mark it accepted.

## What this records

Two orders given to the build sessions on 2026-12-22 by the supervising
session, written here so that the repository states them and the owner can
accept or reject them.

### Target (order of 2026-12-22 02:27 CST)

"TARGET: the whole platform. It gets deployed, then any school signs up by
itself and adds its school. There is no planned first or pilot school. Build
everything."

Self sign-up is a core path: a person registers, confirms their email, creates
their school, becomes its administrator, and the school works at once, with no
operator step. Many schools do this at the same time. Rate limits, duplicate
schools, abuse, abandoned sign-ups and tenant isolation are covered. A school
whose sign-up is unfinished stays closed.

### Trial (order of 2026-12-22 03:07 CST)

"Every new school gets a 30-day free trial."

1. Start: a person registers, confirms their email and adds their school. The
   trial starts and the school opens at once, with every module and no payment
   details asked.
2. Length: 30 days by the server clock, from the moment the school opens. The
   length is versioned data next to the price list. The guard and the
   per-request snapshot agree, and no cache outlives the trial end.
3. During: the school sees the days left and the exact price for its active
   students and country. Reminders in the application at 7, 3 and 1 days, and
   by email once sending is on. A school may pay early; its paid period then
   starts when the trial ends.
4. End without payment: the school is read-only with export, and no data is
   deleted. Paying reopens it at once, on server-verified payment only. The 14
   days of full access belong to a paid school that misses a renewal, not to a
   trial that ends.
5. Abuse limits: one trial per school and per verified owner email, rate limits
   on sign-up, and a capped SMS allowance in the trial, as data. A second trial
   needs an operator's recorded decision.

The prices are not part of this decision: the versioned price list carries them
and is signed separately.

## Export by standing

A school may export its own data in its trial, paid and read-only standings. A
school the platform has restricted stays refused (`INV-AUTHZ-558`).

## Earlier decisions this would supersede

On signature, for the self sign-up target only, this supersedes the statements
that no trial is offered:

- [OWNER-COMMERCIAL-001](OWNER-COMMERCIAL-001.md), option A and "Until
  decided", recorded in
  [OWNER_DECISIONS_2026-10-07.md](OWNER_DECISIONS_2026-10-07.md#owner-commercial-001);
- the "Commercial terms" row of
  `docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1.md` ("no public plan,
  price, free tier or trial");
- the recommendation in
  `docs/product/BRIGHTPATH_REQUIREMENT_NOTES_20261009.md` section 5.8 to record
  "no free tier, trial or open sign-up" as a security control. Accepting this
  decision means that control is not recorded; the tenant-isolation rest of
  section 5.8 stands.

No signed file is edited. The controlled release for one named school keeps its
own terms unless the owner says otherwise.

## The requirement row this needs

The requirement register has no row for self sign-up. The proposed row is
`BP-TENANT-SELF-SIGNUP-001`:

> A school signs itself up with no operator step: a person registers, confirms
> their email, creates the school and becomes its administrator; the school
> works at once on a 30-day free trial and after it is read-only with export
> until a server-verified payment.

Acceptance `BP-TENANT-SELF-SIGNUP-AC-001`: two schools signing up from an empty
database each get their own tenant, school and administrator and neither sees
the other; an unconfirmed or abandoned sign-up stays closed; the caller chooses
no role, price or trial value; one identity gets no second trial without a
recorded operator decision; after 30 server-clock days the school keeps its
data, can export it and cannot write; a server-verified payment reopens it.

Adding the row also needs hand edits to the release profile's row counts and to
a file under `docs/product/receipts/`, so only the owner can do it. The exact
edits are listed under `owner_step` in
`docs/evidence/signup-integration-r7-report.json`.

Until the row exists, the five sign-up ceremony operations are catalogued as
pending registration and a release-restricted runtime answers each with the
disabled 404 (supervisor ruling 2026-12-23, confirmed by the owner before
main). Registering the row alone will not make sign-up serve: it also needs an
ADR-007 pre-principal admission for the five, with a newly signed artifact and
manifest.

## Owner decision

ACCEPT records the target and the trial terms above. REJECT records nothing.
Neither admits an operation: that still needs the requirement row, the
catalogued operations, the reviewed artifact, profile, manifest and activation
receipt.
