# b86 cloud repair: a founder's own rows written before the tenant existed (BM-154)

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base: branch `fix/onboarding-state-tenant-20261223` at `30953181a0` (short form; if it moved, say so and use its head). DELIVER BY ADDING
> COMMITS TO THAT SAME BRANCH (fast-forward push only, never force); open no pull request; merge nothing into dev. Commit
> `docs/evidence/onboarding-state-tenant-r2-report.json` on it. Call no MCP tool.

## The hold (BM-154)

The earlier builder's own report says (`owner_questions[1]`) a user's own `onboarding_state` rows written BEFORE the tenant existed have a NULL
tenant, and (`not_done[2]`, read, not reproduced) a founder's NULL-tenant `school_admin` row is missed by the tenant-scoped `findFirst` in
`updateOnboardingState`, whose create would then hit unique `(user_id, persona)`. With the fix the READS also state the session tenant, so that
founder's row is no longer returned: a founder who began before the tenant existed would see fresh state and then fail to save.

## Do

1. REPRODUCE through the real routes, on dev `e686d7eb19` AND on `30953181a0`: a person creates onboarding state with no tenant (as a founder does
   before `POST /organization/initialize`), then gets a tenant, then reads and updates: what each returns. Say whether the tenant-scoped `findFirst`
   in `updateOnboardingState` is on dev today or was added by `b583571378`.
2. RULED, PROVISIONAL: NO migration and no bulk backfill. A user's OWN NULL-tenant row (same `user_id` and persona) is ADOPTED on the first read or
   write after the session has a tenant: the read returns it; the write sets its tenant to the session tenant IN THE SAME TRANSACTION as the update.
   Never a row of another user; never a row that already carries a different tenant (that one stays invisible and the write refuses with a clear
   conflict, nothing overwritten).
3. Spec row first; tests red first: the founder continues where they left off; another tenant's row is never adopted; an invited administrator
   (tenant exists before any row) is unchanged; an impersonated session adopts nothing.
4. Run sections `[36]` `[43]` `[44]` on the dev-merged head, the four onboarding spec files plus the new cases, tsc.
Your final message starts with `FOR VERDICT <head>` and gives the repro result in one sentence.
