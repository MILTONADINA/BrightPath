# b86 cloud repair: register the finance governance controllers (J100 J106 J109 J110 J175 J196)

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/q-finance-governance-20261223`, NOT the base the rules file names. `git rev-parse HEAD` must print a sha that starts with `9ff5f9b5f2`; otherwise stop and report.
> Deliver ONE new branch `feature/cloud-finance-governance-wiring-20261222` cut from that head; push only that branch; open no pull request; merge
> nothing. Commit `docs/evidence/cloud-finance-governance-wiring-report.json` on it. Nothing is admitted, enabled or activated. Call no MCP tool.

RECHECK-ONLY: `FinanceGovernanceController` and `ProcurementGovernanceController` are registered in the piece's own module, their catalogue entries are DISABLED (literal copy plus fragment-equality test), `node scripts/generate-operation-catalogue.mjs --check` passes, sections [6], [36], [43] and [44] pass, the piece's own tests pass, and finding F5 (restore notes for the two governance tables) is closed.

## The finding

The piece is stopped at the join: `controller FinanceGovernanceController is not registered in any @Module controllers array`
(`node scripts/generate-operation-catalogue.mjs`; section [6] red), and `ProcurementGovernanceController` likewise.

## What to do

1. Run the generator and keep the failing lines.
2. Register both controllers and their providers in the piece's own module. A module spec fails before and passes after.
3. Add their catalogue entries DISABLED: a fragment plus a literal copy in `release-catalogue.entries.ts`, held equal by a
   fragment-equality test (no runtime import there).
4. Put the connecting lines in ONE final commit. Then regenerate `backend/operation-catalogue.json`
   (`node scripts/generate-operation-catalogue.mjs`) and `backend/openapi.json` (`pnpm --filter backend swagger:export`) in
   their own commit: this brief authorises these two generated files.
5. Run sections [6], [36], [43], [44] of `scripts/ci-local-gates.sh` and the piece's own tests; keep each last line.

## Lane

- `backend/src/finance/**`
- `backend/src/release-catalogue/**`
- `backend/src/app.module.ts`
- `backend/operation-catalogue.json`
- `backend/openapi.json`

Plus your report file. Pins and censuses are the joiner's: list them under `owner_must_add`.

## Report

Commit the report: verdict DONE or PARTIAL, the failing and passing generator lines, each section's last line, `commits`,
`owner_must_add`, `not_done`.

## Gate sections (CTO 12-23, binding; supersedes any list of single sections above)

Run EVERY section of `scripts/ci-local-gates.sh` that the piece's changed files feed and that needs no Docker. Whenever the
piece adds or changes a file under `backend/src`, that is at least the three ratchets [36] (every backend suite reaches
product), [43] (every table is defined in a migration) and [44] (no source-only proof). List each section's last line in
your report. A red the piece causes is a failure; add no baseline, allow or exception entry.
