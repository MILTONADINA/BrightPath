# b86 cloud verdict: the Class Levels screen on a degraded network, new head (wanted now)

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base: `branch fix/portal-levels-degraded-20261223`, NOT the base the rules file names. `git rev-parse HEAD` must print `150d18b068` (short form); otherwise stop and report.
> Deliver ONE new branch `feature/cloud-verify-portal-levels-degraded-r2-20261222` cut from that head, holding ONLY
> `docs/evidence/cloud-verify-portal-levels-degraded-r2-report.json`; push only that branch; open no pull request and comment on none; merge nothing.
> Call no MCP tool.

You are an independent, READ-ONLY verifier.

It CONTAINS the subject screen head `afba8b4b7c` by merge (judged by another session): for levels read ONLY what is not in `afba8b4b7c`
(`git log --oneline origin/fix/portal-subject-degraded-20261223..150d18b068` and the diff of those commits).
Claimed: a re-read on reconnect; three states for the in-force read; a read in flight across a reconnect, or across leaving and returning, is asked
again (2 cases red first); the shared rule in `degradedRules.ts` with `useLevelReads.ts`. Level save writes are as on dev: a 500 stays a FAILURE,
pinned by an FR-006 test (the subject screen shows a 5xx as indeterminate; the CTO ruled the two are not made to agree here: BM-141). vitest
related: 22 files, 193 tests; portal type check 0.
Each with its own line in `criteria`: no in-force claim from data asked in an earlier online period; a stale row is never actionable;
`BP-ACADEMIC-LEVEL-001.AC-005.degraded.test.tsx` covers what the level requirement's AC-005 asks. Run the locale screen tests and the portal type
check.

Report `verdict` (ACCEPT or FIX), `head`, `criteria`, `findings` (only HIGH or CRITICAL, money being wrong, a tenant or school
boundary, or a sign-in or permission bypass), `follow_ups`, `not_done`. A HIGH finding: commit and push the report at once, then go on. Your
final message is one line starting with the verdict.
