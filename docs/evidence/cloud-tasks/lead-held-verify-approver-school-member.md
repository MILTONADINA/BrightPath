# b86 cloud verdict: school membership for nomination by staff grant

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `fix/approver-school-member-by-grant-20261223`, NOT the base the rules file names. Use its current head and report it.
> Deliver ONE new branch `feature/cloud-verify-approver-school-member-20261222` cut from that head, holding ONLY
> `docs/evidence/cloud-verify-approver-school-member-report.json`; push only that branch; open no pull request; merge nothing. Call no MCP tool.

You are an independent, READ-ONLY verifier of permission code. Each with its own line in `criteria`, with file and line:
1. A grant-only staff member is admitted; refused: sibling school, other tenant, ended grant, revoked grant, a learner or guardian grant, self.
2. A nomination stops counting when the person's staff grant ends: every nomination READER refuses, not only the naming route.
3. It calls `isStaffMemberOfSchool`; it does not copy the query. Nobody who is a member today loses it.
4. The sweep: find a place in the approver modules that still decides membership or staffness from `user_roles` and is not listed.
5. Every query has its tenant and school predicate; no shrink-only list grew.
Run the piece's tests only. Report `verdict` (ACCEPT or FIX), `head`, `criteria`, `findings` (only HIGH or CRITICAL, a tenant or school
boundary, or a sign-in or permission bypass), `follow_ups`, `not_done`. Your final message starts with the verdict line.
