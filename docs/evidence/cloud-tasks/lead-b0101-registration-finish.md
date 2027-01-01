# b0101 registration-finish: University registration, course grades and transcript (J071, J072, J073)

> Rules: `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b0101-RULES.md`. They and this brief win over every older rule.
> Base: origin/feature/ready-group3-20270101. First merge `origin/feature/cloud-b0101-unavailable-university` into it (the first part of this work, built on an older base). Keep both sides' entries in every list and count; a migration of yours that now sorts before the newest one is renumbered after it. Do not merge origin/dev unless the base does not contain it.
> Deliver ONE new branch `feature/cloud-b0101-registration-finish`. Report `docs/evidence/cloud-reports/b0101-registration-finish-report.json`.
> No question is open. What the feature specification says wins; where it is silent, refuse by default and write PROVISIONAL.
> Read docs/evidence/cloud-reports/b0101-unavailable-university-report.json first and do not rebuild what it lists as done.

## The task
1. J071: the registration screen (apps/portal/src/pages/tertiary/CourseRegistration.tsx) opens for a person who holds only TERTIARY_REGISTRATION_SUBMIT, with paged pickers for learner, academic year and offering, one intent id kept through the second-factor step, and every refusal explained.
2. J071: the transition and seat routes (tertiary-registration-transition.controller.ts, tertiary-registration-seat.controller.ts) are admitted by the stored grant at the offering's school, read again after the lock; role labels admit nobody. Catalogue rows, pending and on no release list, one id per operation.
3. J071, decided PROVISIONAL: a learner with an account may submit and withdraw only their own registration, inside the published window and under every check the registrar's path has; an unlinked account is refused. The registrar never registers their own linked learner record.
4. J072: the published final result of a course offering is the course grade. Use the grade or exam result version that dev publishes through its two-person lifecycle; write no second way to enter a grade. On publication the achievement evidence that prerequisites read is written in the same transaction; a correction supersedes it.
5. J073: the transcript is built from those published course grades and the published semesters; the learner sees their own, and the registrar's stored grant issues a numbered copy that never changes afterwards.
AC1: one HTTP journey: offering published, learner registered, grade published, a second course with that prerequisite accepted, transcript shows both. AC2: for each write, tests for a role label only, a grant of another school, a grant ended while waiting for the lock, and the same intent from another person. AC3: a portal test for a person with only the grant, from the menu or the linking page to the saved registration.
Backend and portal type checks and lint are clean on the joined branch. No assertion is weakened, no list that may only shrink grows, no applicability cell is set to APPLIES.
Commit and push after every finished item, so that a stop loses nothing.
