# b86 cloud build: the record sync 409 must name a server conflict and version (added clause)

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/cloud-sync-base-version-20261222`, NOT the base the rules file names. Use its current head and report it.
> Deliver ONE new branch `feature/cloud-sync-conflict-id-20261222`; push only that branch; open no pull request; merge nothing.
> Commit `docs/evidence/cloud-sync-conflict-id-report.json` on it. Nothing is admitted, enabled or activated. Call no MCP tool.

## Task (spec first)

The base branch refuses a sync write without a base version. `/sync/record/:table` already returns the record's current
server version (`server_updated_at`, `backend/src/sync/sync-upsert.helpers.ts:68-81`). The ONE thing missing in its 409 is
the server's CONFLICT ID, which `POST /sync/intents` already returns; the phone records it and offers "keep mine" only
against a named server conflict.

1. SPEC: add that sentence to the clause the base branch added in `features/feature-57-api-sync.md`. Do not touch the places
   near lines 112, 552 and 1272 (another line is editing them).
2. Failing test FIRST: for each record kind the sync endpoint accepts, the 409 (missing-base and stale-base) carries the
   conflict id in the same shape as the intents path and still the current version; the conflict is stored once, under the
   caller's tenant and school, and another tenant or school cannot read or resolve it. If the base already does this, say so
   with the test output and add only the missing tests.
3. Code. Say in the report the exact response shape the phone receives.

## Lane

- `backend/src/sync/**`
- `features/feature-57-api-sync.md`

Plus your report. Sections [36], [43], [44] of `scripts/ci-local-gates.sh` and every section your files feed that needs no
Docker; no baseline or allow entry. Report `verdict`, `spec_map`, `response_shape`, `lane`, `commits`, `not_done`.

## Done means registered (CTO 12-23, binding; supersedes any line leaving generated files to the joiner)

This piece is NOT done until `node scripts/generate-operation-catalogue.mjs --check` passes on it: every controller is
registered in a module, and where routes changed the operation catalogue is regenerated with that script (the OpenAPI file
with `pnpm --filter backend swagger:export`), in their own commit. Put the last line of the check in your report.

## Added by the CTO (work a session left open)

Also (same piece, default in force): a DELETE without a base version is refused like an update without one; failing test first; say what a client that sends none would see.
