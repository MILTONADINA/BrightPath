# b86 cloud verdict: J101 follow-up, ledger BM-050, school scope (wanted now)

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `fix/j101-bm050-20261223`, NOT the base the rules file names. `git rev-parse HEAD` must print `d787a6c71f` (short form); otherwise
> stop and report. It is stacked on the accepted repair `353eaf5c96`. Deliver ONE new branch `feature/cloud-verify-j101-bm050-20261222` cut from
> that head, holding ONLY `docs/evidence/cloud-verify-j101-bm050-report.json`; push only that branch; open no pull request; merge nothing.
> Call no MCP tool.

You are an independent, READ-ONLY verifier of tenant and school scope. Judge `git diff 353eaf5c96..d787a6c71f`. Each with its own line in
`criteria`, with file and line:

1. Time zone: a thesis version is now dated by the policy of the school it was FILED in (FR-025 says so). Is that what FR-025 says, and is
   it applied that way?
2. `GET /university/research`, the pending research queue and the two research counts are now bounded by the project's CURRENT PROGRAMME's
   school instead of the learner's school (FR-022 scopes research to a school): after a programme move the old school loses these reads
   and the new school gains them.
3. The SEC-F8-SIB-6 expectation in the pending queue spec was changed from the learner's school to the programme's school: is the changed
   expectation the spec's meaning, or a weakened test?
4. Can any staff member of a school still read a project that belongs neither to their school's programme nor to their tenant-wide duty?
5. Are the counts bounded the same way as the lists?

Run the piece's spec tests only. Report `verdict` (ACCEPT or FIX), `head`, `criteria`, `findings` (only HIGH or CRITICAL, a tenant or school
boundary, or a sign-in or permission bypass), `follow_ups`, `not_done`. Your final message starts with the verdict line.
