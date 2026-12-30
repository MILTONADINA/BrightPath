# b1229 cloud repair (LAST of this class): finance route tests

> CLOUD FORM (CTO, 2026-12-29). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> CONTINUE the existing branch `feature/cloud-finance-route-tests-20261222` (head `824bcf42e1`): no new branch; push only that branch; no amend,
> rebase or force; open no pull request. Call no MCP tool. Do not merge `origin/dev`.

Verdict: `git show origin/feature/cloud-verify-b1229-recheck-finance-route-tests-824bcf:docs/evidence/cloud-verify-b1229-recheck-finance-route-tests-824bcf-report.json`.
Repair its MEDIUM 1 only. The other two MEDIUMs (unmounted controller, gate [72], wire-contract floor) are join-step reds: leave them.

THE RULE: every grant in those tests is written by the product's own chain: the capability grants through
`POST access/schools/:organizationId/capabilities`, called as the person who may issue them (admitted the same way, back to the administrator
invitation chain), never by `grantCapability`, `seedGrant` or a direct insert; ids from the real answers; no guard overridden. It is the same
six-point bar as the proof pieces, word for word:

1. the test goes through the REAL route (HTTP against the real application or the item's real module graph, the way the model test below builds it);
2. NO guard is overridden or stubbed: not SupabaseGuard, not RolesGuard, none; the caller is admitted by a STORED holder on the real guard chain;
3. the capability ids come from the real GET /me/capabilities answer (staging adapter), never typed by hand;
4. the admitting grant is WRITTEN BY THE PRODUCT'S OWN CHAIN: operator bootstrap (the CLI's --principal is its install-time input), administrator invitation, acceptance, and, where the role needs it, the school administrator's own grant or nomination flow through its real routes. `seedGrant`, a direct insert of a grant row, or a role label is exactly what the auditor refuses;
5. the way in exists (the audit row says whether the menu or screen entry is there: if it says no, report it, do not build it);
6. no hand-typed id anywhere on the path: every id is taken from a previous real answer.

Before your final line grep your own test files for `grantCapability(`, `seedGrant(`, `overrideGuard(` and `.overrideProvider(` and report zero
hits, or name each one with why it is not an admission. If the chain cannot write a grant the test needs, stop and say which and why.
Append to the branch's builder report. Your final message is one line starting with DONE or PARTIAL.
