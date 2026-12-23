# b86 cloud build: a sync write without a base version must never overwrite (data-loss fix)

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `dev`, NOT the base the rules file names. `git rev-parse HEAD` must print `44978dfb4c4b83b59349aa9ee7ee3e0e8043f573` (if dev has moved, run `git switch --detach 44978dfb4c4b83b59349aa9ee7ee3e0e8043f573` first and cut there).
> Deliver ONE new branch `feature/cloud-sync-base-version-20261222`; push only that branch; open no pull request; merge nothing.
> Commit `docs/evidence/cloud-sync-base-version-report.json` on it. Nothing is admitted, enabled or activated. Call no MCP tool.

## The defect

A pushed write that carries NO base version can still win over an existing record
(`backend/src/sync/sync-upsert.helpers.ts:59`). The phone now always sends the base version it was chosen against.

## Task (spec first)

1. SPEC: in `features/feature-57-api-sync.md`, a clause OF ITS OWN: a sync write to an existing record without a base
   version is refused with a stable conflict code and returns the server's current version; it never overwrites. Another line
   is editing that file near lines 112, 552 and 1272: do not touch those places; keep your edit to the new clause.
2. Failing tests first, ONE for EACH record kind the sync endpoint accepts (list the kinds from the code): no base version
   against an existing record is refused, the stored record is unchanged, the current version is returned; a new record
   without a base still writes; a correct base still writes; a stale base still conflicts.
3. Code, with tenant and school predicates unchanged. Say in your report whether any client on dev sends no base version and
   would now be refused (portal, Flutter, edge functions), with file and line.

## Lane

- `backend/src/sync/**`
- `features/feature-57-api-sync.md`

Plus your report. Sections [36], [43], [44] of `scripts/ci-local-gates.sh` and every section your files feed that needs no
Docker; no baseline or allow entry. Report `verdict`, `spec_map`, `record_kinds`, `clients_affected`, `lane`, `commits`,
`not_done`.
