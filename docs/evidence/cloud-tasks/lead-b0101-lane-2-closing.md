# b0101 lane-2-closing: Recipient links, audiences, recruitment (J009 J010 P5-40)

> Rules: `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b0101-RULES.md`. They and this brief win over every older rule. Older defaults: `defaults-cloud-1231.md` beside it.
> Earlier work: `origin/feature/cloud-b1231-lane-2-closing` at 6e6c0a6bbb; its report in docs/evidence/cloud-reports/ says what is done and what is not.
> Deliver ONE new branch `feature/cloud-b0101-lane-2-closing` from the newest origin/dev. Report `docs/evidence/cloud-reports/b0101-lane-2-closing-report.json`.

## Ruled (PROVISIONAL, no question is open)
1. A recipient link may name only a guardian with a live, undisputed link to that learner; any other guardian of the tenant is refused.
2. Dispatchable recipient links are read by the holder of the stored communication.dispatch grant of that school; the role label alone is not enough.
3. J140 and J169 are not yours: another session builds them.

## Build
1. J009: a paged list of a school's recipient links (names and state, no contact data) and on the screen the three acts the API has: dispute, narrow, revoke, each with a reason and a confirmation that says what changes.
2. J010: the audience form gets its own narrow read in the communication module (conversation id, title, number of members; the drafter's school). GET /messages/conversations stays as it is.
3. P5-40: recruitment policy screen with menu entry, a screen where staff enter an application for a person, reviewers, interviewers and conflicts of interest picked from lists; then the whole chain: policy, requisition published by a second person, application, review, interview score, decision by a second person, offer, conversion to a staff record.
4. A second guardian of the same learner can be chosen on the screen.

No clause id is issued: a rule that seems new is written in the feature file as an acceptance scenario.
