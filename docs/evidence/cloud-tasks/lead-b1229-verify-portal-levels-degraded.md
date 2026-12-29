# b1229 cloud re-check: portal levels and subject stale rows

> CLOUD FORM (CTO, 2026-12-29). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `fix/portal-levels-degraded-20261223`, NOT the base the rules file names. `git rev-parse HEAD` must print `e2c9067a1f` (dev
> `663dc5a435` merged); otherwise stop and report. Deliver ONE new branch `feature/cloud-verify-portal-levels-degraded-r3-20261222` cut from that
> head, holding ONLY `docs/evidence/cloud-verify-portal-levels-degraded-r3-report.json`; push only that branch; open no pull request; merge
> nothing. Call no MCP tool.

You are an independent, READ-ONLY verifier. The earlier verdict (branch `feature/cloud-verify-portal-stale-rows-20261222`) was FIX: (a) the empty
state "No subjects yet." showed after a failed read; (b) no re-read after a confirmed supersede.

CHANGED, as stated: both screens state an empty list only from a current read that is not being asked again (Subjects used `isSuccess` alone); a
confirmed supersede reads the list again on both screens and the page keeps the confirmation (a new optional `onConfirmed` on the shared
`VersionTransitionAction`: the dialog unmounts with the superseded row); one FR-006 sentence in feature-24 (PROVISIONAL; ledger BM-141, BM-157).
Tests: new `LocalePolicy.empty-and-supersede-reread.test.tsx`, red 5 of 6 before the code, 6 of 6 after; related portal files pass; typecheck 0.

JUDGE, each with its own line in `criteria`, with file and line:
1. Is an empty list ever shown from a stale or failed read on either screen now? Try: failed first read; failed refetch after success; offline.
2. Does the shared `VersionTransitionAction` change alter any OTHER screen that uses it?
3. The gap the builder names: if the re-read after an UNCONFIRMED create fails, the create form and its "could not confirm" warning unmount
   until "Reload the list" succeeds. Is that a regression against the write-outcome rule (5xx or lost answer = "could not confirm" plus a
   re-read), and how bad?
Run the new test file and the related portal specs, and the portal typecheck.

Report `verdict` (ACCEPT or FIX), `head`, `criteria`, `findings` (HIGH or CRITICAL only, plus the answer to 3 with its severity), `follow_ups`,
`not_done`. Your final message is one line starting with the verdict.
