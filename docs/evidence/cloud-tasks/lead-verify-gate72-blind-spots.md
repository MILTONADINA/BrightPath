# b86 cloud reading: what a stricter gate [72] would turn red on dev (ledger BM-089; reading only)

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `dev` at `d01e226abb` (`git switch --detach d01e226abb`), NOT the base the rules file names. Deliver ONE new branch
> `docs/gate72-blind-spots-20261223` holding ONLY `docs/evidence/gate72-blind-spots-20261223.tsv` and
> `docs/evidence/empty-key-carriers-20261223.tsv`; push only that branch; open no pull request; merge nothing. Change no code and NEVER the gate
> script. Call no MCP tool.

## 1. Carriers (first file)

Read `origin/docs/empty-key-registrations-20261223:docs/evidence/empty-key-registrations-20261223.tsv`. For each FALSE registration
(`platform_record_drafts.content`, `school_record_drafts.content`) name EVERY branch on origin and the commit that carries it (table and
registration), so each can be sent back to its builder. Confirm `tenant_config_versions.value` is the only empty-key registration on
`d01e226abb`.

## 2. The two blind spots (second file), measured WITHOUT changing the gate script (use your own throwaway script outside the repository)

a. With the id rule widened from `/_id$/i` to also catch camelCase (`fooId`, `fooIds`), and with `*State` and currency in camelCase: every
   registered JSON extension on dev that DECLARES a key the wider rule would forbid: table, column, key, the writer's file:line.
b. For EVERY registration on dev, compare the declared keys with what the writers actually store (read the writers): every registration whose
   writers store a key that is not declared: table, column, key, writer file:line.
Columns: `part` (a or b), `table`, `column`, `key`, `writer_at`, `registered_at`, `worst` (1 to 5 for the five worst), `note`.

Final message: carriers per registration; tenant_config only (yes or no); counts for a and b; the five worst.

## What to run (owner order 05:45, 12-23)

Only the tests the spec names, one file each; the surface must compile; before a push the unbounded-queries and god-files
checks exit 0. No gate sections, sweeps, mutants or probes.
