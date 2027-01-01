# b0101 j035-round3: Third round for the owner's cancellation: decide under the lock, and one state for the billing stop (J035) (J035)

> Rules: `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b0101-RULES.md`. They and this brief win over every older rule.
> Base: origin/feature/base-j035-round3-20261231 at b6e0a0e6ca (finished parts of the earlier work; some of its last commits are an unchecked snapshot: read them before you trust them). Start your branch there and merge the newest origin/dev once, first.
> Deliver ONE new branch `feature/cloud-b0101-j035-round3`. Report `docs/evidence/cloud-reports/b0101-j035-round3-report.json`.
> Where the text says "your clone", "your branch" or "another job", it was written for a job that never ran to its end: the base above is that work. No question is open; what is silent is refused by default, written as PROVISIONAL.

Earlier work: your branch is the second round with the newest dev joined. An independent check answered FIX: docs/evidence/cloud-tasks/earlier-verdicts/verifier-j035-bb41dbf15b-FIX.txt (on origin/chore/b86-cloud-briefs-20261222, with git show); the cause is written in docs/evidence/cloud-tasks/earlier-verdicts/root-cause-J035.md (same place). Read both first. Regenerate generated lists by their writers and run both type checks before you begin.

LIST-C-AUTHORIZED: none. Disabled rows named in this brief or in the earlier-work hits stay disabled; this job enables or admits none.

## The task
1. Every write of this lane (terms draft and publication, cancellation, withdrawal) re-reads inside its transaction, after it has the lock, the live duty or the ownership and the current second factor for the purpose, serialized against revocation; the pattern is backend/src/auth/role-grants/platform-grant-revoke.helper.ts:116-128. A grant, ownership or factor that ended while the request waited refuses and writes nothing.
2. A stored answer is given again only after the same live read: terms draft and publication, cancellation, withdrawal. After a withdrawal the old cancellation key does not answer "scheduled": it answers with the present state for the present owner, and refuses anyone else.
3. The billing stop has an explicit state: reserved, sent, confirmed, refused, unknown. The worker takes "sent" in a short transaction under the tenant lock directly before the provider call, and only if no withdrawal is accepted; a withdrawal is accepted while the state is reserved, and is answered with "the stop was already sent" when it is sent. A worker that dies between the two leaves reserved, which the next run takes again after its lease; a sent stop without an answer becomes unknown.
4. An attempt that certainly was not sent (not configured) is not unknown. For unknown: one durable task for the platform operator with the stable effect key, a due time of 24 hours (PROVISIONAL), shown on the operator's existing tenant page, closed by the operator with what the provider's side shows; nothing is sent again blindly.
5. The terms screen offers publication only for the newest draft.

AC1. For each of the five writes: authority ended while waiting for the lock (test hook at the lock, as the check did) refuses with zero rows; each red before the change.
AC2. Replays: former owner, expired factor, duty removed: refused; present owner: the present state.
AC3. The race of worker and withdrawal in both orders and with a dying worker: never a stop sent after an accepted withdrawal, never two stops.
