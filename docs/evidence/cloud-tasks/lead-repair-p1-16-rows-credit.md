# b86 cloud repair: P1 16 row titles credit only proven rows

> CLOUD FORM (CTO, 2026-12-23, order O86). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/cloud-p1-16-rows-gates01-20261222`, NOT the base the rules file names. Use its current head and report it.
> Deliver ONE new branch `feature/cloud-p1-16-rows-joined-fix1-20261222`; push only that branch; open no pull request; merge nothing into dev.
> Commit `docs/evidence/cloud-p1-16-rows-joined-fix1-report.json` on it. Call no MCP tool.

First run `git merge --no-edit` of `origin/feature/cloud-p1-16-rows-gates23-20261222`, `...-gates45-20261222` and `...-gates678-20261222`.

## Repair this, and nothing else (HIGH)

A row is all or nothing: no title may carry a row label for a row that is not proven in whole. F1 and F2 of
`origin/feature/cloud-verify-p1-16-rows-joined-20261222:docs/evidence/cloud-verify-p1-16-rows-joined-report.json` name the 14 titles
(rows G1.2, G1.6, G2.2, G3.1 to G3.6, G4.5, G5.3). Take the row label out of each such title; keep the test and its requirement id and
assertions. Where a title's claim is contradicted by the tree (G1.2), say in the report what product change would make it true.
No `NOT_PROVEN` title. Run the retitled test files, the type check and the two check scripts.
