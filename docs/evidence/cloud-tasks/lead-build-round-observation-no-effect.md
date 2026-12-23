# b86 cloud build: a refusal before any write must release the idempotency key (effect contract)

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `dev`, NOT the base the rules file names. `git rev-parse HEAD` must print `897a851405` (if dev has moved, run `git switch --detach 897a851405` first and cut there).
> Deliver ONE new branch `feature/cloud-round-observation-no-effect-20261222`; push only that branch; open no pull request; merge nothing.
> Commit `docs/evidence/cloud-round-observation-no-effect-report.json` on it. Nothing is admitted, enabled or activated. Call no MCP tool.

## The defect

In `backend/src/security-ops/security-round-observations.helper.ts` (lines 71-84) the two refusals that happen before any
write (round not assigned; captured time ahead) do not say they had no effect. `idempotency.interceptor.ts` therefore keeps
the key claimed, and a re-send with the same key answers 409 `IDEMPOTENCY_OUTCOME_INDETERMINATE` instead of reaching the
handler.

## Task (spec first)

1. SPEC: the clause in the owning feature file (the effect contract for these two refusals).
2. Failing tests first, through the real interceptor: each refusal, then a re-send with the SAME key reaches the handler; a
   refusal thrown after a write (or an unknown failure) still keeps the key claimed.
3. Both refusals carry `provenNoEffect` (see `common/errors/proven-no-effect-conflict.exception.ts`). Only where it is true
   that nothing was written on that path; check every caller of the two functions.
4. SWEEP: list, with file and line, every other refusal thrown before any write on an idempotent route that leaves a key
   claimed. LIST them; fix only the two above.

## Lane

- `backend/src/security-ops/**`
- the owning `features/` file

Plus your report. Sections [36], [43], [44] of `scripts/ci-local-gates.sh` and every section your files feed that needs no
Docker; no baseline or allow entry. Report `verdict`, `spec_map`, `sweep`, `lane`, `commits`, `not_done`.

## Done means registered (CTO 12-23, binding; supersedes any line leaving generated files to the joiner)

This piece is NOT done until `node scripts/generate-operation-catalogue.mjs --check` passes on it: every controller is
registered in a module, and where routes changed the operation catalogue is regenerated with that script (the OpenAPI file
with `pnpm --filter backend swagger:export`), in their own commit. Put the last line of the check in your report.

If you add a migration, name it after 20261223210000, one minute apart, and say the version in your report.
