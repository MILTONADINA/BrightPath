# b86 cloud verdict: the staging release root generator, release-authority tooling (wanted now; a stack depends on it)

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `fix/staging-root-list-a-20261223`, NOT the base the rules file names. `git rev-parse HEAD` must print `9763be4a69` (short form); otherwise stop and
> report. Deliver ONE new branch `feature/cloud-verify-staging-root-20261222` cut from that head, holding ONLY
> `docs/evidence/cloud-verify-staging-root-report.json`; push only that branch; open no pull request and comment on none; merge nothing.
> Call no MCP tool.

You are an independent, READ-ONLY verifier.

WHY: staging stack B's release root expires 12-27 3:34 PM CST and the backend will not start on an expired root; the repo generator accepted
only 22 hand-listed requirement ids while stack B runs on 57, so a regenerated root would have lost 42. CHANGE: one token `LIST_A` in
`deploy/selfhost/staging/gen-staging-release-root.mjs`, imported from `backend/src/auth/role-grants/first-school-role.catalogue.ts`; one usage line
in the `.sh`. THE CTO'S RULINGS, judge against them (BM-123): a regenerated staging root admits what stack B admits today, plus
`BP-ENROLMENT-BATCH-001`, minus `BP-PRIVACY-RIGHTS-001` (the loader drops it today); `BP-GUARDIAN-LINK-001` and `BP-PAYER-LINK-001` stay explicit
tokens although the identity register marks the payer link `LIST_C_DISABLED`; "APPLIES for every cell" stays staging only. Tests: a walked-57
expectation fixture (never a generator input) with exactly those two differences; `--verify`; a repo-contract jest: the real loader accepts the
output, refuses the same root in a release-restricted runtime, no requirement whose every catalogue entry is deny-only.

JUDGE HARDEST, each with its own line in `criteria`, with file and line:
1. Can this change, or the `LIST_A` token, affect ANY non-staging path (hosted release root scripts, the practice generator, the loader, a
   release-restricted runtime)? It must not.
2. The test makes its own throwaway key and reads no stack's key, env or secrets file. Never read a key or an env file yourself.
3. The generator still refuses an unknown token.
4. Nothing under `docs/product`, no register, profile or receipt is touched.
5. The token expands to exactly the ruled set (walk it; show the two differences).
Nobody runs it on a stack before your line.

Report `verdict` (ACCEPT or FIX), `head`, `criteria`, `findings` (only HIGH or CRITICAL, money being wrong, a tenant or school
boundary, or a sign-in or permission bypass), `follow_ups`, `not_done`. A HIGH finding: commit and push the report at once, then go on. Your
final message is one line starting with the verdict.
