# b0101 hostels-finish: Hostels and accommodation: finish after the check (J088, J104) (J088 J104)

> Rules: `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b0101-RULES.md`. They and this brief win over every older rule.
> Base: origin/feature/base-hostels-finish-20261231 at f2a3d8ec25 (finished parts of the earlier work; some of its last commits are an unchecked snapshot: read them before you trust them). Start your branch there and merge the newest origin/dev once, first.
> Deliver ONE new branch `feature/cloud-b0101-hostels-finish`. Report `docs/evidence/cloud-reports/b0101-hostels-finish-report.json`.
> Where the text says "your clone", "your branch" or "another job", it was written for a job that never ran to its end: the base above is that work. No question is open; what is silent is refused by default, written as PROVISIONAL.

Earlier work: your branch is the hostels lane with fees, semesters, dev and the accepted second factor joined; the fees lane is repaired by another job at the same time (codex-fees-round3): do not change files of the fee writers. Regenerate generated lists by their writers first and run both type checks. An independent check answered FIX: docs/evidence/cloud-tasks/earlier-verdicts/verifier-hostels-63ea895a26-FIX.txt (on origin/chore/b86-cloud-briefs-20261222, with git show). Read it first. What it passed stays as it is.

## The task
1. School: semester, programme, policy and room of a stay belong to the hostel's school; a learner's name is shown to a school only as it may read it today.
2. Approval of every housing record and of exam arrangements re-reads the live grant inside its transaction.
3. Check-in: a learner has at most one occupied bed at any moment, by a database rule and in the service; a second needs the check-out of the first. Occupancy of a room is the PEAK of simultaneous stays in the period, not their number.
4. A refusal before the write (draft hostel) frees the request; after approval the same request succeeds once.
5. Charges: one function answers which published fee version applies to a stay (term, school, grade, newest version not superseded), the one that finance uses; none applies means no charge, with a sentence. A membership that ended ends the charge from that day.
6. Screens: change a hostel's details (new version, second person); the stay draft picks semester and policy from lists; a "Charge" action for the holder of the fee grant with its second factor; stays and rooms are paged to the end (the answer's field is nextCursor).
7. The named-capability list knows the housing drafts, and the staging projection has the exam arrangements list.
8. The migration of the semester dates: the backfill runs inside the transaction.

AC1. Each HIGH finding has a test over the real route that is red before the change.
AC2. From an institution without a hostel: hostel, room, policy, stay, check-in, charge, check-out from the menu, by people with only stored grants, approvals by a second person.
