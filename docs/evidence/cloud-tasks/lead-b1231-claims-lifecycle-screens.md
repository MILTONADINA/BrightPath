# b1231 owner lifecycle and claim screens (J035, J036, J041, J042)

> CLOUD FORM. Rules: `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`; THIS BRIEF WINS.
> Base branch `feature/q-join-ready-20261230`. Deliver ONE new branch `feature/cloud-b1231-claims-lifecycle-screens`; if it is on origin, continue it. No push to dev or main, no pull request,
> no amend, rebase, force-push, stash, restore or reset. The repository is PUBLIC. Report `docs/evidence/cloud-reports/b1231-claims-lifecycle-screens-report.json`
> (verdict DONE or PARTIAL, head, per item done or missing with file:line, tests with last lines, questions).

DONE, per item: a stored grant holder (or the recorded owner the spec names) reaches it from the menu, chooses from lists (no typed or pasted id),
the real guard chain admits them and refuses a person without it, another school and a support session; reads and writes of the screen have release
catalogue rows (own operation id, PENDING_REGISTRATION with a reason, on no release list, line added to PINNED; unmapped baseline lines only removed);
one test on the real route covers admit and refuse. Spec row first, then failing test, then code. Only the tests the spec names.
Never widen who is admitted beyond the spec: safest default, marked PROVISIONAL, listed in questions. Migrations only with a number from main:
none given, so report `migration_numbers_needed`. No edit to gates, workflows, baselines (except shrinking), release profile, register or receipts.
First search the pushed heads on origin for the item ids and reuse what exists.

- J035, J036: the recorded owner has no screen or menu entry for cancelling and for the lifecycle history (the operator page refuses them);
  the cancel dialog takes a typed subscription id: make it a list; GET /api/v1/platform/t... history has no catalogue row.
- J041, J042: SlugClaimPanel.tsx and DomainClaimPanel.tsx keep the claim in component state: add a reader of the stored claims (tenant scoped,
  paged) and the catalogue rows, so confirm, verify, rotate and release work after a reload.
- The school, move, archive and staff-transfer route rows are on `origin/feature/build-owner-rows-20261230` (36fe8f0f0c): do not build them.
