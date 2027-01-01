# b0101 platform-payments: Schools pay the platform: payments, held money, reminders, two sandbox providers (P8-62 P8-67 P8-68 P8-69 P8-70 P8-71)

> Rules: `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b0101-RULES.md`. They and this brief win over every older rule.
> Base: the newest origin/dev.
> Deliver ONE new branch `feature/cloud-b0101-platform-payments`. Report `docs/evidence/cloud-reports/b0101-platform-payments-report.json`.
> No question is open. What the feature specification says wins; where it is silent, refuse by default and write PROVISIONAL.

Earlier work, sources to read from, never to merge:
- origin/feature/cloud-b1231-payments-screens at 1e7346df06: module, routes and screens, FIX verdict on origin/feature/cloud-verify-b1231-payments-screens

## The task
1. Close every HIGH and MEDIUM of the named verdict first. The censuses that separate platform money from school money (P8-72) are brought by the session old-screens.
2. P8-69: a held payment has two exits, each by two operators with a reason: matched to the right school and period, or returned; nothing else moves it. An unsettled paid row is taken up again by a job that has one effect.
3. P8-70 and P8-71: both sandbox adapters behind configuration; without an account the payment page says "not available"; a call-back counts only with a valid signature and is counted once. No key in any file.
4. P8-67: the number of active learners comes from the enrolment memberships at the first moment of the period, by the function of the session lane-3-billing when it is pushed (feature/cloud-b0101-lane-3-billing).
5. P8-68: a paid school whose payment failed is reminded on the days the specification names, then read-only; paying ends it at once; reads and exports are never refused.
6. Decided (PROVISIONAL): a school that is read-only or suspended may always pay.

Before you build an item, look for its table, route and screen on your base: what is there and right stays; build only what is missing, and say in the report what was there.

AC1. For each item a test walks the whole way from an empty school: a person who holds only the stored grant opens it from the menu, drafts, another person publishes, and the place that uses the record obeys it.
AC2. For each write the four faults of the rules are tested, red before the change.
Commit and push after every finished item, so that a stop loses nothing.
