# b86 cloud verdict: staging projection, the portal half for the same pull request (wanted now)

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `fix/portal-staging-census-20261223`, NOT the base the rules file names. `git rev-parse HEAD` must print `c3f477b682` (short form);
> otherwise stop and report. Deliver ONE new branch `feature/cloud-verify-staging-projection-portal-20261222` cut from that head, holding ONLY
> `docs/evidence/cloud-verify-staging-projection-portal-report.json`; push only that branch; open no pull request; merge nothing. Call no MCP tool.

You are an independent, READ-ONLY verifier. The head is the backend head `35c153d528` (judged separately) merged, plus the portal census and
stand-ins, plus a regenerated call inventory. Read ONLY `git diff 35c153d528..c3f477b682 -- apps/portal scripts/portal-capability-id-census.mjs`.

Each with its own line in `criteria`, with file and line:
a. The census asks, for each capability id a screen requests, whether a non-restricted stack publishes it to a role that uses the screen: is its
   exception table really empty, and is "hidden on staging" (one row: `BP-TENANT-RESTRICT-001` for the operator) a LISTED state and never a pass?
b. `capability-ids.generated.json` is generated from the backend publication helpers: prove a stand-in cannot emit an id the staging projection
   withholds (the builder's mutation: with the old publication, the routed invitation journey and the census both fail); repeat it, restore.
c. The one product line: the lifecycle page offers "Restrict or lift restriction" only when its binding admits it.
d. Nothing under `apps/portal/src/release/enabled-screens.ts` changed.
Run the census, the portal tests the range touches and the portal type check.

Report `verdict` (ACCEPT or FIX), `head`, `criteria`, `findings` (only HIGH or CRITICAL, a tenant or school boundary, a sign-in or permission
bypass, or a check that passes while it should fail), `follow_ups`, `not_done`. Your final message is one line starting with the verdict.
