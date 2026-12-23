# b86 cloud build: nobody appoints themselves as a research project supervisor (sign-in and permission class)

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `dev`, NOT the base the rules file names. `git rev-parse HEAD` must print `897a851405` (if dev has moved, run `git switch --detach 897a851405` first and cut there).
> Deliver ONE new branch `feature/cloud-research-project-self-appoint-20261222`; push only that branch; open no pull request; merge nothing.
> Commit `docs/evidence/cloud-research-project-self-appoint-report.json` on it. Nothing is admitted, enabled or activated. Call no MCP tool.

## The defect (found by the re-check of the permission sources piece)

`backend/src/academic/research-projects.service.ts` (create and update, on dev) still lets an admin, principal or head of
department record THEMSELVES as a project supervisor (`supervisor_id` or `co_supervisor_id`).

## Task (spec first)

1. SPEC: the clause in the owning feature file: nobody appoints themselves, on create and on update, supervisor and
   co-supervisor.
2. Failing tests first: the caller's own staff id is refused in every field on both paths, in lower case, in CAPITALS and
   mixed (ids are compared in ONE canonical form); another staff member of the same school still writes; another tenant or
   school is still refused; a role name grants no exception. The refusal happens before any write and releases nothing else.
3. Code.
4. SWEEP: the other research and appointment writers for the same class (a caller naming themselves, or two ids compared as
   text so that capitals pass). LIST each with file and line and whether it is reachable; fix only the file above.

## Lane

- `backend/src/academic/research-projects.service.ts` and its specs, a new helper beside it if the size limit needs one
- the owning `features/` file

Plus your report. Sections [36], [43], [44] of `scripts/ci-local-gates.sh` and every section your files feed that needs no
Docker; no baseline or allow entry. Report `verdict`, `spec_map`, `sweep`, `lane`, `commits`, `not_done`.

## Done means registered (CTO 12-23, binding; supersedes any line leaving generated files to the joiner)

This piece is NOT done until `node scripts/generate-operation-catalogue.mjs --check` passes on it: every controller is
registered in a module, and where routes changed the operation catalogue is regenerated with that script (the OpenAPI file
with `pnpm --filter backend swagger:export`), in their own commit. Put the last line of the check in your report.

If you add a migration, name it after 20261223210000, one minute apart, and say the version in your report.

PROTECTED PATHS (CTO 08:2x): commit nothing under `docs/product/release-profiles/` or `docs/product/receipts/` and nothing in `docs/product/PRODUCT_REQUIREMENT_REGISTER.csv`. The one exception is the generated `docs/product/receipts/PROFILE-R2-PER-ID-TRACEABILITY.md`, written only by `scripts/profile-r2-per-id-traceability.mjs --write`.
