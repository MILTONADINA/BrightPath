# b86 cloud verdict: every grade is stored with a school (wanted now)

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `fix/grades-school-on-write-20261223`, NOT the base the rules file names. `git rev-parse HEAD` must print `10f4fbb483` or `64389f970b` (short form; `10f4fbb483` adds two comment lines to one spec);
> otherwise stop and report. Deliver ONE new branch `feature/cloud-verify-grades-school-on-write-20261222` cut from that head, holding ONLY
> `docs/evidence/cloud-verify-grades-school-on-write-report.json`; push only that branch; open no pull request and comment on none; merge nothing.
> Call no MCP tool.

You are an independent, READ-ONLY verifier.

Fix commit `8fe73e8ecc`; `64389f970b` adds only a written backfill proposal, which nobody runs (a question for the supervisor). Teacher save and
sync create take the school from the class section or refuse; before, both stored `organization_id` NULL. 6 new tests; 43 spec files that use the
writers green (two mocks given a school, no assertion changed). RULED BY THE CTO, judge against it: this piece opens no route and binds nothing;
every grades route is label-gated, so its test world seeds `user_roles` rows for the teacher and the principal to reach the writers, and asserts
that a grant-only person gets 403: allowed for THIS piece only (it counts for no item): not a finding.

Each with its own line in `criteria`, with file and line:
1. EVERY writer of a `grades` row (find them all: save, sync create, imports, any bulk path) stores a school or refuses.
2. The school comes from the server's own rows, never from the request.
3. A sibling SCHOOL's assessment is refused.
4. A sibling SECTION in a sync push is replaced by the learner's enrolled section and not refused: is that safe, and is the stored section proven?
5. The sync test replaces `OfflineRecoveryAdmissionGuard` and `assertSyncReplayAdmitted`: say what stays unproven because of that.
6. Mutants, one command each, restore: the school derivation in each writer, the sibling-school refusal.

Report `verdict` (ACCEPT or FIX), `head`, `criteria`, `findings` (only HIGH or CRITICAL, money being wrong, a tenant or school boundary,
or a sign-in or permission bypass), `follow_ups`, `not_done`. A HIGH finding: commit and push the report at once, then go on. Your final
message is one line starting with the verdict.
