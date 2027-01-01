# b0101 unavailable-university: Course registrations, course grade, university transcript, option groups (J071 J072 J073 J081)

> Rules: `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b0101-RULES.md`. They and this brief win over every older rule.
> Base: the newest origin/dev.
> Deliver ONE new branch `feature/cloud-b0101-unavailable-university`. Report `docs/evidence/cloud-reports/b0101-unavailable-university-report.json`.
> No question is open. What the feature specification says wins; where it is silent, refuse by default and write PROVISIONAL.

## The task
1. J071: a registration for a published offering by the student, or by the registrar's grant, inside its window, under the registration policy, with prerequisites and capacity checked under the lock.
2. J072: a course grade goes through the grade lifecycle dev has (draft, review, approval by another person, publication); no second way to write a grade.
3. J073: the university transcript is built from published course grades and the published semesters; the student sees their own, the registrar's grant issues a numbered copy.
4. J081 is NOT yours (another session repairs it); skip it. Was: check of a learner's option group against the published rules; look first at dev (the learner subject options screen landed there): only what is missing.
5. Semesters and enrolment (J094) and offerings (J086) are built by other sessions at the same time: use what dev has, and name in the report what waits for them.

Before you build an item, look for its table, route and screen on your base: what is there and right stays; build only what is missing, and say in the report what was there.

AC1. For each item a test walks the whole way from an empty school: a person who holds only the stored grant opens it from the menu, drafts, another person publishes, and the place that uses the record obeys it.
AC2. For each write the four faults of the rules are tested, red before the change.
Commit and push after every finished item, so that a stop loses nothing.
