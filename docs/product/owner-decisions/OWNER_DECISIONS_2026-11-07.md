# Owner decisions, 2026-11-07

### LB-28-A1

**LB-28 amendment: free hosting replaces the paid Vercel Pro and Supabase Pro plans.**

Status: **DECIDED** by the owner in chat on 2026-11-07 ("we can actually just ship for free"). It amends [LB-28](OWNER_DECISIONS_2026-10-07.md#lb-28). Where the two differ, this record governs.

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
