# b0101 procurement-2: Purchasing: requests, suppliers and orders, second round of the lift (J109 J110) (J109)

> Rules: `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b0101-RULES.md`. They and this brief win over every older rule.
> Base: origin/feature/base-procurement-2-20261231 at afe5dd73e9 (finished parts of the earlier work; some of its last commits are an unchecked snapshot: read them before you trust them). Start your branch there and merge the newest origin/dev once, first.
> Deliver ONE new branch `feature/cloud-b0101-procurement-2`. Report `docs/evidence/cloud-reports/b0101-procurement-2-report.json`.
> Where the text says "your clone", "your branch" or "another job", it was written for a job that never ran to its end: the base above is that work. No question is open; what is silent is refused by default, written as PROVISIONAL.

Earlier work: the build 9d6ad8e439 and the saved state of the first lift round, which is the last commit of your branch (it stopped at its time limit while waiting for a test slot, not on a fault). The first brief is docs/evidence/cloud-tasks/earlier-verdicts/first-brief-procurement-lift.md (on origin/chore/b86-cloud-briefs-20261222, with git show).

## The task
1. Read git show --stat HEAD and compare with git diff --name-only 9f402f1494 9d6ad8e439: name what is still missing and bring it, no new product behaviour.
2. Merge origin/dev once if it is ahead: dev's text stays, this piece's lines are added; generated files and counts by their own writers.
3. Three rules, failing test first where one is broken: the approver sends the version reviewed, a request changed since then answers 409, compared under the approval's lock; a step-up refusal before any write carries provenNoEffect; everyone who edited a draft is an author and cannot approve it.
4. Commit after every finished step, so that a stop loses nothing. Run each test file once; do not wait for a whole-folder run when the touched files are green.
AC1. A request is drafted, approved by another person, ordered from an approved supplier, all from the menu, amounts as typed columns with one currency.
