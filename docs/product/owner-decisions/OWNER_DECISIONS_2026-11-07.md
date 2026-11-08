# Owner decisions, 2026-11-07

### LB-28-A1

**LB-28 amendment: free hosting replaces the paid Vercel Pro and Supabase Pro plans.**

Status: **DECIDED** by the owner in chat on 2026-11-07 ("we can actually just ship for free"), and confirmed the same day by the owner's reply "approve 1–4" to proposal item 1 (see [OWNER-2026-11-07-A](#owner-2026-11-07-a)). It amends [LB-28](OWNER_DECISIONS_2026-10-07.md#lb-28). Where the two differ, this record governs.

**Decision.** FIRST_SCHOOL_PORTAL_V1 runs on the self-hosted free target of [ADR-009](../../architecture/ADR/ADR-009-SELF-HOSTED-FREE-TARGET.md):

- one Oracle Always Free Ampere A1 VM;
- Cloudflare DNS and Tunnel as the only ingress;
- Caddy serving the portal and `/api` on one origin (ADR-005 same-origin BFF).

The Vercel Pro and Supabase Pro purchases in LB-28 are cancelled. Staging runs the same stack (a second free VM, or this Mac, with synthetic data).

**Rationale.**

- ADR-009 records the cost and terms facts.
- The commercial-use terms (precondition 1) were read from primary sources on 2026-11-07 and recorded in ADR-009.
- The same-origin Caddy layout satisfies ADR-005 Decision 5 without a Vercel rewrite.

**Reverses if.**

- Oracle reclaims or refuses the instance in a way the restore drill cannot absorb.
- Counsel requires in-country hosting that the free target cannot provide (ADR-009 precondition 2).
- A card-payment feature is enabled on a free Cloudflare property (Cloudflare terms 2.2.1(h)).

**Owner action.**

- Create the Oracle Cloud account (card required, no charge for Always Free) and the Cloudflare account. Claude cannot create accounts or enter passwords.
- Once you are signed in, the configuration can be done for you in the browser.
- Name the first school's legal name and country (LB-04). That decides whether ADR-009 precondition 2 applies.

### OWNER-2026-11-07-A

**Owner approval of the four-item proposal of 2026-11-07.**

Status: **DECIDED** by the owner in chat on 2026-11-07, verbatim reply: "approve 1–4".

The four items approved:

1. **Free hosting.** Production runs on ADR-009 (one Oracle Always Free A1 VM, Cloudflare Tunnel and DNS, Caddy serving the portal and `/api` on one origin). LB-28's Vercel Pro and Supabase Pro purchases are cancelled ([LB-28-A1](#lb-28-a1)). Idle-reclamation mitigation: upgrade the Oracle account to Pay As You Go while using only Always Free resources ($0). That this exempts the instance from reclamation is common practice, not stated on Oracle's page; the restore drill remains the real control.
2. **K14 blind second review** ([LB-06-K14](OWNER_DECISIONS_2026-10-07.md)) runs as a separate session from [brief v2](../release-profiles/FIRST_SCHOOL_PORTAL_V1_SUBSET_REVIEW_V2.md) on a mechanically isolated input set. The CTO reconciles the two review records; the owner's single act is approving the resulting receipt PR.
3. **Native apps and the App Store are out of v1**, as FIRST_SCHOOL_PORTAL_V1 already states. iOS simulator testing starts with release 2, after the native session-storage ADR decision.
4. **Dates.** The 2026-10 schedule has lapsed. Staging and launch dates are re-planned from the 2026-11-07 implementation census in [FIRST_SCHOOL_PORTAL_V1_PLAN_2026-11-07.md](../release-profiles/FIRST_SCHOOL_PORTAL_V1_PLAN_2026-11-07.md).

**Still owner-only** (Claude cannot create accounts or enter passwords): the first school's legal name and country (LB-04); Oracle Cloud, Cloudflare and Resend sign-ups; a low-end Android device for the device/network measurement.
