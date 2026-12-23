# b86 cloud verification: enrolment prerequisite reads wiring, fresh verdict

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/cloud-enrolment-prerequisite-reads-wiring-fix1-20261222`, NOT the base the rules file names. Use its current head and report it.
> Deliver ONE new branch `feature/cloud-verify-enrolment-prerequisite-reads-wiring-fix1-recheck-20261222` cut from that head, holding ONLY
> `docs/evidence/cloud-verify-enrolment-prerequisite-reads-wiring-fix1-recheck-report.json`; push only that branch; open no pull request; merge
> nothing. Call no MCP tool.

You are an independent, READ-ONLY verifier of tenant and school scope. Judge everything that changed since the last judged
head `56ef4fc599`, each with its own line in `criteria`:

1. `dto-authority-fields-baseline.json` has no new line, and the authority-field check passes for the reason the builder
   gives (no rule of the check was changed).
2. A caller cannot choose or widen the school of either read; another school's and another tenant's records are not returned.
3. Both routes stay DISABLED in the catalogue and refuse before any read when no signed authority names them.
4. Say plainly, in your own words and measured on the built code, what "the two reads join the hosted first-school build
   allowlist" changes (`backend/scripts/hosted-release-root.cjs`): what gets mounted, what a request gets, and the risk.
5. Own tests, the type check, [36], [43], [44]; each last line.

A finding blocks if money is wrong, a tenant or school boundary is crossed, or sign-in or permissions are bypassed; the rest
go under `follow_ups`. Report `verdict` (ACCEPT or FIX), `head`, `gates_on_head`, `criteria`, `hosted_allowlist_effect`,
`findings`, `follow_ups`, `not_done`. Your final message starts with the verdict line.

PROTECTED PATHS (CTO 08:2x): commit nothing under `docs/product/release-profiles/` or `docs/product/receipts/` and nothing in `docs/product/PRODUCT_REQUIREMENT_REGISTER.csv`. The one exception is the generated `docs/product/receipts/PROFILE-R2-PER-ID-TRACEABILITY.md`, written only by `scripts/profile-r2-per-id-traceability.mjs --write`.
