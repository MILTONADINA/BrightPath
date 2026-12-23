# b86 cloud build: connect the price list (P8-61: the exact price is shown from the versioned price list)

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/cloud-price-list-r3-fix2-20261222`, NOT the base the rules file names. Use its current head and report it.
> Deliver ONE new branch `feature/cloud-bind-price-list-20261222`; push only that branch; open no pull request; merge nothing.
> Commit `docs/evidence/cloud-bind-price-list-report.json` on it. Nothing is admitted, enabled or activated. Call no MCP tool.

## The gap

`backend/src/platform-pricing/**` has a module and controllers, but `backend/src/app.module.ts` does not import it and the
operation catalogue has no entry for its routes.

## Task (spec first)

1. Failing tests first: the built application serves the price-list and school-offer routes through the real guard chain;
   while unadmitted each answers the registered release refusal; the school offer shows the exact price from the current
   approved version and nothing when none is approved; a caller cannot choose the school, the price or the version; another
   tenant or school is refused.
2. Register the module in `app.module.ts`; catalogue entries DISABLED (literal copy plus fragment-equality test); add any
   missing DTO or Swagger decorator. No constant price anywhere. Publishing still needs two distinct operators.
3. NOT yours: any sign-up file (another line holds them) and the reviewer or price-list PORT binding for entitlements
   (brief lead-build-bind-reviewers-and-prices). Name in the report what sign-up must call and what still blocks P8-61.

Money is exact. No existing migration is edited. Sections [36], [43], [44] and every section of `scripts/ci-local-gates.sh`
your files feed that needs no Docker; no baseline or allow entry. Report `verdict`, `spec_map`, `routes`, `lane`,
`commits`, `waits_on`, `not_done`.

## Done means registered (CTO 12-23, binding)

This piece is NOT done until `node scripts/generate-operation-catalogue.mjs --check` passes on it: every controller is
registered in a module, and where routes changed the operation catalogue is regenerated with that script (the OpenAPI file
with `pnpm --filter backend swagger:export`), in their own commit. Put the last line of the check in your report.

If you add a migration, name it after 20261223210000, one minute apart, and say the version in your report.

PROTECTED PATHS (CTO 08:2x): commit nothing under `docs/product/release-profiles/` or `docs/product/receipts/` and nothing in `docs/product/PRODUCT_REQUIREMENT_REGISTER.csv`. The one exception is the generated `docs/product/receipts/PROFILE-R2-PER-ID-TRACEABILITY.md`, written only by `scripts/profile-r2-per-id-traceability.mjs --write`.
