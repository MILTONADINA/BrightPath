# b1229 cloud repair: billing, the calendar table back to a platform table (ledger BM-189)

> CLOUD FORM (CTO, 2026-12-29). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> CONTINUE the existing branch `feature/cloud-b1229-billing` (head `39e4bcda3f`): no new branch; push only that branch; no amend, rebase or force;
> open no pull request. Merge current `origin/dev` as a plain merge first. Call no MCP tool.

The earlier ruling that gave `billing_term_calendars` a `tenant_id` is WITHDRAWN: a calendar belongs to a country, not a tenant.
1. Remove migration `20261223225900_platform_billing_calendar_tenant.sql` (it is on this branch only, never on dev) with a new commit, and undo the
   code, tests, runner changes and spec row (PBR-6) that depended on it.
2. A verifier judged the control-plane entry SAFE: add the `replacement_entry` from
   `origin/feature/cloud-verify-b1229-calendar-table:docs/evidence/cloud-verify-b1229-calendar-table-report.json` to
   `scripts/migration-rls-control-plane-allowlist.json` under its rule 1 and move that file's pin to the measured value. The entry carries its
   reason, "Ledger BM-189", the review file `merge-receipts/verifier-billing-term-calendars.json` and the words
   "supervisor ruling 2026-12-23, owner confirms before main". This one entry and pin are allowed despite the rules file.
3. Migration numbers (the CTO's, use exactly these): the four migrations you renumbered collide with another branch. Rename, in order:
   `..._platform_billing_period_snapshots` to `20261223231300`, `..._period_repairs` to `20261223231400`, `..._provisional_rules` to
   `20261223231500`, `..._school_chains` to `20261223231600`; update every reference to the old numbers.
Run the billing spec tests, the type check, `[62]` (both commands in `scripts/ci-local-gates.sh`), `[36]` `[43]` `[44]` and both required checks.
Report: `docs/evidence/cloud-reports/b1229-repair-billing-calendar-report.json`. Your final message is one line starting with DONE or PARTIAL.
