# b1231 screens: work order types (J132), safety decisions (J133), operation evidence publication (J140)

> CLOUD FORM. Rules: `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`; THIS BRIEF WINS.
> Base `dev`. Deliver ONE new branch `feature/cloud-b1231-screens-facilities-evidence`; if on origin, continue it. No push to dev or main, no pull request, no amend, rebase, force-push, stash, restore or reset. The repository is PUBLIC.
> Report `docs/evidence/cloud-reports/b1231-screens-facilities-evidence-report.json` (verdict DONE or PARTIAL, head, per item done or missing with file:line, tests with last lines, questions).

The server routes are on dev and no portal screen calls them:
1. J132: security-ops/work-order-types (backend/src/security-ops/security-governed.controller.ts).
2. J133: security-ops/work-orders/:id/safety-decisions (facility-safety-decisions.controller.ts).
3. J140: audit/operation-evidence/publications (operation-evidence-publications.controller.ts); apps/portal/src/pages/platform/operation-evidence/ only reads today.
Lane 2 (origin/feature/q-lane-2-people-20261231) is adding other security-ops screens: keep your shared-file edits small and take its shared security-ops files as they are if you need them.
Where a write is refused because its authority port is unbound: bind it to a stored grant only if the feature spec names the holder (publishing: a second person); else keep refusing, say on the screen that it is not available, and name the missing decision.
Spec row first, then failing test, then code. Only the tests the spec names. Never widen who is admitted beyond the spec: safest default, marked PROVISIONAL, listed in questions. No migration unless unavoidable: then report `migration_numbers_needed`. No edit to gates, workflows, baselines (except shrinking), release profile, register or receipts. Before the report: whole-project backend tsc and the portal type check pass. First search origin heads for work on your items and reuse it.

## BEFORE YOU REPORT DONE (CTO): check each yourself, per item, and write the answer in the report
1. Menu entry. 2. Things picked from lists, no typed or pasted id. 3. Route mounted. 4. Admitted by a stored grant. 5. A release catalogue row for EVERY route the screen calls, reads too (own id, pending, on no release list, PINNED line added, unmapped baseline only shrinks). 6. A test through the real guard chain: admit, and refuse without the grant, for another school and for a support session.
