# OWNER-PROVIDER-001 — External providers in the first release

| Field | Value |
| --- | --- |
| Decision IDs | `PRODUCT_SPEC.md` row `OWNER-PROVIDER-001`; `BP-INT-PROVIDER-001`; census LB-17, LB-23 and LB-27 |
| Accountable | Product, finance, operations and legal owners (the owner) |
| Status | OPEN |
| Unblocks | The single email operation for invitations and recovery (LB-17); the provider list counsel reviews (LB-08); the payment wording on the public site (LB-27) |

## Question

Which external providers act for BrightPath in the first release?

## Facts

- Payment integrations for M-Pesa, MTN MoMo, Airtel Money and Stripe exist in
  backend code, but there are no live credentials (census G-66) and no callback
  authority. The draft specification's tranche says a manual-only profile
  cannot claim provider settlement.
- Email: the backend email service uses Resend (`backend/package.json`), while
  hosted Supabase Auth sends its own invitation and recovery mail. A custom SMTP
  server for Supabase Auth is a Pro feature. The June 2026 snapshot lists
  Resend's free tier at 3,000 messages per month and 100 per day.
- A verified sending domain needs LB-29.

## Options

| Option | Consequence |
| --- | --- |
| **A. One email provider (Resend); no payment, SMS or push provider** | Resend sends invitation and recovery mail for both the backend and Supabase Auth (custom SMTP) from the verified domain. Fees are recorded manually as cash or bank payments |
| B. Supabase's built-in email | Intended for testing, rate-limited, and sent from Supabase's domain rather than BrightPath's; unsuitable for real staff accounts |
| C. A different email provider | Another integration and subprocessor to add and test |
| D. Enable a payment provider now | Needs live merchant accounts, callback authority under ADR-007, reconciliation evidence and new legal review; out of scope for the first school |

## Recommendation

**Option A.** It reuses the integrated provider, keeps one subprocessor for
email, and matches the profile's manual-payment design.

## Until decided

Provider effects and provider availability claims stay disabled
(`OWNER-PROVIDER-001`); LB-17 waits.

## How to answer

"Providers: Option A."
