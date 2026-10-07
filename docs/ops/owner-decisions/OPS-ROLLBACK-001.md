# OPS-ROLLBACK-001 — The rollback floor, deployment retention and who may roll back

| Field | Value |
| --- | --- |
| Decision IDs | LB-10 D10-6 (rollback and emergency authority), census LB-35, ADR-002 `HOST-AC-005`, `OWNER-ARTIFACT-001` (profile branch) |
| Accountable | Release and operations owner (the owner) |
| Status | OPEN. The standing procedure of `FIRST_SCHOOL_CUTOVER.md` section 4.5 is done by hand either way |
| Unblocks | The first merge of the carrier to `main`, the rollback drill, the abort table |
| Needed by | Before the carrier merges |

## Question

Which deployments may the operator ever promote or roll back to, who may
authorize it, and what is done with the older deployments that serve the whole
unreviewed API?

## Facts

- `ReleaseAdmissionGuard` is absent from `origin/main` and `origin/dev`. Every
  production backend deployment built so far serves the full API; rolling back to
  one reopens everything, the opposite of a shutdown.
- On a Pro team every deployment ever aliased to production is rollback-eligible.
  Vercel keeps the last 20 Ready production deployments and any with a
  production alias out of **automatic** retention (default one year for
  production), so the old ones do not expire by themselves. A deleted deployment
  can be restored for 30 days by someone with project access.
- A rollback restores the environment values the target was built with, reverts
  the cron definitions to the target's (ADR-002 says they are not updated; check
  either way), and turns off auto-assignment of production domains until a
  deployment is promoted again.
- Under ADR-007 a manifest binds an exact commit: rolling back to a commit with
  no enabled manifest **contains** the system (503) rather than restoring it.
- The owner is the only person with the Vercel project and, later, the signing
  tokens; there is no second operator.

## Options

| Option | Consequence | Cost |
| --- | --- | --- |
| **A. Floor plus deletion.** Record the first guarded production deployment as the floor, delete every earlier production deployment of the backend project, keep default retention for the rest. The owner executes any rollback; the backup contact authorizes by phone only | A hurried rollback cannot select a pre-guard deployment. The deletion is reversible by a project administrator for 30 days; the residual risk is recorded | Owner time at the merge |
| B. Floor by process only | Nothing prevents promoting an old deployment; one wrong click serves the unreviewed API | $0 |
| C. A new Vercel project for the production backend at cutover | The old history stays behind; a clean floor. The canonical API origin, CSP `connect-src` entries, domains, environment and crons all move | Significant: ADR-002 origin change and CSP/BFF origin updates |
| D (add-on to A). The backup contact gets a limited Vercel role to roll back | Recovery without waiting for the owner, but a second person can promote to production | A seat and a trust decision |

## Recommendation

**Option A**, with D only if the owner cannot be reached for long periods. Record
the floor in the release receipt and re-verify the rollback list after every
deletion. Revisit when a second operator exists.

## Until decided

The carrier may still merge (production is already down), but the owner performs
section 4.5 of the cutover runbook by hand and no rollback is performed without
a recorded floor.

## How to answer

"Rollback: Option A (plus D / or B/C); backup contact _…_ authorizes by phone."
