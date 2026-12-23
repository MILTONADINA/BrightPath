# b86 cloud repair: a page cursor is resolved inside the caller's own scope (ledger BM-062)

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `dev` at `db162397a7` (if dev moved, use its current head and say which), NOT the base the rules file names. Deliver ONE new
> branch `fix/keyset-cursor-scope-20261223`; push only that branch; open no pull request; merge nothing. Commit
> `docs/evidence/keyset-cursor-scope-report.json` on it. Call no MCP tool.

## The finding

`common/keyset-pagination.helper.ts:76-81` (`createdAtCursorArgs`) hands the caller's cursor id to Prisma as `cursor: { id }` with no scope
check: with a row id of another tenant (or school) a caller learns that the row exists and where it sorts among their own rows. Readers found
it on boarding and IT support list routes; about 110 files use the helper.

## Do, in this order

1. SPEC ROW FIRST, general shape: a page cursor supplied by a caller is resolved inside the caller's own scope before it positions anything;
   a cursor naming a row outside that scope behaves exactly like a cursor naming no row.
2. FAILING TESTS FIRST at the helper and through two real routes: a tenant-A caller passes a tenant-B row id as the cursor: the answer is
   IDENTICAL (status, body shape, and which rows come back) to passing an id that does not exist. The same for a sibling school on a
   school-scoped list.
3. Fix in the HELPER so every caller inherits it (for example a keyset `WHERE` on `(created_at, id)` built from a cursor row looked up with
   the caller's own `where` clause, instead of handing the raw id to Prisma's cursor). No caller-by-caller patch unless a caller bypasses
   the helper; list every caller that needed a change and why. Keep page stability: a deleted cursor row must not skip or repeat rows
   (see the helper's own comments on version 1 and 3 cursors).

Run your tests, the specs of the callers you touched, the type check, the paging census spec and
`python3 scripts/code-quality-subgates.py unbounded-queries` and `god-files`. Touch no gate, baseline or exemption.
The report has red and green lines and, under `bypassing_callers`, every list route that gives a caller's cursor to Prisma without the helper.
Your final message starts with `FOR VERDICT <head>`.
