> CLOUD FORM (CTO, supervisor order 2026-12-23 01:50). (1) Your rules are `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief's Lane and acceptance criteria are binding.
> (2) Base branch: `dev`, NOT the base the rules file names. `git rev-parse HEAD` must print `78382c48b9` (if dev has moved,
> run `git switch --detach 78382c48b9` first and cut your branch there). Your piece stands alone against dev.
> (3) Deliver ONE new branch `feature/cloud-build-unbuilt-product-audit-20261222`; push only that branch; open no pull request; merge nothing.
> (4) Register your own module if you add one (entries DISABLED). Call no MCP tool. Nothing is admitted or enabled.
> (5) Whenever you add or change a file under `backend/src`, run sections [36], [43] and [44] of `scripts/ci-local-gates.sh`
> and put their last lines in your report. If an item needs a piece that is not on dev, do not build around it: name the
> prerequisite in your report.

# Task: unbuilt-product-audit: finish J007

Class: documents only.
LIST-C-AUTHORIZED: none. Every route stays refused in a release runtime.
MERGE-AUTHORIZED: your first commits are merge commits (`--no-ff`) into YOUR branch of `origin/chore/b85-cloud-base-20261222`. Keep both sides' behaviour in a conflict and list every conflicted file. `backend/openapi.json` and `packages/**` take the batch base's content and are listed as stale. Files a merge brings are in the lane for conflict resolution only.

## The items this job closes

- J007: Repair stale route/call census evidence before dispatching speculative builds. Missing: audit census repair, documents only (e8c9b45cf5); not joined by any pull request

Anything left is named per item with file and line; nothing is rounded up.

## Spec to read first

The census method file beside the evidence in your lane, then the files it cites.
Earlier work on your base: `docs/evidence/unbuilt-product-audit-20261221/calls.json`, `docs/evidence/unbuilt-product-audit-20261221/calls.md`, `docs/evidence/unbuilt-product-audit-20261221/grants.json`, `docs/evidence/unbuilt-product-audit-20261221/grants.md`. Check each of its claims against the code before you rely on it.

## Acceptance criteria

AC1. J007: every row of the census files in your lane that this item covers is checked again against your base; a stale row is corrected and cites file:line; the script that produced the census is run and its last line quoted; rows you could not check are listed.

Criteria-to-test map `docs/evidence/cloud-build-unbuilt-product-audit-criteria-map.json`: per item `item`, `clause`, `criterion`, `test` (file and name), `code`, and `missing`.

Move no pin, baseline, floor or count; regenerate no OpenAPI, operation catalogue or generated client. List every check that stays red for that reason under `owner_must_add`, with command and last line.

## Lane (the only files you may change)

- `docs/evidence/unbuilt-product-audit-20261221/**`
- `docs/evidence/cloud-build-unbuilt-product-audit-*`

## Report

Final message: one verdict line (DONE or PARTIAL), then JSON with `verdict`, `items` (each id: CONNECTED, or what is missing with file and line), `spec_map` (`criterion`, `clause`, `test`, `red`, `green`, `code`), `changed_assertions`, `commits`, `owner_must_add`, `picks_for_the_owner`, `not_done`. Commit the same JSON as `docs/evidence/cloud-build-unbuilt-product-audit-report.json`. Run only the tests for what you changed, one file per command, `--maxWorkers=2`; the backend type check once at the end.

## Done means registered (CTO 12-23, binding; supersedes any line leaving generated files to the joiner)

This piece is NOT done until `node scripts/generate-operation-catalogue.mjs --check` passes on it: every controller is
registered in a module, and where routes changed the operation catalogue is regenerated with that script (the OpenAPI file
with `pnpm --filter backend swagger:export`), in their own commit. Put the last line of the check in your report.

If you add a migration, name it after 20261223210000, one minute apart, and say the version in your report.
