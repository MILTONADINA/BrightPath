# b0101 boarding-hr: Boarding and staff assignments: the screens (J090 J122 J123 J164)

> Rules: `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b0101-RULES.md`. They and this brief win over every older rule.
> Base: the newest origin/dev.
> Deliver ONE new branch `feature/cloud-b0101-boarding-hr`. Report `docs/evidence/cloud-reports/b0101-boarding-hr-report.json`.
> No question is open. What the feature specification says wins; where it is silent, refuse by default and write PROVISIONAL.

Earlier work, sources to read from, never to merge:
- origin/feature/cloud-b1229-b3-boarding-hr-rest at e398eb7986: diet limits; COPY ONLY

## The task
1. J090: screen and menu entry for the diet limits of a boarding learner (route backend/src/boarding/boarding-diet-limits.controller.ts). Only the limit is shown, never the medical reason.
2. J122 and J123: screens for welfare and placement assignments (services boarding-welfare-assignments.service.ts and boarding-placement-assignments.service.ts are on dev): pick the person and the house or dormitory from lists, give, end with a reason, history.
3. J164: screen for staff assignments (backend/src/staff/hr-staff-assignments.controller.ts) in the staff menu: pick the staff member and the post, second person approves where the service already asks for it, end, history.
4. For each route look first whether a stored grant admits it on dev; where a role label still does, bind the named school capability of the same service and publish it on the permissions panel.

Before you build an item, look for its table, route and screen on your base: what is there and right stays; build only what is missing, and say in the report what was there.

AC1. For each item a test walks the whole way from an empty school: a person who holds only the stored grant opens it from the menu, drafts, another person publishes, and the place that uses the record obeys it.
AC2. For each write the four faults of the rules are tested, red before the change.
Commit and push after every finished item, so that a stop loses nothing.
