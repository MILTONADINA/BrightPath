# OWNER-COMMERCIAL-001 — Commercial terms for the first school and public pricing

| Field | Value |
| --- | --- |
| Decision IDs | `PRODUCT_SPEC.md` row `OWNER-COMMERCIAL-001`; profile row `BP-SAAS-ACTIVATE-001`; census LB-19 and LB-27 |
| Accountable | Product, commercial, finance and legal owners (the owner; counsel for the agreement) |
| Status | DECIDED, AMENDED by J-C01, J-C03, J-C07, J-C08; record: [OWNER_DECISIONS_2026-10-07.md](OWNER_DECISIONS_2026-10-07.md#owner-commercial-001) (line 492) |
| Unblocks | The school's entitlement (without an active or trial subscription, `SubscriptionGuard` answers 402 Payment Required), tenant provisioning (LB-19) and the public pricing page |

## Question

On what terms does the first school use BrightPath, and what does the public
site say about pricing?

## Options

| Option | Consequence |
| --- | --- |
| **A. No-charge controlled-release agreement for a fixed term** | One written agreement covering scope, data, support, the observation window and exit (data return and deletion, set with LB-08). The operator activates the one subscription from those terms (`BP-SAAS-ACTIVATE-001`); no catalogue, trial, renewal or payment operation is needed |
| B. Paid pilot invoiced manually | Adds BrightPath's own invoicing, tax and collection decisions and a manual payment path for the school's subscription |
| C. Publish the earlier price list | The site advertised a free plan, $3 and $5 per student per year, a 30-day trial and mobile-money acceptance. None is backed by an approved catalogue, a trial operation or a payment provider, so it cannot be claimed (`BP-TRUTH-AC-001`) |

## Recommendation

**Option A** for the controlled release. The public site says pricing is agreed
directly with each school until an approved catalogue exists; the LB-27 change
already does this. Subscription lifecycle rows beyond activation
(`BP-SAAS-CATALOG-001`, `-TRIAL-001`, `-RENEW-001`, `-PAST-DUE-001`,
`-SUSPEND-001`, `-CANCEL-001`, `-REACTIVATE-001`) stay disabled; the
agreement's term covers the observation window.

## Until decided

No free, default, trial or paid subscription is assumed (`OWNER-COMMERCIAL-001`).
The school cannot use the product until an entitlement is activated.

## Evidence

- `backend/src/common/guards/subscription.guard.ts` (402 for missing, expired,
  cancelled or suspended subscriptions).
- `apps/marketing/src/app/pricing/page.tsx` before LB-27 (the earlier claims).

## How to answer

"Commercial: Option A, term _length_, counsel drafts the agreement."
