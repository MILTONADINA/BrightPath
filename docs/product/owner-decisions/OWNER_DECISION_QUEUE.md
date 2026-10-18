# Owner decision queue — controlled first-school release

Prepared 2026-10-07 for the draft profile
[`../release-profiles/FIRST_SCHOOL_PORTAL_V1.md`](../release-profiles/FIRST_SCHOOL_PORTAL_V1.md).
Each packet is one page with options, consequences, cost and a recommended
answer. Nothing here is decided until the owner answers; a recommendation is
not a decision. Ordered by how much each answer unblocks.

## Time-critical owner action (not a packet)

**LB-01 — preserve `db-backup-2026-09-11` before 2026-10-10 21:17 CDT.** It is
the only off-platform database copy (owner mandate record of 2026-10-07). Note
from the census: nightly backups fail at `pg_dump` with `ENOTFOUND`, not because
of billing, so paying GitHub will not bring them back.

## Already decided

**LB-02 — does global Blueprint semantics gate the controlled release?** No.
Decided under the owner's mandate as D6 on 2026-10-07 and recorded in
[`../DELIVERY_PLAN.md`](../DELIVERY_PLAN.md#recorded-owner-direction-d3-and-d6).
The owner may override it.

## Open decisions

| # | Packet | Question | Recommended answer | Unblocks | Needed by |
| --- | --- | --- | --- | --- | --- |
| 1 | [LB-04](LB-04-FIRST-SCHOOL-TOPOLOGY.md) (`OWNER-TOPOLOGY-001`) | Which school, country, type, topology and actors? | One standalone primary or secondary school, staff-only | LB-07, LB-08, LB-29, locale/currency/timezone, providers, LB-19, the profile's cohort | Now |
| 2 | [LB-08](LB-08-LEGAL-PRIVACY.md) (`OWNER-LEGAL-001`) | Engage counsel for the legal matrix, DPO duties, agreement and notices? Interim: pause the live contact form? | Local counsel in the school's jurisdiction, engaged the week LB-04 is answered. Interim: pause the form now and point the calls to action at the listed email address (Option A) | Real data anywhere, privacy notice and terms, lead capture, rights, retention | Start now; externally paced. The interim answer is needed before `ReleaseAdmissionGuard` deploys |
| 3 | [LB-10](LB-10-RELEASE-TRUST.md) (`OWNER-RELEASE-TRUST-001`), written by the release-authority lane on `feature/release-authority` | Signing identities and quorum, key custody, revocation, emergency authority | See that packet | LB-09, the staging candidate, any `ENABLED` profile | The 2026-11-15 checkpoint |
| 4 | [OWNER-DOC-001](OWNER-DOC-001.md) | Accountable owner, approval receipt form, the ladder name for a pre-convergence release, and what the D6 subset contains | Milton Adina; owner-signed commit or PR approval with exact digests; profile-qualified readiness (Option A); the wide subset, list A plus the referenced control prerequisites (Option W) | Profile approval after LB-06; activation | Parts 1, 2 and 4 before the subset approval; part 3 by 2026-11-15 |
| 5 | [OWNER-IDENTITY-001](OWNER-IDENTITY-001.md) | Which ceremonies; who needs MFA? | Password, recovery and initial password, invitation acceptance; TOTP MFA for operator and administrators | LB-16 scope, LB-20, `require_mfa` | Before LB-16 starts |
| 6 | [OWNER-COMMERCIAL-001](OWNER-COMMERCIAL-001.md) | Terms for the first school; public pricing? | No-charge controlled-release agreement for a fixed term; no public prices | The entitlement (otherwise 402), LB-19, marketing | Before provisioning |
| 7 | [LB-28](LB-28-HOSTING.md) (`OWNER-VERCEL-001`) | Which hosting plans and projects? | Vercel Pro; Supabase Pro with staging and production projects; PITR later | LB-30, LB-31, LB-32 | Staging about a week before 2026-11-28 |
| 8 | [LB-29](LB-29-DOMAIN-DNS.md) | Which domain and hostnames? | One `.com`; `app.` for portal and `/api`, apex for marketing, authenticated email | BFF origin, CORS, CSP, LB-17 | Before LB-17 |
| 9 | [OWNER-PROVIDER-001](OWNER-PROVIDER-001.md) | Which external providers? | Resend for invitation and recovery email only; no payment, SMS or push provider | LB-17, LB-08 subprocessor list | With LB-29 |
| 10 | [OWNER-INVITE-001](OWNER-INVITE-001.md) | Who invites whom, how, for how long? | Staff-only email invitations, single-use, 72-hour expiry, bound to the intended grant | LB-20 | Before LB-20 |
| 11 | [OWNER-GRANT-001](OWNER-GRANT-001.md) | Which roles and capabilities? | Five roles mapped to list A, with separation of duties | LB-20, LB-21 | Before LB-20 |
| 12 | [LB-07](LB-07-SCHOOL-POLICY.md) (academic, attendance, finance, communication) | Which school policies, at which versions? | Encode the school's own written policies; fallback: attendance and fees before grades | LB-22, LB-23 | With the school, after LB-04 |
| 13 | [OWNER-FILE-001](OWNER-FILE-001.md) | Uploads, and how does the existing roster get in? | No portal uploads; one catalogued, audited operator onboarding operation | The onboarding gap; any upload | With the LB-06 review |
| 14 | [OWNER-API-001](OWNER-API-001.md) | Adopt the identifier and error contract for list A? | Yes, as written in the specification | LB-11 | Before LB-11 |
| 15 | [LB-26](LB-26-TELEMETRY.md) (`OWNER-TELEMETRY-001`) | Which telemetry may leave? | Operational signals and scrubbed backend errors only; PostHog and portal Sentry off | Portal configuration, CSP, LB-08 list | Before LB-30 |
| 16 | [OWNER-UX-001](OWNER-UX-001.md) | Screens, devices, networks, language, accessibility, service worker; does attendance run in the portal for this cohort? | List A screens; desktop Chrome/Edge and one low-end Android model; English; WCAG 2.2 AA; no service worker; portal attendance as profile-approved supplemental access until the native app ships (Option P) | LB-24; the attendance exception in profile section 4 | Before LB-24 |
| 17 | [OWNER-EXPORT-001](OWNER-EXPORT-001.md) | Any exports or report cards? | None at launch; report cards only if a term ends in the window | Report cards, exports | When LB-22 starts |
| 18 | [OWNER-OPS-001](OWNER-OPS-001.md) | Critical journeys, targets, on-call, recovery, abort | Solo on-call in school hours with paper dual-running for four weeks; RTO 4 h, RPO 24 h | LB-32, LB-33, LB-35 | Before staging rehearsal |
| 19 | [OWNER-ARTIFACT-001](OWNER-ARTIFACT-001.md) | The exact artifact set and rollback | Same-commit backend and portal through Vercel's Git integration | LB-35, any readiness claim | Before the launch candidate |

## Raised by the LB-06 review

The subset review record raised ten further decisions, each written as a packet
in [`LB-06-REVIEW-DECISIONS.md`](LB-06-REVIEW-DECISIONS.md): K14 (does the
record count as independent) and F01 to F09 (onboarding, the subset reading,
case exclusions, payment reversal, the entitlement's end, fee approval, the
topology shape, MFA, and what the operator may search or write). They amend
rows 1, 4, 5, 6, 10, 12, 13 and 18 above; once answered, the answer there governs.
K14 comes first, because no approval receipt can bind the review record before
it.

## Not owner decisions here

- **LB-06**, the independent subset review, is meant to be done by a different
  session; see
  [`../release-profiles/FIRST_SCHOOL_PORTAL_V1_SUBSET_REVIEW.md`](../release-profiles/FIRST_SCHOOL_PORTAL_V1_SUBSET_REVIEW.md).
  The first record shares its parent session with the preparer (LB-06-K14). The
  owner then approves or rejects its result under OWNER-DOC-001.
- The merge-chain approvals (G-06 to G-16) and per-change Graph Engineering
  approvals are prepared by the merge lane: the landing route for the seven
  integrated lanes is one packet, [`LB-13-LANDING-ROUTE.md`](LB-13-LANDING-ROUTE.md),
  backed by [`../INTEGRATION_REPORT_2026-10-07.md`](../INTEGRATION_REPORT_2026-10-07.md).
- The PRODUCT_SPEC and SHIPPING_SCOPE posture wording lands through the
  governed rebind in [`../pending-bound-edits/`](../pending-bound-edits/README.md).

## Fast path

If the owner wants every recommended answer at once, one reply settles rows 4
to 19 except row 12, LB-07, which needs the school: "Accept the recommended
answers in OWNER_DECISION_QUEUE.md rows 4-19, except 12." Rows 7 and 8 still
need the purchases and the domain name, LB-04 and LB-08 need their own details,
and LB-10 has its own packet. Do not take rows 4 and 13 through the fast path:
the LB-06 review found that row 13's recommended operator-run onboarding
conflicts with the profile's rule that the operator has no routine access to
school content (LB-06-F01 and F09), and row 4's receipt must wait for LB-06-K14.
Answer those two in `LB-06-REVIEW-DECISIONS.md`.
