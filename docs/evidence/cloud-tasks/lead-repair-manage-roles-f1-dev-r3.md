# b86 cloud repair: standalone Manage roles, round 3: stale roles are never savable (ledger BM-048)

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/cloud-manage-roles-f1-dev-r2-20261222`, NOT the base the rules file names. `git rev-parse HEAD` must print `8d43483aba` (short form); otherwise stop and report.
> Deliver ONE new branch `feature/cloud-manage-roles-f1-dev-r3-20261222` cut from that head; push only that branch; open no pull request; merge nothing. Commit
> `docs/evidence/cloud-manage-roles-f1-dev-r3-report.json` on it. Call no MCP tool.

RECHECK-ONLY: on dev, the Manage roles dialog never saves a role set read before the last write, and never carries one person's save or ticks to another.

## Root cause

The dialog saves a FULL set of roles from a cache that can predate the last write, so a stale cache re-grants a removed role. See
`origin/feature/cloud-verify-manage-roles-f1-dev-r2-recheck-20261222:docs/evidence/cloud-verify-manage-roles-f1-dev-r2-recheck-report.json`.

## Do ALL of this (CTO), failing tests first

1. `refetchOnMount: 'always'` on the dialog's roles query (`ManageRolesDialog.tsx` about lines 62-75).
2. Save is disabled while that query is fetching, AND until its data is newer than the moment the dialog opened: stale roles are never savable.
3. Every successful save, a late one included, invalidates that person's roles query.
4. Tests: a late save for person A, reopen A within ten minutes: the new roles show and nothing old can be saved; Save stays disabled until
   the fresh roles arrive; the earlier finding (a paused save for A is never sent as `PUT /user-roles/B`) still passes. Use the app client's
   query defaults (`refetchOnMount: false`).
5. By reading, one line in the report `server_check`: does `PUT /user-roles` check a version or an expected previous state on the server?
   If it does not, say so: that is the durable fix and it is ledgered as a follow-up.

Run the dialog's tests, the portal type check and the two check scripts. The piece must still merge on its own against dev.
