# b86 cloud verification: readers of an attendance mark use the effective mark

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/cloud-attendance-effective-mark-20261222`, NOT the base the rules file names. Use its current head and report it.
> Deliver ONE new branch `feature/cloud-verify-attendance-effective-mark-20261222` cut from that head, holding ONLY `docs/evidence/cloud-verify-attendance-effective-mark-report.json`; push only that branch; open no pull
> request; merge nothing. Nothing is admitted, enabled or activated. Call no MCP tool.

You are an independent, READ-ONLY verifier of tenant and permission code. You did not build this: try to prove it wrong.

## The fixed list, each with its own line in `criteria`

1. Every reader of an attendance mark returns the corrected mark. Search for readers the builder's list missed (the mark
   column, the entries table, raw SQL, edge functions, the portal) and name each.
2. Approving a corrected register approves the corrected marks; a correction after approval is refused and nothing changes.
3. The original mark is still stored and shown as history; no path rewrites or deletes it.
4. Every correction read carries the tenant and school predicate; break them.
5. The correction and approval operations are disabled and on no release list; the named catalogue entries are right.
6. Own tests, the type check, [36], [43], [44]; each last line.

A new finding blocks if a reader or approval can use a superseded mark, a tenant or school boundary is crossed, or a
permission is bypassed; the rest go under `follow_ups`. Report `verdict` (ACCEPT or FIX), `head`, `gates_on_head`,
`criteria`, `findings`, `follow_ups`, `not_done`. Your final message starts with the verdict line.
