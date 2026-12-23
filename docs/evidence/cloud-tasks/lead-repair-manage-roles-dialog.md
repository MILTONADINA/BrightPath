# b86 cloud repair: the Manage roles dialog writes one person's roles to another

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/cloud-p1-16-rows-joined-fix1-20261222`, NOT the base the rules file names. `git rev-parse HEAD` must print `7f00d525d4`
> (short form); otherwise stop and report. Deliver ONE new branch `feature/cloud-p1-16-rows-joined-fix2-20261222`; push only that branch; open
> no pull request; merge nothing. Commit `docs/evidence/cloud-p1-16-rows-joined-fix2-report.json` on it. Call no MCP tool.

RECHECK-ONLY: the Manage roles dialog never carries ticks from one person to another or from a closed dialog, and a refused or unconfirmed change never shows as done.

## Repair these two, and nothing else (HIGH, permission)

From `origin/feature/cloud-verify-p1-16-product-20261222:docs/evidence/cloud-verify-p1-16-product-report.json`:
F1. `components/staff/ManageRolesDialog.tsx` (about line 132): `pendingRoles` is cleared only by Cancel, success or
`handleOpenChange(true)`, which never runs when the parent opens the dialog. After Escape or a backdrop close, the same mounted dialog
(`StaffTable.tsx` 236-241, no key) shows the next person with the last person's ticks: one person's role set can be written to another.
F2. About line 70: after a refused or unconfirmed save the ticks still show the requested set, and after close and reopen the warning is
gone, so a removal that did not happen reads as done.

A failing test first for each (open for A, tick, Escape, open for B; refused save, close, reopen), then the change. Run those tests,
the portal type check and the two check scripts.
