# b86 cloud re-check: reads 2b after the test FIX and three release rows

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/q-reads-2b-20261223`, NOT the base the rules file names. Judge the branch HEAD as it is when you start (it must contain `d23f2fb197`; say which head; one more small commit may follow: a fourth
> catalogue row for `GET /academic/calendars/:id/validation`).
> Deliver ONE new branch `feature/cloud-verify-reads-2b-r2-20261222` cut from that head, holding ONLY `docs/evidence/cloud-verify-reads-2b-r2-report.json`; push only that branch; open no pull request and
> comment on none; merge nothing. Call no MCP tool.

You are an independent, READ-ONLY verifier.

The earlier verdict is
`origin/feature/cloud-verify-reads-2b-20261222:docs/evidence/cloud-verify-reads-2b-report.json` (FIX: the admitting case seeded a `user_roles` row).
Two commits sit over `d74b0538dc`. Each with its own line in `criteria`:
1. `c801a2ecfa` adds three release catalogue rows for existing reads (`academic.calendar.list`, `cohort.list`, `assignment.list`, each under its
   own POST's requirement); the unmapped baseline went 3066 to 3063 by the tool; the five set-up lists answer a new field
   `pagination: LIVE_KEYSET`: the baseline moved by EXACTLY those three; each read is grant-guarded with tenant and school predicates.
2. `d23f2fb197` removes the seeded `user_roles` row from the test helper: the admitting cases now hold `access_grants` rows only (35 of 35).
   Under the rules file a session stub on `SupabaseGuard` is allowed. Is the FIX closed?
3. A fourth catalogue row, if on the head.
Known red until the integration regenerates: the paging census and the catalogue checks that read `openapi.json` and `operation-catalogue.json`.

Report `verdict` (ACCEPT or FIX), `head`, `criteria`, `findings` (only HIGH or CRITICAL, money being wrong, a tenant or school
boundary, or a sign-in or permission bypass), `follow_ups`, `not_done`. A HIGH finding: commit and push the report at once, then go on.
Your final message starts with the verdict line.
