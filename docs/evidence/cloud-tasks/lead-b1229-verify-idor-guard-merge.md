# b1229 short look: one auto-merged file, tenant and school scope

> CLOUD FORM (CTO, 2026-12-29). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base: `feature/q-learner-routes-school-scope-20261229`; `git rev-parse HEAD` must print `cd55551ecd` (if the branch moved, cut your branch at `cd55551ecd` on a clean tree). Deliver ONE new branch
> `feature/cloud-verify-idor-guard-merge-cd5555-20261222` holding ONLY `docs/evidence/cloud-verify-idor-guard-merge-report.json`; push only that branch; open no pull request; merge nothing. Call no MCP tool.

You are an independent, READ-ONLY verifier. A SHORT look: only the question below.

Git auto-merged `backend/src/institution/services/secondary-university-idor-guard.ts`: the learner-routes delta accepted at `a5358cfff1` and the
zero-role change (pull request 1035) both touch it. Its spec passes 19 of 19 on the merged head. JUDGE only that file and its spec on `cd55551ecd`:
do both changes hold together (zero-role stays fail-closed; the school scope of the delta is intact; no path where one change bypasses the other)?
If FIX, say the smallest follow-up (it will be opened against dev). Run that spec and the backend type check.

Report `verdict` (ACCEPT or FIX), `head`, `criteria` with file and line, `findings`, `follow_ups`, `not_done`. Your final message is one line
starting with the verdict.
