# b0101 record-boundaries: Record boundaries, and the school a security grant belongs to (report cards, transfers, statements; lane 2 default 7)

> Rules: `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b0101-RULES.md`. They and this brief win over every older rule.
> Base: the newest origin/dev.
> Deliver ONE new branch `feature/cloud-b0101-record-boundaries`. Report `docs/evidence/cloud-reports/b0101-record-boundaries-report.json`.
> No question is open. What the feature specification says wins; where it is silent, refuse by default and write PROVISIONAL.

Earlier work, sources to read from, never to merge:
- origin/feature/cloud-b1231-map-record-boundaries at 4f66adb039: partial
- origin/feature/cloud-b1231-lane-2-defaults at d65c5f6822: COPY ONLY the commits on the security grant's school

## The task
1. Report cards: issue is one person, a new issue after a correction needs a second person; screens and menu entries for issue, transfer records, attendance exports, write-off requests and statement receipts, each by its own stored grant.
2. Security grant: one live grant at one school acts there; with several the person picks from exactly those schools and the menu follows the school that was picked.
3. Delivery of report cards is built by the session evidence-reportcards: leave it.

Before you build an item, look for its table, route and screen on your base: what is there and right stays; build only what is missing, and say in the report what was there.

AC1. For each item a test walks the whole way from an empty school: a person who holds only the stored grant opens it from the menu, drafts, another person publishes, and the place that uses the record obeys it.
AC2. For each write the four faults of the rules are tested, red before the change.
Commit and push after every finished item, so that a stop loses nothing.
