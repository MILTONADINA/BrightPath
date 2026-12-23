# b86 cloud repair: the callers that bypass the cursor helper (ledger BM-062, BM-076)

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `fix/keyset-cursor-scope-20261223`, NOT the base the rules file names. `git rev-parse HEAD` must print `dc8d7138d0` (short form);
> otherwise stop and report. Deliver ONE new branch `fix/keyset-cursor-bypass-20261223`; push only that branch; open no pull request; merge
> nothing. Commit `docs/evidence/keyset-cursor-bypass-report.json` on it. Call no MCP tool.

## Task

The helper is fixed, but `docs/evidence/keyset-cursor-scope-report.json` on this base lists, under `bypassing_callers`, list reads that still
hand a caller's cursor to Prisma (or to raw SQL) without it. The CTO's rule: patch every caller that bypasses the helper.

1. Every entry of `open_route_supplied_id_no_scoped_lookup_seen` (37): route it through the helper's scoped form (`callerCursor(id)` through
   `createdAtCursorArgs`, as the report says), or show why it is already scoped (file:line). `clinic-visits/clinical.helper.ts:501` (health
   records, unsigned cursor) FIRST.
2. Every entry of `raw_sql_cursor_row_lookup` that is not scoped (platform support tickets and security audit by id only; finance household and
   communication moderation by tenant without school): the lookup takes the caller's own scope.
3. A failing test first per distinct shape, plus one for the health records caller: a foreign-tenant id and an unknown id answer identically.

Run your tests, the specs of the files you touch, the type check, the paging census spec and the two check scripts. Touch no gate, baseline or
exemption. Commit in small groups and push after each group. The report lists each entry with `patched` or `already scoped` (file:line).
Your final message starts with `FOR VERDICT <head>`.
