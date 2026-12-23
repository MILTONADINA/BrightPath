# b86 cloud re-check (TOP PRIORITY): approver grants, the one open HIGH

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/approver-grants-20261222`, NOT the base the rules file names. `git rev-parse HEAD` must print `4ce73e42f1c188999befc92cca6e4482f5978c8c`; otherwise stop and report.
> Deliver ONE new branch `feature/cloud-verify-approver-grants-r4-fix2-recheck-20261222` cut from that head, holding ONLY `docs/evidence/cloud-verify-approver-grants-r4-fix2-recheck-report.json`; push only that branch; open no pull
> request; merge nothing. Nothing is admitted, enabled or activated. Call no MCP tool.

You are an independent, READ-ONLY verifier of sign-in and permission code. You wrote none of this work: try to break it.
Change no product file; a file mutated in place for a proof is restored exactly, and `git status --porcelain` shows only
your report. Every wave merges behind this piece.

The earlier verdict: `origin/feature/cloud-verify-approver-grants-r4-fix1-recheck-20261222`,
`docs/evidence/cloud-verify-approver-grants-r4-fix1-recheck-report.json` (head `08cd77d90c`, FIX with one HIGH). This is a
LIMITED re-check. The repair is one commit, `4ce73e42f1`; the builder's report is
`docs/evidence/approver-grants-r4-fix2-report.json` on the base branch.

## The fixed list, each with its own line in `criteria`

1. THE HIGH: a school id written in capitals skipped the duty check in `writeRoleGrant`
   (`backend/src/auth/principal-grant-issue.helper.ts:41`, called from `role-grants/role-grant-issue.helper.ts:105`) and
   took the school lock under a different key. The fix brings every tenant, school and person id to one canonical form where
   each writer starts. Break it yourself: for EVERY writer and EVERY id it takes, in upper, mixed and lower case, the duty
   check runs and the lock key is the same. The builder's table test has 123 rows and its real-PostgreSQL two-connection
   proof 11: run them, then try what they leave out.
2. The same class the builder says it also closed: the own-grant check at issue, reinstate and narrow, and a second
   identical grant through `grantKey` with a capital person id.
3. One behaviour change to judge: a retry of an issue stored earlier with capital ids now answers intent-reused. Say what
   it can break and whether any stored row or caller can reach it; a second grant or a wrong grant through it would block.
4. Regression: the changed specs, and the ratchets behind gates [36], [43], [44] of `scripts/ci-local-gates.sh`; each
   command's last line.

NOT in scope: the mount of the nomination routes (a later head, with its own first verification).

ACCEPT means the HIGH is closed and there is no new blocking finding: a new finding blocks only if money is wrong, a tenant
or school boundary is crossed, or sign-in or permissions are bypassed; the rest go under `follow_ups`.

## Verdict

Commit the report with `verdict` (ACCEPT or FIX), `head`, `criteria` (command and last line), `findings` (only what blocks),
`follow_ups`, `not_done`. Your final message starts with the verdict line.
