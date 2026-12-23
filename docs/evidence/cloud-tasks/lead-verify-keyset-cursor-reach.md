# b86 cloud reading: which unscoped page cursors can be reached today (ledger BM-062; reading only)

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `dev` at `db162397a7` (`git switch --detach db162397a7`), NOT the base the rules file names. Deliver ONE new branch
> `docs/keyset-cursor-reach-20261223` holding ONLY `docs/evidence/keyset-cursor-reach-20261223.tsv`; push only that branch; open no pull
> request; merge nothing. Change no code; run no test. Call no MCP tool.

## Task

`common/keyset-pagination.helper.ts:76-81` (`createdAtCursorArgs`) hands a caller's cursor id to Prisma `cursor: { id }` with no scope
check: a foreign row id tells the caller the row exists and where it sorts. Read every list route that uses the helper (about 110 files) AND
every list route that passes a caller-supplied cursor to Prisma WITHOUT it. For each route say whether it is REACHABLE TODAY by a holder the
operator chain can create on dev: the school administrator's role grant, a teacher's grant, the tenant owner, the platform operator (self
sign-up is off, so a role-label gate that only a self-signed-up founder's labels satisfy is dormant; a release-admission 404 before sign-in is
dormant too). Name the guard and the grant (file:line) that admits.

## The file

Tab separated, a header line, one row per route: `route`, `controller_at`, `cursor_at` (file:line), `scope_of_the_list` (tenant or school),
`reachable` (yes or no), `by_whom`, `why` (file:line), `note`. Also list routes where an earlier lookup already scopes the cursor (`reachable`
no, note `scoped`). Order: reachable rows first.

## Speed

As soon as you have the first reachable routes, commit and PUSH, then continue and push again.
Final message: `reachable N of routes read M`, then every reachable route by name with who reaches it.
