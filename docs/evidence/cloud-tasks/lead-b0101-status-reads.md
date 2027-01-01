# b0101 status-reads: Status reads (J056 J076 J082)

> Rules: `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b0101-RULES.md`. They and this brief win over every older rule. Older defaults: `defaults-cloud-1231.md` beside it.
> Earlier work: `origin/feature/cloud-b1231-status-reads-finish` at f98fd204e4; its report in docs/evidence/cloud-reports/ says what is done and what is not.
> Deliver ONE new branch `feature/cloud-b0101-status-reads` from the newest origin/dev. Report `docs/evidence/cloud-reports/b0101-status-reads-report.json`.

## Ruled (PROVISIONAL, no question is open)
1. Confirmed: the duty name ops.platform_performance.read; reads refuse until the roster mark is recorded, and the page says so in one sentence; requests without a tenant are not recorded; percentiles are not computed and the card says "not measured"; current transition is the latest effective date not after today in the tenant's time zone; no second factor for the two school reads.
2. Telemetry older than 90 days is removed in small batches by the existing job runner.

## Build
1. The work is done: bring it onto newest dev, add the 90-day removal, and make the whole-way tests green there.

No clause id is issued: a rule that seems new is written in the feature file as an acceptance scenario.
