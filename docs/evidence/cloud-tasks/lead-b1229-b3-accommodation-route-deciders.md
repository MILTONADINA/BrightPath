# b1229 cloud build: accommodation-route-deciders

> CLOUD FORM (CTO, 2026-12-29). Rules: `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`; THIS BRIEF WINS.
> Base `origin/dev`; merge the current `origin/dev`, then `git merge 3228a92707` (the accommodation reader, accepted on its own). Deliver ONE new
> branch `feature/cloud-b1229-b3-accommodation-route-deciders`; push only that branch; open no pull request; merge nothing into dev; no rebase, no force. Call no MCP tool.

PERMISSION WORK. Lane 8l left the accommodation reader out: its 13 catalogued tenant routes have no authority decider in the G3.3 census
(`backend/src/common/tenancy/G3.3.catalogue-scope-census.spec-helper.ts`), and `census-pins.mjs` refuses `deciderCounts.NONE (13)`.
DO: give each of the 13 routes a real authority decider in the pattern dev uses for its routes (read how the census names the deciders and what a
decider must do in code: a stored grant at the acting school, tenant and school predicates; a role name admits nothing; an unbound source refuses;
an impersonated session refused before any grant read). The census entry must describe what the guard actually does: if a route has no such check,
add the guard; never label a route with a decider it does not run, never raise the NONE count, never add an exception or allowlist entry.
Do NOT change what `TertiaryAccommodationGrants` admits (another build owns that binding, J088 J104): a deny-all binding stays deny-all.
List each route with its decider and the guard file:line in the report. Run the census pins writer, the generators, the type check and the G3.3
census spec only. NEVER regenerate the Dart client. LAST STEP: merge the then-current `origin/dev` and list conflicts left.

The repository is public: no secret or personal data; never read .env or settings files. No requirement register, release profile, enabled-screens,
receipt, gate, baseline, workflow or protected file edit; no `as any`. Services 200 lines or fewer, controllers 150, portal files 300.
Report `docs/evidence/cloud-reports/b1229-accommodation-route-deciders-report.json`: `verdict` (DONE or PARTIAL), `head`, `routes`, `missing`, `questions`.
Your final message is one line starting DONE or PARTIAL.
