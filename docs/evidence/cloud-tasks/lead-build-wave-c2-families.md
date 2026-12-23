# b86 cloud: wave c2 approver families

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/q-approver-grants-20261222`, NOT the base the rules file names. `git rev-parse HEAD` must print `b72482771d` (short form); if the branch has moved, run `git switch --detach b72482771d` first and cut there.
> Deliver ONE new branch `feature/cloud-wave-c2-families-20261222`; push only that branch; open no pull request; merge nothing.
> Commit `docs/evidence/cloud-wave-c2-families-report.json` on it. Nothing is admitted, enabled or activated. Call no MCP tool.

## Task (one commit of product code; this is permission code)

Wave c2 names approvers for families the frozen approver piece does not list. Read them from the wave:
`origin/feature/cloud-wave-c2-r2-fix2-20261222` (every family it passes to the named-approver check that is not in
`backend/src/approver-grants/approver-families.ts`; the CTO names the tertiary, research-policy and qualification ones).
Failing test first: through the real approver route or service, a school cannot name a person for such a family before the change and
can after it, by a stored record. Then add exactly those names to `APPROVER_FAMILIES`, in ONE commit that holds only that file and
its test. No wildcard, role label or operation. A listed family enables no operation. Report every name added and where wave c2
uses it.
