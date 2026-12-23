# b86 cloud verdict: guardian admission, auth code (BM-165, PROVISIONAL)

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/q-guardian-admission-20261223`, NOT the base the rules file names. `git rev-parse HEAD` must print `362be6e7cf` (short form);
> otherwise stop and report. STACKED on `feature/staff-admission-20261223` (not in dev; judged by others) and carrying cherry-picked copies of the
> three zero-role commits under other hashes: judge ONLY the guardian part. Deliver ONE new branch `feature/cloud-verify-guardian-admission-20261222`
> cut from that head, holding ONLY `docs/evidence/cloud-verify-guardian-admission-report.json`; push only that branch; open no pull request; merge
> nothing. Call no MCP tool.

You are an independent, READ-ONLY verifier of authorization code. WHAT: a live guardian relationship reads ONE named learner where the role gate
refuses, on `GET /timetables/student/:studentId` and `GET /attendance/student/:studentId/records`; behind the `admitOnRoleRefusal` hook; held to the
parent restriction for that request; no label or grant read or stored. Guards in order: `SupabaseGuard`, `RolesGuard` (on refusal the hook:
impersonation refused, recorded owner, staff grant, then guardian: `students` row, `guardians` record plus `learner_relationships`),
`ParentChildGuard`. The admitted holder has no `user_roles` row and no `access_grants` row. CLOSED TO: another learner or a second one named,
another school or tenant, an ended, revoked, disputed or payer-only relationship, impersonated and support sessions (zero learner-table reads
asserted), a release-restricted runtime, the relationship model off; only `current_status` `active` admits. Tests: 57 of 57; 8 conditions removed one
at a time each turn the spec red; 19 importer suites, 552 pass; tsc 0.

TRY, each with its own line in `criteria`: a guardian of learner A naming learner B in a query or body beside A in the path; a relationship that
ended one second ago (which clock?); two guardians of one learner (each sees only that learner; ending one leaves the other); a learner who moved
school (what does the guardian read, and is any old-school row shown). Then: every way the hook can return true for a guardian; no existence oracle
between an unknown learner and another school's; no other route changed.

Report `verdict` (ACCEPT or FIX), `head`, `criteria`, `findings` (only HIGH or CRITICAL, a tenant or school boundary, or a sign-in or permission
bypass), `follow_ups`, `not_done`. A HIGH finding: commit and push the report at once, then go on. Your final message is one line starting with the
verdict.
