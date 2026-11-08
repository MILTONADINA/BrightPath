# FIRST_SCHOOL_PORTAL_V1 — re-plan, 2026-11-07

> **Amended 2026-11-07 by [OWNER-2026-11-07-C](../owner-decisions/OWNER_DECISIONS_2026-11-07.md#owner-2026-11-07-c):** hosting and deployment are deferred. M1-M3 are unchanged. M4 becomes "release candidate, host-independent"; everything that needs a real host moves to M5, which is dated only once the owner picks a host.

Approved in principle by the owner ([OWNER-2026-11-07-A](../owner-decisions/OWNER_DECISIONS_2026-11-07.md#owner-2026-11-07-a), item 4). It replaces the lapsed 2026-10 schedule.

This plan is an estimate, not release evidence. A date here never satisfies a gate; only the receipts named in each milestone do. Every date assumes the owner-only items listed under each milestone arrive by the date shown. A missed owner item moves only the milestones that depend on it.

## Starting point (census, 2026-11-07)

The census classed each list A row from route presence only, with no behaviour tests run:

- **Every list A row is PARTIAL or MISSING.** Serial effort was estimated at 100–170 engineer-days, low confidence.
- **MISSING:**
  - mounted BFF routes and the portal's cookie transport;
  - learner batch with enrolment;
  - payment reversal and fee policy versions;
  - grade correct/withdraw and audit search;
  - attendance-commit idempotency.
- **PARTIAL:**
  - the invitation ceremony (7-day expiry versus the decided 72 hours);
  - TOTP (backend only);
  - attendance, assessments and grades, invoices and payments, statements;
  - telemetry (still on).

Throughput observed on 2026-11-07: roughly seven feature PRs a day through implementation, independent re-verification and a three-to-four-lens review gate, with one fix round typical on money and auth paths.

## Milestones

### M1 — Wave 1 merged to dev: target 2026-11-10

**True by then:**

| Change | PR |
|---|---|
| Invitation expiry is 72 hours and tokens are hashed at rest | #435 |
| Payment reversal | #436 |
| Audit search | #437 |
| Fee policy versions | #438 |
| BFF routes mounted behind the default-off switch | #439 |
| Contact form paused | #440 |
| Browser telemetry off | #441 |
| Grade correct/withdraw | in progress |
| Generic offline write queue removed from the portal | in progress |
| Self-host API and portal wiring | #433, #434 |

Each change has its own review-gate record.

**Owner items:** none.

### M2 — Wave 2, list A complete in code: target 2026-11-17

**True by then:**

- **The portal runs on the BFF.** It uses the same-origin cookie session and no longer persists a Supabase browser session (ADR-005 release blocker closed).
  - Recovery, invitation acceptance and the TOTP step-up run through the BFF.
- **New list A capabilities:**
  - learner batch with enrolment;
  - attendance-commit idempotency;
  - invoices issued from a published fee version, with manual settlement;
  - statements;
  - publication and projection for grades.
- **Every list A row is backed by a behaviour test**, not by route presence.

**Owner items:** none. The LB-07 school policy values enter as configuration when supplied; the decided product-safety defaults apply until then.

### M3 — Local staging with full v1 journeys: target 2026-11-21

**True by then:**

- **Staging stack:** the ADR-009 stack (`deploy/selfhost`) runs on this Mac or a second free VM with synthetic data only.
- **Journeys:** each of the five roles' journeys runs end to end in a browser, recorded.
- **Gates:** the canonical backend receipt is CURRENT and `ci-local-gates.sh` reports `GATES: ALL PASS` on the staged commit.
- **Recovery:** the restore drill is executed and recorded.

**Owner items:** none for local staging.

### M4 — Release candidate: target 2026-11-28

**True by then:**

- **K14 reconciled:** the blind second review is reconciled with the first. The PROFILE-R1/R2 receipts are issued for the owner's approval.
- **Preflight:** PREFLIGHT_CHECKLIST.md is completed for v1.
- **Device measurement:** the profile's journeys are measured in Chrome on the owner's Android phone against staging, under an adverse network.
- **Production stack:** production is provisioned on Oracle Always Free behind Cloudflare. Resend is verified for the school's sending domain.

**Owner items:**

| Item | Needed by |
|---|---|
| Oracle Cloud, Cloudflare and Resend accounts created and signed in | 2026-11-21 |
| Owner's Android phone available for the Chrome-on-staging measurement ([OWNER-2026-11-07-B](../owner-decisions/OWNER_DECISIONS_2026-11-07.md#owner-2026-11-07-b)) | 2026-11-24 |

The first school's identity is not needed before shipping ([OWNER-2026-11-07-B](../owner-decisions/OWNER_DECISIONS_2026-11-07.md#owner-2026-11-07-b)): it is captured at onboarding, and ADR-009 precondition 2 must clear before that school's real data is entered.
| Approval of the receipt PR | — |

### M5 — First school live: target 2026-12-01 at the earliest

**True by then:**

- The owner has approved the release profile receipts.
- The school's administrator has accepted their invitation.
- Production signals (health, backup, restore) are green for 72 hours.

**Owner items:** the school's agreement and go-live date; at onboarding, the school's legal name and country, and clearance of ADR-009 precondition 2 for that country before real data is entered.

## What would move these dates

- **A review-gate REJECT on a money or auth path** costs about one day per fix round.
- **The K14 review finding subset errors** needs owner decisions, and could add several days.
- **Counsel requiring in-country hosting** (ADR-009 precondition 2) reopens hosting.
- **Local CI capacity:** three self-hosted runners are the merge bottleneck today, at about 50 queued runs.
