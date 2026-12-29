# b1229 cloud repair r5: the row 17 signing packet (ledger BM-190), signing gate

> CLOUD FORM (CTO, 2026-12-29). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> CONTINUE the existing branch `feature/owner-cells-row17-packet-r3-20261223` (head `28e00593f4`): no new branch; push only that branch; no amend,
> rebase or force; open no pull request. Merge current `origin/dev` as a plain merge first. Call no MCP tool.

The verdict to repair (FIX, two HIGH): `git show origin/feature/cloud-verify-b1229-owner-cells-r4-28e005:docs/evidence/cloud-verify-b1229-owner-cells-r4-28e005-report.json`.
The earlier rules of `lead-b1229-repair-owner-cells-r4.md` stay. CTO RULE, which replaces anything older:
- THE ROOT OF TRUST is the owner's own allowed-signers file, passed at run time.
- The pinned fingerprint and ALL gate code, patches and helpers are read from a dev commit fetched FRESH from the canonical remote URL into a
  temporary ref at run time (never a local ref); the anchor commit is printed; anything not reachable from that fetched head is refused.
- TESTS, red first: a clone whose local `origin/dev` was moved: refused; a patch that exists only on the signing branch: refused.

HARD RULES: no agent writes any file under `docs/product/receipts`, the requirement register or a release profile; drafts and patches live only in
the packet folder. Read no private key and no `.ssh` file: tests use throwaway keys in a temp folder. Never ask for a passphrase.
Report `docs/evidence/owner-cells-packet-20261223/repair-r5-report.json`: `verdict` (DONE or PARTIAL), `spec_map`, `commits`, `join_steps`,
`owner_questions`, `not_done`. Your final message is one line starting with the verdict.
