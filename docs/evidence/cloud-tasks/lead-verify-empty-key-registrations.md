# b86 cloud reading: versioned-extension JSON columns registered with an EMPTY key list (ledger BM-089; reading only)

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `dev` at `bda4527579` (`git switch --detach bda4527579`), NOT the base the rules file names. Deliver ONE new branch
> `docs/empty-key-registrations-20261223` holding ONLY `docs/evidence/empty-key-registrations-20261223.tsv`; push only that branch; open no pull
> request; merge nothing. Change no code; run no test. Call no MCP tool.

## Task

Every JSON column registered as a versioned extension with an EMPTY key list (the precedent a builder cited: `platform_record_drafts.content`,
commit `a492280b93`, feature 55). For EACH: what does its payload actually hold, read from the WRITERS (follow each write to the DTO or the
object built): does it carry money (amounts, a currency), a `*_state`, an `*_id`, or a key that code queries or branches on, any of which the
registry forbids in an extension? If so the registration is false and the gate is blind to it.

## The file

Tab separated, a header line, one row per column: `table.column`, `registered_at` (file:line), `writers` (file:line), `keys_written`,
`money` (yes or no, which keys), `state_keys`, `id_keys`, `queried_keys` (file:line of the query), `registration` (TRUE or FALSE), `note`.
Money rows first. As soon as you find a column that holds money, commit and PUSH, then continue.

Final message: `columns N, false registrations N, holding money N`, then each money column by name with its keys.
