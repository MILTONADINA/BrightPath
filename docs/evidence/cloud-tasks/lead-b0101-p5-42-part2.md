# b0101 p5-42-part2: Approving course material in the LMS, second part (P5-42) (P5-42)

> Rules: `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b0101-RULES.md`. They and this brief win over every older rule.
> Base: origin/feature/base-p5-42-part2-20261231 at 74a5d7db97 (finished parts of the earlier work; some of its last commits are an unchecked snapshot: read them before you trust them). Start your branch there and merge the newest origin/dev once, first.
> Deliver ONE new branch `feature/cloud-b0101-p5-42-part2`. Report `docs/evidence/cloud-reports/b0101-p5-42-part2-report.json`.
> Where the text says "your clone", "your branch" or "another job", it was written for a job that never ran to its end: the base above is that work. No question is open; what is silent is refused by default, written as PROVISIONAL.

Earlier work: your branch is the first part (74a5d7db97): H1, H2, H3, M2 and L1 of its brief are done. The first brief is docs/evidence/cloud-tasks/earlier-verdicts/first-brief-p5-42-finish.md (on origin/chore/b86-cloud-briefs-20261222, with git show); its decisions stand. Do not start again what is there.

## The task
1. M1: declare the shared school selector of the LMS fields the way the FR-004 check asks; the check is green for this lane's fields. Commit.
2. The source and the admission of the governance lifecycle are bound to what exists: the lane's own tables and the storage reservation route of dev. The admission reads the live nomination and the stored grant; when either cannot be read it refuses. Only a step that truly needs an outside provider stays unbound, with a sentence.
3. Send back with a reason: the named approver returns a draft, the author sees the reason, changes it and asks again; a returned version is never published; the reason is plain text and not in a log.
4. A learner of the class sees the published version and only it; a withdrawn one is gone at the next read.
5. The screen "Waiting for my approval" offers approve and send back, from the menu.
Six migrations are renumbered at landing by the orchestrator: leave their numbers.

AC1. The journey of AC2 of the first brief, whole, over the real routes and the real binding (in-memory database allowed, no stand-in for the governance source): draft, send back, new draft, approval by the second person, the learner reads it; after the nomination ends the approver sees nothing.
AC2. Runtime wiring: the application module resolves both bindings (a test that starts the module, red before).
