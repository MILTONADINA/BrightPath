# b1229 cloud build: mount the platform pricing module (ledger BM-244)

> CLOUD FORM (CTO, 2026-12-29). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: the current `origin/dev` (`git fetch origin dev` first). Deliver ONE new branch `feature/cloud-b1229-mount-pricing-bm244`; push only that branch; open no pull
> request; merge nothing into dev or main. Call no MCP tool. Give every long command a timeout.

SPEC FIRST, then failing tests, then code. The contract (CTO):
1. The platform pricing operator authority honours the capability it is given (today `OperatorGrantPriceListAuthority` ignores it). Tests first:
   an operator grant without the capability is refused on every one of the six pricing routes; with it, admitted in a non-release runtime.
2. `PlatformPricingModule` is imported by the app, and the six catalogue rows each cite their OWN new pending requirement id (BM-242 paragraph in
   the rules file), disabled, on no release list, so a release runtime answers the disabled refusal on each. Never cite a list-A requirement or
   `BP-SAAS-CATALOG-001`; no register edit.
3. Real-route tests for both, over the booted guard chain.
4. Every count moved only by its writer (`scripts/census-pins.mjs`, the G3.4 writer, the census and traceability generators); no allowlist or
   baseline growth.
5. Nothing else is in scope: sign-up stays as it is.

Before your line run the WHOLE backend jest of release-catalogue, release-authority, common, platform-pricing and auth/role-grants, all
repo-contract tests and the node tests under `scripts/` that read the catalogue; zero reds of your own, every other red listed with whose it is.
Report: `docs/evidence/cloud-reports/b1229-mount-pricing-bm244-report.json`. Your final message is one line starting with DONE or PARTIAL.
