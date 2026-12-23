# b86 cloud repair: the scoped cursor must never cut a list short (ledger BM-062)

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `fix/keyset-cursor-scope-20261223`, NOT the base the rules file names. `git rev-parse HEAD` must print `1f956f0bbb` (short form);
> otherwise stop and report. Deliver ONE new branch `fix/keyset-cursor-scope-r2-20261223`; push only that branch; open no pull request; merge
> nothing. Commit `docs/evidence/keyset-cursor-scope-r2-report.json` on it. Call no MCP tool.

RECHECK-ONLY: the scoped cursor lookup never turns an existing page sequence into a short list presented as complete, and a foreign cursor still behaves like an unknown one.

## Repair this one finding

`git show origin/feature/cloud-verify-keyset-cursor-scope-20261222:docs/evidence/cloud-verify-keyset-cursor-scope-report.json`, F1 (HIGH, a
REGRESSION of this piece): `common/keyset-cursor-scope.helper.ts` (`scopeOnly`, about lines 14, 28-37, 52, 75) strips three field names at the
top level and under `AND` only; `is_archived`, `NOT { status }` and a `deleted_at` inside a relation filter stay in the lookup, so the cursor row
is not found and the helper returns an empty page with `hasMore: false`: a cut list reads as complete (reproduced on the messages list).

The rule: the lookup keeps ONLY what decides whose row it is (tenant, school, the caller's own scope) and drops every state or view filter, in
any position of the `where`; or, if that cannot be decided safely from the shape, the page is an ERROR the caller sees, never an empty complete
page. REQUIRED BY THE CTO: a failing test with each of the three exclusions (`is_archived`, `NOT { status }`, a `deleted_at` inside a relation filter) on a REAL
list (the messages list), and a test for each of the seven reachable routes BY NAME: `GET /assessments`, `GET /enrollments/batches/options`, `GET /finance/students/list-for-statements`, `GET /messages/conversations`, `GET /notifications`, `GET /onboarding/state`, `GET /onboarding/status`
(the three on the second branch are still open there: say so in the test name or the report, do not patch them here unless the helper covers them).
Failing tests first for each of the three shapes and for a cursor row that changes state between two pages; a foreign or sibling-school
cursor still answers like an unknown id. Run your tests, the specs of callers you touch, the type check, the paging census and the two check
scripts. Also say, in one line, whether `GET /invitations` (`onboarding/onboarding-list-page.helper.ts` about line 19) still gives an unchecked
cursor to Prisma. Your final message starts with `FOR VERDICT <head>`.

## What to run (owner order 05:45, 12-23)

Only the tests the spec names, one file each; the surface must compile; before a push the unbounded-queries and god-files
checks exit 0. No gate sections, sweeps, mutants or probes.

## Done means registered (CTO 12-23, binding; supersedes any line leaving generated files to the joiner)

Every controller is registered in a module, and where routes changed the operation catalogue is regenerated with
`node scripts/generate-operation-catalogue.mjs` (the OpenAPI file with `pnpm --filter backend swagger:export`), in their
own commit. That is building, not testing.
If you add a migration, name it after 20261223210000, one minute apart, and say the version in your report.
PROTECTED PATHS: commit nothing under docs/product/release-profiles/ or docs/product/receipts/ (except the generated PROFILE-R2 traceability file by its script) and nothing in the requirement register.
