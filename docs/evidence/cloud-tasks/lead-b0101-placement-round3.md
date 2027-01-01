# b0101 placement-round3: Class placement and cohort links, third round (J001, P1-54) (J001 P1-54)

> Rules: `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b0101-RULES.md`. They and this brief win over every older rule.
> Base: origin/feature/base-placement-round3-20261231 at 9b6b7a5548 (finished parts of the earlier work; some of its last commits are an unchecked snapshot: read them before you trust them). Start your branch there and merge the newest origin/dev once, first.
> Deliver ONE new branch `feature/cloud-b0101-placement-round3`. Report `docs/evidence/cloud-reports/b0101-placement-round3-report.json`.
> Where the text says "your clone", "your branch" or "another job", it was written for a job that never ran to its end: the base above is that work. No question is open; what is silent is refused by default, written as PROVISIONAL.

Earlier work: your branch is the second round, already joined with dev, renumbered and with its generated lists. An independent check answered FIX: docs/evidence/cloud-tasks/earlier-verdicts/verifier-placement-9a1d3ef275-FIX.txt (on origin/chore/b86-cloud-briefs-20261222, with git show); the causes are in docs/evidence/cloud-tasks/earlier-verdicts/root-cause-J001.md (same place). Read both first. What that check passed stays as it is.

## The task
1. Seats: one database function counts the live seats of a section from both stores (memberships, and legacy enrolments of the same year that are not superseded; a learner in both counts once), feature 96 FR-015 and FR-020. Placement, and publication or replacement of a cohort link, take the section lock and refuse with a sentence if the projected number is above the capacity. No capacity set: as decided earlier in this lane.
2. Named approvers (publish and end) need the current second factor for SCHOOL_DUTY, before the request is reserved and before a stored answer is given. Publication and end re-read the named approver and the acting school on a replay.
3. Drafting a link and placing a learner re-read the grant inside the writing transaction.
4. A proven refusal (section full, link not published yet) frees the request: after a seat was freed the SAME request succeeds once.
5. An older draft never replaces a newer publication; its button is gone.
6. The list of links shows a person's name only as the acting school may read it; for someone who has moved, the fallback that exists.
7. The placement form uses the paged cohort chooser of the link form; the portal route is offered by the projected capability only; the form keeps its intent through the second-factor step.

AC1. A section of capacity 2 with one legacy enrolment and one membership: placement refused, publication of a cohort link that would overfill refused; after a withdrawal the first refused request, unchanged, places the learner once.
AC2. Each named finding of the check has a test that is red before the change, with the replay interceptor mounted.
