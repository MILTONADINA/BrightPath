# Owner decisions, 2026-11-07

### LB-28-A1

**LB-28 amendment: free hosting replaces the paid Vercel Pro and Supabase Pro plans.**

> **SUSPENDED 2026-11-07 by [OWNER-2026-11-07-C](#owner-2026-11-07-c):** the production hosting and deployment target is deferred. The record below is kept as analysis, not as a chosen target.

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

**Still owner-only** (Claude cannot create accounts or enter passwords): Oracle Cloud, Cloudflare and Resend sign-ups.

### OWNER-2026-11-07-B

**No school information before shipping; Android testing through the owner's phone.**

Status: **DECIDED** by the owner in chat on 2026-11-07, verbatim: "i have android that can be tested through closed beta , for school. i cant have any school infor before shipping."

**Decision.**

- **v1 ships school-agnostic.** No school identity, locale or currency is built in or configured before shipping. The first school's legal name, country, locale and currency are captured at tenant onboarding by the platform operator and school administrator. LB-04 moves from a pre-ship input to an onboarding input.
- **ADR-009 precondition 2** (in-country hosting counsel) is evaluated when the first school's country is known, and must clear **before that school's real data is entered**, not before shipping. Until then production holds synthetic data only.
- **Device measurement** (CLAUDE.md rule 7) for FIRST_SCHOOL_PORTAL_V1 uses the owner's Android phone running Chrome against staging, since v1 is portal-only. A Play Console closed beta applies to the native app in release 2.

### OWNER-2026-11-07-C

**Hosting and deployment deferred; all other work continues unchanged.**

Status: **DECIDED** by the owner in chat on 2026-11-07, verbatim: "how about we dont worry about shipping so we dont worry abou things like oracle etc,. we can fully do everything else, so where we ship remains the question. this means, nothingchanges except hosting and deployment."

**Decision.**

- **Where production runs is an open question.** No production host, provider account, DNS, tunnel or deployment is set up now. [LB-28-A1](#lb-28-a1) and item 1 of [OWNER-2026-11-07-A](#owner-2026-11-07-a) are suspended; ADR-009 stays as a candidate analysis, not an accepted target. No Oracle, Cloudflare, Vercel Pro or Supabase Pro account or purchase is needed.
- **Everything else is unchanged:** all product, security, test, review and release-evidence work for FIRST_SCHOOL_PORTAL_V1 continues, including K14 and the profile receipts.
- **Local staging stays.** The `deploy/selfhost` compose stack runs on this Mac with synthetic data as the integration and journey-proof environment. It is a test harness, not a hosting decision.
- **Release evidence that depends on the real host** (production provisioning, production restore drill, 72-hour production signals, in-country hosting counsel under ADR-009 precondition 2, sending-domain verification) waits until the owner picks a host.

**Cross-reference, 2026-11-29:** the destination was named on 2026-11-19 in [OWNER-2026-11-19-A](OWNER_DECISIONS_2026-11-19.md#owner-2026-11-19-a): managed services. Provisioning stays deferred under [OWNER-2026-11-27-A](OWNER_DECISIONS_2026-11-19.md#owner-2026-11-27-a). This record is not rewritten.
