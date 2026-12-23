# b86 cloud: wave j: typed columns in place of the jsonb column

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/cloud-wave-j-fix1-20261222`, NOT the base the rules file names. `git rev-parse HEAD` must print `86c32be5fc` (short form); if the branch has moved, run `git switch --detach 86c32be5fc` first and cut there.
> Deliver ONE new branch `feature/cloud-wave-j-fix2-20261222`; push only that branch; open no pull request; merge nothing.
> Commit `docs/evidence/cloud-wave-j-fix2-report.json` on it. Nothing is admitted, enabled or activated. Call no MCP tool.

RECHECK-ONLY: `node scripts/check-domain-persistence-contract.mjs` reports no finding the piece causes, the authorship record holds typed columns and no jsonb, and the database guard and tests still hold.

## Repair this, and nothing else (CTO ruling)

Gate [72] is red on the new jsonb column `content` of the publication authorship record (F2 of
`origin/feature/cloud-verify-auto-wave-j-fix1-20261222:docs/evidence/cloud-verify-auto-wave-j-fix1-report.json`). Replace it with TYPED
COLUMNS. The column is not on dev, so this brief authorises editing the branch's own unreleased migrations (20261223060300 and
20261223060301) instead of adding one; report exactly what changed. Update the Prisma model, the writers, the guard and the tests
that read it. Spec or test first. Restore-note and review declaration lines are join steps.

Run only the tests of this record and its guard, the type check and the two check scripts.
