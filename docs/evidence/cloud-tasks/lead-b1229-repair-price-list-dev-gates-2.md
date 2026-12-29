# b1229 cloud repair: the price list's OpenAPI projection and migration review (ledger BM-228, f and g)

> CLOUD FORM (CTO, 2026-12-29). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> CONTINUE the existing branch `fix/price-list-dev-gates-20261229`: no new branch; push only that branch; no amend, rebase or force; no pull
> request. Call no MCP tool. Merge current `origin/dev` as a plain merge first. Keep what the branch already did.

First run each check and paste its last lines (red before), then repair, then run again:
f) the test FR-008 openapi-projected-response fails: `backend/openapi.json` lacks the price list's DTOs (`PriceList*`, `SchoolOfferViewDto`).
   Regenerate by the repository's export (`cd backend && npm run swagger:export`; it needs placeholder configuration: use the placeholder values
   `scripts/check-openapi-freshness.mjs` uses), then the TS projection and both Dart clients by their generators, then the freshness check. If the
   export cannot run here, say so (`QUESTION:`); never edit a generated file by hand.
g) `check-migration-review` fails on the pricing tables: write the review declarations for those migrations by their generator.
h) the backend role-grant-rebinding spec fails on dev since the price list: `DenyAllPriceListAuthority` is not on that spec's closed list. FIRST prove the
   class really denies everyone in every runtime (or say what it admits); only then add it to the list, with a test that a made-up authority missing
   from the list fails.
Also run, and paste, the five commands of the BM-228 brief (`lead-b1229-repair-price-list-dev-gates.md`); finish any of them still red.
Report: append to `docs/evidence/cloud-reports/b1229-repair-price-list-dev-gates-report.json`. Your final message is one line starting with DONE or
PARTIAL.
