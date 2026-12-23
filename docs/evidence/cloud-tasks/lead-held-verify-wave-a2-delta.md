# b86 cloud delta verdict: wave a2, pull request 999, after the admitting-case FIX (wanted now)

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base: pull request 999's head `bfafc9d993dd60885bd92701acce507cf8a30114` (`git fetch origin pull/999/head`, `git switch --detach bfafc9d993`;
> if the head moved, stop and report). The delta is from `95bd2d8cc8`. Deliver ONE new branch `feature/cloud-verify-wave-a2-delta-20261222` cut from
> that head, holding ONLY `docs/evidence/cloud-verify-wave-a2-delta-report.json`; push only that branch; open no pull request; merge nothing.
> Call no MCP tool.

You are an independent, READ-ONLY verifier. The FIX on `95bd2d8cc8` was the admitting case only
(`origin/feature/cloud-verify-wave-a2-content-20261222:docs/evidence/cloud-verify-wave-a2-content-report.json`).

Each with its own line in `criteria`, with file and line:
1. JUDGE FIRST, the one permission change beyond naming and regeneration: `backend/src/locale-policy/locale-policy-admission.guard.ts` about line 40
   now REFUSES the ten operation ids whose routes are unmounted (list: `locale-policy-operations.catalogue.ts` about line 201): deny-only: without it
   ADM-1 is red (it admitted three variant operations outside restricted runtimes); the builder says it was red on `95bd2d8cc8` too and its
   name-filtered runs missed it. Confirm it ONLY denies, and that nothing mounted is among the ten.
2. THE FIX: the admitting cases go through the real route (`common/tenancy/G3.3.wave-a2-routes.http.spec.ts`, 6 passed): a signed token so the global
   guards see a person (an expired subscription answers 402), the holder with `access_grants` rows only, the search index stubbed and the store in
   memory. PER ROW: `university.programme.publish` 201; `analytics.participation_definition.draft` 201; `.publish` 201; `.draft_list` 200;
   `.version_list` 200: each by a named approver nomination plus a live staff role grant, each 403 with either removed. NOT admitted, stated:
   `university.programme.draft`, `.draft_list`, `.list` (no stored source; their rows call the controller with a test source): they count for nothing.
   Limit stated: under `NODE_ENV=test` the release guards only report; all eight entries cite ids on no release list. Is each claim true?
3. The merge resolutions since `95bd2d8cc8` compose both sides (the G3.3 scope census, separation of duty, first-half, FR-007, entries, `app.module`).
   The pins (G5.5 3254 and 182, G3.4 tables 334) and the three list entries (BM-158) get a Mac verifier's rule 1 look: do not judge them.
tsc 0; related 172 suites, 2927 passed; repo-contract 8 suites, 109. One red named as dev's own: `common/validation/api-dto-errors-fr-002.spec.ts`
on two repo-contract tests identical to dev. Run the route spec, ADM-1 and the G3.3 censuses; `[36]` `[43]` `[44]`.

Report `verdict` (ACCEPT or FIX), `head`, `criteria`, `findings` (only HIGH or CRITICAL, a tenant or school boundary, or a sign-in or permission
bypass), `follow_ups`, `not_done`. A HIGH finding: commit and push the report at once, then go on. Your final message is one line starting with the
verdict.
