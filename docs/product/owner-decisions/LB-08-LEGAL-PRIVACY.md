# LB-08 — Legal and privacy matrix, DPO duties, school agreement and subprocessors

| Field | Value |
| --- | --- |
| Decision IDs | Census LB-08; `PRODUCT_SPEC.md` row `OWNER-LEGAL-001`; `BP-LEGAL-001` |
| Accountable | Qualified legal, privacy and safeguarding counsel in the school's jurisdiction, engaged by the owner |
| Status | OPEN; needs LB-04 (jurisdiction). Externally paced, so start as soon as LB-04 is known |
| Unblocks | Any real learner or staff data, staging with real data, the privacy notice and terms, lead capture, rights and incident handling, telemetry retention |

## Question

Will the owner engage counsel in the named jurisdiction to produce the
versioned legal and data-class matrix (`docs/architecture/specs/SECURITY_SPEC.md`
section 3), state the DPO and registration duties, draft the data-processing
agreement with the school, and approve the public privacy notice and terms?

## Options

| Option | Consequence | Cost |
| --- | --- | --- |
| **A. Local counsel in the school's jurisdiction** | Matrix, agreement and notices fit the actual law | Counsel fees; the budget record says "varies" (`docs/LAUNCH_REQUIREMENTS_AND_BUDGET.md`) |
| B. Generic templates without counsel | Not allowed: no country enters a production profile without the approved matrix | — |
| C. Wait for one firm covering several countries | Useful for general availability, slower for one school | Higher, later |

## Recommendation

**Option A**, engaged the same week LB-04 is answered. The inventory below is
the brief for counsel. It states facts and proposals; it draws no legal
conclusion.

## Inventory for counsel

**Roles (proposed).** The school is the controller and BrightPath the processor.

**Data classes.** As in the draft profile, section 5: staff accounts; learner
records without national ID, health, safeguarding, discipline, photos or
address; academic records; attendance; fee obligations and manual payment
records; audit facts; secret-bearing session records; redacted operational
signals. No guardian data and no learner or guardian logins in the first release.

**Subprocessors in the first release (proposed).**

| Provider | Purpose | Location fact from the repository |
| --- | --- | --- |
| Vercel | Hosts portal, backend and marketing; runs crons | Portal and marketing functions pinned to `iad1` (US East) in `apps/portal/vercel.json` and `apps/marketing/vercel.json`; `backend/vercel.json` sets no region, so the platform default applies (verify) |
| Supabase | PostgreSQL database and Auth | Region not recorded in the repository; the owner reads it from the project settings |
| Email provider ([OWNER-PROVIDER-001](OWNER-PROVIDER-001.md)) | Invitation and recovery emails only | Depends on the provider chosen |
| Sentry, only if [LB-26](LB-26-TELEMETRY.md) enables it | Scrubbed backend error reports | Depends on the Sentry project region |
| GitHub | Source code and CI. The nightly backup uploads an **unencrypted** gzipped `pg_dump` as an Actions artifact kept 30 days (`.github/workflows/backup-database.yml`) | With real data, GitHub would hold personal data; encrypt the dump or move backups to a covered provider before go-live |

**Present in code, kept off in the first release.** Anthropic (AI drafting on
school content, `backend/src/ai/`), Africa's Talking (SMS), Firebase Cloud
Messaging (push), Stripe, M-Pesa, MTN MoMo and Airtel Money (payments), PostHog
(analytics with a session-recording configuration), and optional LogRocket,
Datadog and Bugsnag initializers in the portal.

**Transfers.** Hosting is US-based for Vercel's `iad1`; Supabase's region is
unknown. A cross-border transfer analysis is needed for the jurisdiction.

**Retention, rights and incidents (proposed for counsel to set).** Data kept for
the pilot term, then returned and deleted within a period counsel sets, with
backups following. Rights requests handled manually through the school as
controller. Incidents handled by a rehearsed manual runbook with the
jurisdiction's deadlines.

**Public texts counsel must reconcile.** The marketing privacy page lists
M-Pesa, Airtel Money, MTN MoMo and Stripe as payment processors and FCM for
push, claims compliance with POPIA, NDPR/NDPA, the Kenya Data Protection Act
and the Malabo Convention, and states fixed retention periods (90 days, 7 years,
2 years, 30 days) and a cookie banner. The terms list those payment methods,
three plan tiers, a free trial, refunds, Kenyan governing law and Nairobi
arbitration. None of this is enabled or approved; the marketing lane left the
text unchanged and marked it with a TODO pointing here. The repository's
`docs/legal/` templates are generic and unreviewed.

## Until decided

No real student data anywhere, including staging. Dependent collection,
disclosure, retention and provider capabilities stay disabled
(`OWNER-LEGAL-001`).

## How to answer

"Engaging _firm_ in _country_ on _date_", and send counsel this page and the
draft profile.
