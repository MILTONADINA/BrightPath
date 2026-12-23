# b86 cloud: P1 16 row proofs, Gates 4 and 5 (API, data, money, files, UX, offline)

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/cloud-build-p1-16-fix2-20261222`, NOT the base the rules file names. `git rev-parse HEAD` must print `938a1fcd82` (short form); if the branch has moved, run `git switch --detach 938a1fcd82` first and cut there.
> Deliver ONE new branch `feature/cloud-p1-16-rows-gates45-20261222`; push only that branch; open no pull request; merge nothing.
> Commit `docs/evidence/cloud-p1-16-rows-gates45-report.json` on it. Nothing is admitted, enabled or activated. Call no MCP tool.

Read `.claude/skills/row-proof/SKILL.md` and follow it. The ledger is the "V1 row ledger" in
`docs/architecture/PREFLIGHT_CHECKLIST.md`; the map is `docs/evidence/cloud-build-p1-16-criteria-map.json`.

## Your rows: G4.1, G4.5 to G4.7, G5.1, G5.3 to G5.8 (only those with no counting test title)

For each: a row-proof test with REAL assertions through the REAL route or command, titled with the row label and a BP- or API-
requirement id. No `NOT_PROVEN` title and no title without an assertion behind it. A row that only an owner, a host, a device or
Docker can prove gets no title: list it with what it needs. A test that finds a defect stays failing only in your report (name file
and line); do not mark it passed. Do not edit the checklist, the map or a gate. Report rows proven, rows not provable and why.

If you add a migration, name it after 20261223210000, one minute apart, and say the version in your report.

## Done means registered (CTO 12-23, binding; supersedes any line leaving generated files to the joiner)

Every controller is registered in a module, and where routes changed the operation catalogue is regenerated with
`node scripts/generate-operation-catalogue.mjs` (the OpenAPI file with `pnpm --filter backend swagger:export`), in their
own commit. That is building, not testing.
