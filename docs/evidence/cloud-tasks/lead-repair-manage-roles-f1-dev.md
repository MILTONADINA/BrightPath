# b86 cloud repair: the Manage roles dialog F1, standalone against dev

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `dev`, NOT the base the rules file names. `git rev-parse HEAD` must print `b197fcd8c6` (short form); if dev moved, use the
> current dev head and say which. Deliver ONE new branch `feature/cloud-manage-roles-f1-dev-20261222`; push only that branch; open no pull
> request; merge nothing into dev. Commit `docs/evidence/cloud-manage-roles-f1-dev-report.json` on it. Call no MCP tool.

RECHECK-ONLY: on dev, the Manage roles dialog never carries one person's ticks to another person after any close path.

## Repair this one, and nothing else (HIGH, permission, ledger BM-048)

`apps/portal/src/components/staff/ManageRolesDialog.tsx` (about line 132): `pendingRoles` is cleared only by Cancel, success or
`handleOpenChange(true)`, which never runs when the parent opens the dialog by state. Escape or a backdrop close calls only
`handleOpenChange(false)`, and `StaffTable.tsx` (about 236-241) keeps one instance mounted with no key while `userId` changes: the next
person is shown with the last person's ticks, and saving writes one person's role set to another.
A failing test first (open for A, tick, Escape, open for B; also the backdrop), then the smallest change. Run that test, the portal
type check and the two check scripts. The piece must merge on its own: take nothing from the P1-16 branch.
