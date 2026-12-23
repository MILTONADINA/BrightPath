# b86 cloud verdict: self sign-up, part A, release control and public surface (wanted now)

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/signup-integration-20261222`, NOT the base the rules file names. `git rev-parse HEAD` must print `2a33f40930` (short form); otherwise stop and report.
> Deliver ONE new branch `feature/cloud-verify-signup-a-20261222` cut from that head; push only that branch; open no pull request; merge nothing. Commit
> `docs/evidence/cloud-verify-signup-a-report.json` on it. Call no MCP tool.

You are an independent, READ-ONLY verifier of sign-in and permission code. Each with its own line in `criteria`, with file and line:

1. SAFE or NOT SAFE, in writing, for EXACTLY five designed refusals: `signup.intent.bootstrap`, `signup.intent.resume`,
   `signup.person.register`, `signup.person.confirm`, `signup.school.open`. Each must be refused in EVERY release-restricted runtime, with no
   path that admits it there. Put the five words in `refusal_review`.
2. The new refusal-only branch in `common/guards/release-admission.guard.ts` (`ReleasePendingRegistration`): the builder says a not-enabled
   operation normally answers 503 and these five answer 404 through that branch. Can the branch ever ADMIT anything; can any other operation
   reach it; does it change the answer of any operation other than the five? Mutate it once in the working tree (one command), watch, restore.
3. `signup.school.open` in `SINGLE_ACTOR_ENTRIES`: is one actor right for opening a school by the spec (cite the line)?
4. Five public-surface entries marked NOT YET REVIEWED: review them: rate limiting on every public route; no enumeration of emails or
   tenants; idempotency on the intent; the pre-principal ceremony: what binds the person who registered to the person who confirms.
5. The tenant-owner insert, `domain-persistence/tenant-provisioning-self-store.helper.ts` (`bindFounder`, about line 179): can a caller become
   owner of a tenant they did not create? Tenant predicates on every query.

KNOWN open reds, report but do not hold on them: four commercial-policy routes with no release catalogue row (being ruled); gate `[28]` and `[60]` lines; the wire contract. Run the piece's spec tests only.

Report `verdict` (ACCEPT or FIX), `head`, `criteria`, `refusal_review`, `public_surface_review`, `findings` (only HIGH or CRITICAL, money being wrong, a tenant or school
boundary, or a sign-in or permission bypass), `follow_ups`, `not_done`. A HIGH finding: commit the report with it and PUSH at once, then go on.
Your final message starts with the verdict line and the five SAFE or NOT SAFE words.
