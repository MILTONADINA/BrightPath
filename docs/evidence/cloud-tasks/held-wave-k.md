HELD until finance round 4 has returned and the money verifier of round 3 has a result. Do not work on this brief while this line is here.

> CLOUD FORM (CTO batch planner, 2026-12-22). (1) Your rules are `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief's Lane and acceptance criteria are binding.
> (2) Base branch: `feature/module-build-finance-20261222`, NOT the base the rules file names. Check: the head finance round 4 reports (it must contain 5bf16bb496). If the branch is missing or the check fails, stop and report.
> (3) Deliver ONE new branch `feature/cloud-wave-k-20261222`, cut from that base; push only that branch; open no pull request; merge nothing into any other branch.
> (4) Commit the report file named at the end. In-process PostgreSQL tests run without Docker; anything needing Docker, staging or a device is listed as not done. (5) Nothing is admitted, enabled or activated.

# Task: Wiring wave k: finance procurement and governance records: connect J106, J109, J110, J175, J196, J100 to the application

Class: build.
Earlier work: builder rounds 1 to 4 on your base (round 3 report `docs/evidence/module-build-finance-r3-report.json`).
PREDECESSOR-ANSWERED: J100 is NO-WORK by the round 3 report (the price list is the plan store); round 4 handles its legacy readers. Join the head round 4 names, after the verifier result.
LIST-C-AUTHORIZED: none. Nothing here enables, admits or activates a disabled row; every route stays refused in a release runtime.
MERGE-AUTHORIZED: your first commits are merge commits (`--no-ff`) into YOUR branch of `origin/chore/b85-cloud-base-20261222` (so you build on the current code) then `origin/feature/approver-grants-20261222` (the approver grants adapter; it must contain 97bfc55314; do not change its files except where your lane lists them). Keep both sides' behaviour in a conflict and list every conflicted file. `backend/openapi.json` and `packages/**` take the base's content and are listed as stale.

## The items this job closes

- J106: Supply the governed invoice_items lifecycle
- J109: Supply the governed purchase_orders lifecycle
- J110: Supply the governed suppliers lifecycle
- J175: Supply the governed restricted_funds lifecycle
- J196: Supply the governed provider_operation_decisions lifecycle
- J100: Supply the governed subscription_plans lifecycle

An item is connected when its code is on your branch, registered, its approver or consumer is bound, its operations have their disposition and the criteria map names its tests. Anything left is named per item; nothing is rounded up.

## Work, in this order

1. Run the tests your base branch brings for these items before any change of yours; keep the last line.
2. Aggregate module `backend/src/wiring/wave-k.wiring.module.ts`: it imports the modules of this wave (and `ApproverGrantsModule` where a port needs it). It compiles with its real providers (a spec beside it).
3. Approver bindings and consumers, inside this wave's own modules. Register `FinanceGovernanceController` and `ProcurementGovernanceController` in the wave; bind `PROCUREMENT_APPROVER_PORT` to `NamedApproverService` with a family on the closed list (add one additively if none fits, and report it). Screens are not part of this round; say so. RULE (CTO standing answer): a person the school or institution has named as an approver for that family publishes, approves, appoints or verifies, through the existing school-named approver grant; administrators and platform operators get nothing automatically; nobody acts on themselves, and the server refuses it. Where no approver is named, refuse that step only, with a stable code. WARNING about `NamedApproverService` (checked at 97bfc55314, `backend/src/approver-grants/named-approver.service.ts:50` and `:67`): it is request-scoped, so its consumer becomes request-scoped, and it answers "not named" without a tenant on the request and under impersonation. A test through the DI container resolves it with a request context carrying the user and tenant. Where this wave has no HTTP route, say in the report that no production caller can reach the publication yet; do not work around the request.
4. Release catalogue, everything unadmitted: put literal typed entries (a type-only import, no `boot_rule`) in `backend/src/release-catalogue/fragments/wave-k.entries.ts`, one for each operation of the wave that a requirement register row (`docs/product/PRODUCT_REQUIREMENT_REGISTER.csv`) describes; cite the row. A route no row describes gets no entry and is listed as "no row". This is listing, not enabling, and this brief authorises that one file although the rules file forbids catalogue changes.  `scripts/check-release-catalogue.mjs` refuses any runtime import in `release-catalogue.entries.ts`: do not add one and do not touch the checker; report the loader change needed and the routes the check will call unmapped.
5. Criteria-to-test map `docs/evidence/b86-wave-k-criteria-map.json`: one entry per item above with `item`, `clause`, `criterion`, `test` (file and name), `code`, and `missing` where something has no test or is not built.
6. Last, ONE commit of its own that only adds the aggregate module to `backend/src/app.module.ts`. No other shared file is touched.

Move no pin, baseline, floor or count and regenerate no OpenAPI, operation catalogue or generated client. This wave becomes its own pull request: its freshness and unmapped-route checks stay red until somebody regenerates on the merge path, which is not your job. List every such check under `owner_must_add`, with its command and last line.

## Evidence (read by the batch planner on 2026-12-22; check each line again before you rely on it)

- CTO checked: `backend/src/finance/procurement-governance.service.ts:54` (branch head 5bf16bb496): with no binding the approver port is `REFUSING_PROCUREMENT_APPROVERS`.
- CTO checked: `backend/src/finance/finance-governance.controller.ts:64` and `procurement-governance.controller.ts:57`: the two controllers no module mounts.
- CTO checked: `scripts/check-release-catalogue.mjs:107-108` throws on any runtime import in the entries file.

## Spec and acceptance criteria for this round

Spec first: spec, then acceptance criteria and tests, then code, then test. For behaviour already in the tree the failing line comes from a mutation.

SPEC: features/feature-19-finance-collection.md | existing: FR-031, FR-032, FR-033, FR-034, FR-035

AC1. The module code of these items is on your branch and every test file it brings passes (command and last line); a test that no longer passes on the merged base is explained and repaired without loosening an expectation. The test fails before the code (or from a mutation) and passes after.
AC2. The aggregate module compiles with its real providers and `AppModule` imports it; the spec that asserts the import fails before the module exists. The test fails before the code (or from a mutation) and passes after.
AC3. Through HTTP on the built module: a named approver other than the author publishes a supplier and a purchase order; the author, an un-named person, a sibling school and another tenant are refused; money fields are exact decimals. The test fails before the code (or from a mutation) and passes after.
AC4. Every HTTP route of this wave is refused in a release-restricted runtime (one test per route through the release guard decision), before and after the fragment exists; a planted admitted entry makes the test fail. A wave with no route says so. The test fails before the code (or from a mutation) and passes after.
AC5. A spec loads the fragment and proves each entry names a route the built module serves and a register row, carries no `boot_rule`, and is absent from the admitted set; it fails before the fragment exists. The test fails before the code (or from a mutation) and passes after.
AC6. The criteria map names every item above; a test reads it and fails when an item is missing or names a test file that does not exist. The test fails before the code (or from a mutation) and passes after.

## Lane (the only files you may change)

- `backend/src/finance/finance-governance*`
- `backend/src/finance/procurement-governance*`
- `backend/src/finance/finance.module.ts`
- `backend/src/finance/dto/**`
- `backend/src/approver-grants/approver-families.ts`
- `features/feature-19-finance-collection.md`
- `supabase/migrations/20261223205000_finance_procurement_governance.sql`
- `backend/src/wiring/wave-k*`
- `backend/src/release-catalogue/fragments/wave-k*`
- `docs/evidence/b86-wave-k-*`
- `docs/evidence/cloud-wave-k-*`
- `backend/prisma/schema.prisma`
- `supabase/migrations/202612230604*`
- `backend/src/app.module.ts`

The files your two merge commits bring are in the lane for conflict resolution only. `app.module.ts` is for the one connecting commit only. A new migration, only if needed, takes a timestamp in the block starting `20261223060400` (ten seconds), additive, with row security and a forward-recovery note; if it must run after a migration with a later timestamp, correct this branch's own unmerged migration instead. Forbidden: `scripts/**`, `.github/**`, `.claude/**`, `backend/operation-catalogue.json`, `backend/openapi.json`, `packages/**`, `backend/src/release-catalogue/release-catalogue.entries.ts`, every pin and baseline. No cast, suppression or cast funnel in added lines.

## Report

Final message: one verdict line (DONE or PARTIAL), then JSON with `verdict`, `items` (each id above: CONNECTED, or what is still missing with file and line), `spec_map` (every entry has `criterion`, `clause`, `test`, `red`, `green`, `code`), `changed_assertions`, `commits`, `owner_must_add`, `picks_for_the_owner`, `not_done`. Commit the same JSON as `docs/evidence/cloud-wave-k-report.json`. This is money work: an independent read-only verifier follows before any merge. Run only the tests for what you changed, one file per command, `--maxWorkers=2`; the backend type check once at the end.

