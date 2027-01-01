# b0101 admission-policies: Admission policies: evidence, expiry, capacity, lead (J118 J119 J120 J121)

> Rules: `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b0101-RULES.md`. They and this brief win over every older rule.
> Base: the newest origin/dev.
> Deliver ONE new branch `feature/cloud-b0101-admission-policies`. Report `docs/evidence/cloud-reports/b0101-admission-policies-report.json`.
> No question is open. What the feature specification says wins; where it is silent, refuse by default and write PROVISIONAL.

Earlier work, sources to read from, never to merge:
- origin/feature/build-admissions-20261229 at e2c4c7dc64: lead policy writer and routes; COPY ONLY

## The task
1. J118, J119, J120: writers and routes are on dev (backend/src/admissions/admissions-policy-publication*.ts, admissions-capacity.service.ts). Build one page "Admission policies" with a tab for each: list, draft, publish by a second person, withdraw, history. Values are typed in form fields with units; school, year, grade and programme come from lists.
2. J121: bring the lead policy writer and its routes, then the fourth tab.
3. Decided (PROVISIONAL): a policy applies from its publication to new applications only; an application keeps the version it was made under; capacity that is lowered below the number already accepted is refused with that number.

Before you build an item, look for its table, route and screen on your base: what is there and right stays; build only what is missing, and say in the report what was there.

AC1. For each item a test walks the whole way from an empty school: a person who holds only the stored grant opens it from the menu, drafts, another person publishes, and the place that uses the record obeys it.
AC2. For each write the four faults of the rules are tested, red before the change.
Commit and push after every finished item, so that a stop loses nothing.
