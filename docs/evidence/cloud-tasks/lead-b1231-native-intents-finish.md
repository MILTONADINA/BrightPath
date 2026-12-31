# b1231 P4-35 offline intents: admitted like the online act, plus attendance intents

> CLOUD FORM. Rules: `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`; THIS BRIEF WINS.
> Base `feature/cloud-b1229-b3-native-intent-journeys` at 39e9aec17922835889bab3fb7240b3fe64e3736f. Deliver ONE new branch `feature/cloud-b1231-native-intents-finish`; if on origin, continue it.
> No push to dev or main, no pull request, no amend, rebase, force-push, stash, restore or reset. The repository is PUBLIC.
> Report `docs/evidence/cloud-reports/b1231-native-intents-finish-report.json` (verdict DONE or PARTIAL, head, per point done or missing with file:line, tests with last lines, questions).

CTO ruling (PROVISIONAL; record it in features/feature-57-api-sync.md). Read the base report first.
(a) `sync.replay` gets no own right. A stored offline intent is admitted by exactly the same rule (grant or relationship, school, scope) as its online operation, checked again at the
    moment it is sent. A grant that ended meanwhile refuses; the intent stays on the phone as "needs attention" with a plain reason. So the shipped gate admits, in a non-restricted
    runtime, whoever may do the online act. A release-restricted runtime keeps refusing until sync.replay is on its list. Nobody gains a right they do not have online; support sessions refused.
(b) Attendance typed intents (mark, correct) in the same form, authored in apps/flutter. Conflict: somebody else changed the register meanwhile = shown to the sender, never overwritten silently.
(c) Device and real keystore proof is a launch step on a real phone: write it down in the feature file, do not wait for it.
Also: one intent sent twice (retry, double tap, two connections) has one effect.
Requirement rows and criteria first, then failing test, then code. Only the tests the spec names. No certificate pinning or forced update. Migrations only with a number from main:
none given, so report `migration_numbers_needed`. No edit to gates, workflows, baselines (except shrinking), release profile, register or receipts. Never add an arbitrary-HTTP queue.

## SELF-CHECK BEFORE YOU REPORT DONE (CTO; answer every point, per item, in the report)
1. Menu entry for every screen. 2. Things are picked from lists: no typed or pasted id. 3. The route is mounted. 4. Admitted by a stored grant (or the recorded owner the spec names).
5. A release catalogue row for EVERY route the screen calls, reads too (own pending id, on no release list, PINNED line added, unmapped baseline only shrinks).
6. A test through the real guard chain: it admits, and it refuses without the grant, for another school and for a support session.
7. Whole-project `npx tsc --noEmit -p tsconfig.json` (backend) and the portal type check pass on the final commit.
8. No made-up value that looks like a key, token or secret: write `'x'.repeat(40)`.
Prefer finishing WHOLE items over touching many.
