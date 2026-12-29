# b1229 cloud repair: price list dev gates, round 2 (ledger BM-228)

> CLOUD FORM (CTO, 2026-12-29). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> CONTINUE the existing branch `fix/price-list-dev-gates-20261229` (head `e5ca6e26d0`): no new branch; push only that branch; no amend, rebase or force;
> open no pull request. Call no MCP tool. Merge current `origin/dev` as a plain merge first. Keep what the branch did except as ruled below.
> Specification first, then the failing test, then code. Read the earlier report `docs/evidence/cloud-reports/b1229-repair-price-list-dev-gates-report.json`.

## Rulings (CTO), do these first
1. The migration that moves stored price-list JSON into typed columns and drops the JSON: KEEP, on these conditions, EACH pinned by a PGlite test on
   seeded rows: typed columns are added and backfilled first; the drop happens only after every row's typed values equal its JSON (count and value
   check inside the migration); a row whose JSON has a key that maps to no typed column makes the migration FAIL, never lose it silently; money stays
   integer minor units with its currency column; readers and writers are switched in this same piece and no reader still expects the JSON. Its review
   declaration comes from the generator. Do not renumber it: its number is issued at the final join.
2. The edit of the MERGED migration `20261223231700_platform_pricing.sql` is NOT kept: a migration on dev is never edited. Undo it exactly
   (`git diff --quiet origin/dev -- supabase/migrations/20261223231700_platform_pricing.sql` must exit 0) and do whatever it needed FORWARD, in the
   new migration. If `check-migration-rls` then stays red only because it judges the old file by itself, do not edit the script or its list for
   that: say `QUESTION:` with the exact finding.
3. The six allowlist entries in `check-migration-rls` and the re-pinned size and SHA stay only under an independent review that comes AFTER this
   round. Each entry's comment carries its reason, "Ledger BM-228", the file name `merge-receipts/verifier-price-list-platform-tables.json` and the
   words "supervisor ruling 2026-12-23, owner confirms before main". The count and SHA pins move only by the checker's own writer.

## Then
First run each check and paste its last lines (red before), then repair, then run again:
f) the test FR-008 openapi-projected-response fails: `backend/openapi.json` lacks the price list's DTOs (`PriceList*`, `SchoolOfferViewDto`).
   Regenerate by the repository's export (`cd backend && npm run swagger:export`, with the placeholder values
   `scripts/check-openapi-freshness.mjs` uses), then the TS projection and both Dart clients by their generators, then the freshness check. Never
   edit a generated file by hand. The earlier report says the pricing module is not mounted: mounting a module ENABLES it; do not mount; if (e) or
   (f) cannot be closed without it, say `QUESTION:` with your default.
g) `check-migration-review` ([73]) fails on the pricing tables: write the review declarations for those migrations by their generator.
h) the backend role-grant-rebinding spec fails on dev since the price list: `DenyAllPriceListAuthority` is not on that spec's closed list. FIRST
   prove the class really denies everyone in every runtime (or say what it admits); only then add it to the list, with a test that a made-up
   authority missing from the list fails.
e) the wire-contract check: by the checker's own writers only (`--write`, then `--update`); no unmapped list grows.
Also run, and paste, the five checks of `lead-b1229-repair-price-list-dev-gates.md` on your final head.
Report: append to `docs/evidence/cloud-reports/b1229-repair-price-list-dev-gates-report.json`. Your final message is one line starting with DONE or
PARTIAL.
