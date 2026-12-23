# b86 cloud repair: a pending role save is re-aimed at the next person (round 2 of the standalone F1 repair)

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/cloud-manage-roles-f1-dev-20261222`, NOT the base the rules file names. `git rev-parse HEAD` must print `670467c469`
> (short form); otherwise stop and report. Deliver ONE new branch `feature/cloud-manage-roles-f1-dev-r2-20261222`; push only that branch; open no
> pull request; merge nothing into dev. Commit `docs/evidence/cloud-manage-roles-f1-dev-r2-report.json` on it. Call no MCP tool.

RECHECK-ONLY: on dev, no pending or late role save of one person is ever sent to, closes or changes another person's Manage roles dialog.

## Repair this one, and nothing else (HIGH, permission, ledger BM-048)

From `origin/feature/cloud-verify-manage-roles-f1-dev-recheck-20261222:docs/evidence/cloud-verify-manage-roles-f1-dev-recheck-report.json`:
an administrator ticks roles for person A and presses Save while offline, so the save pauses; Escape or the backdrop still closes the
dialog; on opening person B, when the connection returns the client sends `PUT /user-roles/B` with A's ticked role list. A late success of
A's save also closes B's dialog and invalidates B's key. Do what that report names as the required change (its finding and first follow-up):
for example the person and school travel with the mutation variables, or the dialog is keyed by them and stays open while a save is pending.
A failing test first for both, then the smallest change in `apps/portal/src/components/staff/`. Run the dialog's tests, the portal type check
and the two check scripts. The piece must still merge on its own against dev.
