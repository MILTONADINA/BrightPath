# Owner decisions, 2026-11-19 (provenance record)

DRAFT — NOT SIGNED

The file name carries the date of its first entry; later entries are dated
individually.

Provenance of every quotation below: the owner's chat message to the CTO
session on the date the entry gives; recorded by the CTO; the transcript is
retained locally outside the repository and is not copied in, so no quotation
here can be found by searching the repository. This document is the CTO's
record and becomes authoritative only by the owner's signature on this record.

This file records owner decisions that so far existed only in chat. The owner
gave them to the CTO session. The CTO session kept them in its notes.

This is provenance, not a signature. It does not sign anything. It changes no
signed receipt and no ADR. It does not mark any preflight row MET.
Each entry says who spoke, when, the verbatim words, what they decide and what
they do not decide.

### OWNER-2026-11-19-A

**Ship target: managed services.**

- Who: the owner, in chat to the CTO session.
- When: 2026-11-19. Reconfirmation: CTO's note, no repository source.
- Source: the owner's chat message to the CTO session on 2026-11-19; recorded by the CTO; the transcript is retained locally outside the repository; this entry is the CTO's record and becomes authoritative only by the owner's signature on this record.
- Verbatim core (the owner typed the percent sign):

> "i would just use managed services which was the original idea. i just deploy and anyone can use. the self hosting can stay as an option if a school wanted it but im sure more than 99% of institutions will just use the one i deployed to the managed services ... just make it ship ready, dont worry about first school cos thats just hard, all we need is to fully develop, ship&deploy to managed services then start advertising, as people use it we will keep monitoring and adjusting things. so its not like v1 just has a limitted number of features, we want all features done"

- Reconfirmation (CTO's note, no repository source; no repository file dated
  2026-11-24 says it): keep the current stack (Supabase Postgres and Auth,
  Vercel, NestJS).

**Decides.**

- The production destination is managed services:
  - hosted Supabase;
  - Vercel for the portal, marketing and the NestJS backend, per
    [ADR-002](../../architecture/ADR/ADR-002-BACKEND-HOSTING-VERCEL.md);
  - store listings for the native apps.
- Self-host stays the local proving ground and an optional offering.
- All features are in scope. v1 is not a reduced-feature release.

**Does NOT decide.**

- When anything is provisioned. See
  [OWNER-2026-11-27-A](#owner-2026-11-27-a).
- A plan, price or spend cap. [LB-28](LB-28-HOSTING.md) stays the place for
  those.

### OWNER-2026-11-27-A

**Timing: nothing hosted is paid for before the platform is ship-ready.**

- Who: the owner, in chat to the CTO session.
- When: 2026-11-27 21:57 CST.
- Source: the owner's chat message to the CTO session on 2026-11-27 21:57 CST; recorded by the CTO; the transcript is retained locally outside the repository; this entry is the CTO's record and becomes authoritative only by the owner's signature on this record.
- Verbatim:

> "i think we can simulate hosting with docker, i just dont have money to pay for supabase and vercel when development is not done"

**Decides.**

- No hosted Supabase, Vercel or provider production key is provisioned before
  the platform is ship-ready.
- Everything is proven on the local Docker stack.
- The hosted steps are launch-packet steps.

**Does NOT decide.**

- The date the platform is ship-ready.
- That the destination is anything other than the one in
  [OWNER-2026-11-19-A](#owner-2026-11-19-a).

### OWNER-2026-11-29-A

**Nothing is deferred.**

- Who: the owner, in chat to the CTO session.
- When: 2026-11-29 02:08 CST and 02:30 CST.
- Source: the owner's chat message to the CTO session on 2026-11-29 (02:08 CST and 02:30 CST); recorded by the CTO; the transcript is retained locally outside the repository; this entry is the CTO's record and becomes authoritative only by the owner's signature on this record.
- Verbatim (02:08 CST):

> "we are not deffering anything! ... i said its not easy to get the first school untill this platform fully works!!"

- Verbatim (02:30 CST):

> "any time i say ill go with your recommendation, i mean ill go with them in accordance with the masterpiece md."

**Decides.**

- School-policy and product-behaviour questions are decided as platform
  defaults by the CTO, under delegation, and recorded.
- A recommendation the owner accepts is accepted only as far as it accords
  with [MASTERPIECE_WORKFLOW.md](../../architecture/MASTERPIECE_WORKFLOW.md).

**Does NOT decide.**

- Anything that needs the owner's signature, legal approval or a secret.
  Those keep their owner boundaries in the workflow.
- That any recommendation outside the workflow is accepted.

## Earlier records this one touches

- [OWNER-2026-11-07-C](OWNER_DECISIONS_2026-11-07.md#owner-2026-11-07-c)
  deferred the choice of host. A dated line there now points here.
- [LB-28](LB-28-HOSTING.md) still says OPEN. A dated line there now points
  here.
