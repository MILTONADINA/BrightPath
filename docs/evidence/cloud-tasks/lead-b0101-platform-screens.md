# b0101 platform-screens: Platform administration, school administration and the application shell (P5-45 P1-55 P1-56)

> Rules: `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b0101-RULES.md`. They and this brief win over every older rule.
> Base: the newest origin/dev.
> Deliver ONE new branch `feature/cloud-b0101-platform-screens`. Report `docs/evidence/cloud-reports/b0101-platform-screens-report.json`.
> No question is open. What the feature specification says wins; where it is silent, refuse by default and write PROVISIONAL.

Earlier work, sources to read from, never to merge:
- origin/feature/cloud-b1231-screens-platform at 2fe191e56b: partial
- origin/feature/cloud-b1231-screens-school-admin at 3579236ff7: partial

## The task
1. P5-45: the platform administration and coverage routes are admitted by the signed roster duty plus the live operator grant instead of a role label nobody writes; an operator with only that sees the menu. An operator acts for one school only after choosing it, with a reason, and it is audited.
2. P1-55: the shell and the first-school screens call only catalogued operations; write a failing test that lists every call of the shell without a row, then close each; paged reads use a key, not an offset.
3. P1-56: teaching routes use the teacher gate; each teaching screen's first call has a row, so the screen is not hidden.
4. You edit no release list and no baseline file: a row that leaves the unmapped list is removed from it by its own writer only.

Before you build an item, look for its table, route and screen on your base: what is there and right stays; build only what is missing, and say in the report what was there.

AC1. For each item a test walks the whole way from an empty school: a person who holds only the stored grant opens it from the menu, drafts, another person publishes, and the place that uses the record obeys it.
AC2. For each write the four faults of the rules are tested, red before the change.
Commit and push after every finished item, so that a stop loses nothing.
