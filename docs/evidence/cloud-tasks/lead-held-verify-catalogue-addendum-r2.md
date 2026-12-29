# b86 cloud re-check: catalogue addendum, the step-up lookup (first in line)

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/school-capability-catalogue-addendum-20261223`, NOT the base the rules file names. `git rev-parse HEAD` must print
> `c66d7a335c` (short form); otherwise stop and report. Deliver ONE new branch `feature/cloud-verify-catalogue-addendum-r2-20261222` cut from that
> head, holding ONLY `docs/evidence/cloud-verify-catalogue-addendum-r2-report.json`; push only that branch; open no pull request and comment on none;
> merge nothing. Call no MCP tool.

You are an independent, READ-ONLY verifier. One commit on `b5d1c2e136`, answering the FIX HIGH on `da5f9caf5b`
(`origin/feature/cloud-verify-catalogue-addendum-20261222:docs/evidence/cloud-verify-catalogue-addendum-report.json`: `bindStepUp` looked the
elevation up by the provider session id while a browser step-up is stored under the web session id). AS STATED: FIX: ONE function,
`resolveCeremonyContext` (`ceremony-context.helper.ts`): writer `auth/web-ceremonies/elevation-ceremony.controller.ts:82`; reader for `bindStepUp`
`school-capability-grants.service.ts:54`; `RecentReauthGuard` already used it (`purpose-elevation.helper.ts:148`). RED FIRST on the real chain with
the two ids DIFFERENT (`school-capability-grants.step-up.repo-contract.test.ts`): 403 `CAPABILITY_GRANT_SECOND_FACTOR_REQUIRED`; now 6 of 6: issue
and withdraw 2xx; second school 403; no step-up 403; another session's step-up 403; expired 403; native 403. Mutation (provider id put back): 30
route cases and the 2 G3.3 capability rows fail. SWEEP of every reader of `session_elevations`: all take the id from `resolveCeremonyContext` or
`bffSessionIdOf`; none reads by the provider id for a browser session. Ruled: a native (Bearer) session stays REFUSED on these two routes
(FR-086). Citations corrected; FR-088 forbids binding `tertiary.office.policy.record` until confirmed per school. Route tests 50 of 50; tenancy and
capability specs 319 of 319. ADMITTING CASES: real route, `access_grants` only (guards in order: `BffRequestIntakeGuard`, `SupabaseGuard` as the
only stub, `ApproverPathSchoolGuard`, `RecentReauthGuard`, then the service); app-wide release guards not registered; list entries added: none.

JUDGE, each with its own line in `criteria`, with file and line: both routes admit a real browser step-up where the two ids differ; the step-up
is still bound to user, session, purpose, school and expiry (try another user's, another session's, another school's, a consumed or revoked one,
a replay); the sweep claim (name every reader of `session_elevations`); a native session cannot get through even with a fresh password re-auth
proof; the mutation; the citation changes. Run the route and step-up tests, `tsc`, `[36]` `[43]` `[44]`.

CORRECTIONS the builder sent after the text above (they win over it). Give each its own line in `criteria`:
1. The sweep of `session_elevations` also covers four `updateMany` sites; find them and judge them with the readers.
2. `session_reauth_proofs` is written and read under the provider id and was NOT traced. Trace it.
3. The citation `lms.quiz.accommodation.record` 70:69 is wrong; it stays 71:133. The fix rides addendum 2: check that it is so, and do
   not report it as a new finding.
4. The test's identity stub has no `assure()`, so the cookie-rotating step-up branch is not walked. Read that branch and judge it.

Report `verdict` (ACCEPT or FIX), `head`, `criteria`, `findings` (only HIGH or CRITICAL, money being wrong, a tenant or school boundary, or a
sign-in or permission bypass, or a route that refuses every legitimate caller), `follow_ups`, `not_done`. A HIGH finding: commit and push the report
at once, then go on. Your final message is one line starting with the verdict.
