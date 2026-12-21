# B81 last-journey fixes — bounded local evidence

Status: BLOCKED on the local synthetic student quota, not code-converged or
release-approved. Branch: `feature/b81-batch-20261218`; base `bd7d0a5aae`.
No backend admission, authorization, rate counter, quota, migration or baseline
was changed. The final journey run still has two failures; neither is a pass.

## Authority and implementation

- FIRST_SCHOOL_PORTAL_V1 section 3.A rows 10–12 name invitation issue, accept
  and revoke. Feature-96 FR-009 describes recovery as revoke plus issue; it
  does not admit the independent atomic replacement endpoint. The explicit
  catalogue entry in `backend/src/identity/identity-requirement-gate.ts:147`
  classifies `BP-INVITATION-REISSUE-001` as `fullScope()` (the constructor at
  lines 115–121 is `FULL_SCOPE_PROPOSAL_UNAPPROVED` / `NOT_LISTED_DISABLED`).
  INV-SEC-221 in PLATFORM_INVARIANTS_SPEC explicitly says reissue is not list A and requires independent
  admission. The browser case now declares expected-DISABLED, asserts HTTP 404
  and `RELEASE.OPERATION.DISABLED`, the unavailable notice and no replacement
  link. Revoke is no longer blocked by a failed predecessor's serial group.
  Enabled reissue's existing product tests remain separate and passed below.
- The BFF helper still rederives CSRF after possible session rotations. A 429
  status read waits the complete numeric Retry-After on the same session,
  bounded to three rereads; it never retries a mutation or reauthenticates to
  get around the limit. The existing shell/sign-in pacing accepts the actual
  60-second long-tier window instead of refusing legitimate 28–60 second
  waits at its previous 15-second harness cap. Non-429 and unobserved failures
  still refuse recovery, waits above 60 seconds still fail, and all existing
  pacing assertions remain with boundary inputs updated to the new wait cap.
  The dense enrolment journey waits a full long-tier window before its new
  document's initial status read. Its work budget includes those read waits.
- `portalBff` no longer uses `validateStatus: true` to route exceptions through
  the production client's success unwrapping. Canonical failures include
  `success:false,data:null,error`; success unwrapping discarded the refusal
  body. The helper now returns only the rejected HTTP response's status/body,
  never the Axios error/config. Chromium regressions cover the real client
  with 403 elevation, 429 and 401 envelopes. The unchanged-state role-boundary
  assertions themselves were not relaxed.
- Authentication fixture budget is 360 seconds for landing, an unspent factor
  window, challenge/shell and up to three full long-tier waits. More
  importantly, diagnostic body reads have a five-second deadline: an aborted
  SPA read must not hold `observeSignIn.stop()` / fixture setup indefinitely.
  Reauth diagnostics print only the public code/message, or explicitly report
  an unavailable/cancelled body; subject IDs are normalized in endpoint logs.
- An interrupted operator issue can strand the dedicated synthetic grantee's
  grant, producing `409 ACCESS.GRANT.DUPLICATE` on subsequent runs. A read-only
  stack-B-only fixture census identifies only that seeded recipient's grant
  from the seeded operator. A beforeAll hook revokes it through the real
  portal/password/TOTP ceremony and checks a read-back of zero live grants.
  This runs in a separate browser context, so its elevation cannot satisfy the
  issue journey's unchanged wrong-code refusal and fresh-step-up assertions.
  There is no SQL authority write or principal reseeding.

## Operator run comparison

`run-213334.log:111–112` reached `stage=shell-ready` and passed operator issue;
its revoke also passed. `run-213936.log:96` likewise reached shell-ready, but
line 204 reports `Fixture "operatorPage" timeout of 75000ms exceeded during
setup.` Increasing the timeout alone reproduced the problem in this session:
`run-215234.log:120` reached shell-ready, and line 165 reports the same fixture
setup failure at 180000 ms. The fixture's final diagnostic drain was awaiting
unfinished response bodies, not waiting for another successful password or
factor ceremony. The bounded-body regression reproduces the non-finishing
body and verifies it cannot hold setup open.

The earlier reauth 403 had no recorded body, so no old response code is
invented. This session captured a completed response in run-215902:

    [sign-in-reauth] principal=operator status=403 body={"code":"MFA_REQUIRED","message":"Your school requires two-step sign-in. Enter a code from your authenticator app to continue."}

It was followed by the real successful MFA challenge and shell landing. Other
cancelled reauth bodies are honestly reported as unavailable. In the final
run, operator issue and revoke both passed, including wrong-code refusal and
the second revoke's already-revoked refusal.

## Sanctioned runs

Every invocation used mem-guard first and the sanctioned target with
`BP_PORTAL_CLONE="$PWD" nice -n 10 bash
"$HOME/Projects/BrightPath-runtime/staging-b/bin/run-journey-b.sh"
e2e/list-a-learners.spec.ts e2e/list-a-operator.spec.ts`.
The wrapper uses one Playwright worker and exits zero even on failed journeys.
Counts below come from the Playwright summaries, not the wrapper status.
Logs are under `$HOME/Projects/BrightPath-runtime/evidence/staging-b-20261127/`.

| Run log | Selected | Passed | Failed | Did not run | Skipped |
| --- | ---: | ---: | ---: | ---: | ---: |
| run-215234.log | 21 | 19 | 2 | 0 | 0 |
| run-215902.log | 21 | 17 | 3 | 1 | 0 |
| run-220603.log | 21 | 18 | 2 | 1 | 0 |
| run-221147.log (final) | 21 | 19 | 2 | 0 | 0 |

The first three required executions exposed further harness interactions; a
fourth exercised the corrected independent cleanup session and full-window
pacing. Source changed between diagnostic runs; these are not three passing
runs on one final tree.

- 215234: the new disabled case expected an alert instead of the actual
  unavailable status notice; operator revoke setup hung draining diagnostics.
  Enrolment replay and unchanged-state platform denial passed in this run.
- 215902: shell/sign-in reads reported 60/28-second throttles above the old
  harness cap; operator issue hit the stranded grant's duplicate refusal.
- 220603: status reads returned 429 during the next document and navigation
  reached sign-in; operator cleanup worked, but its reused purpose elevation
  meant the issue journey correctly did not open a second step-up dialog.
- 221147: disabled invitation plus independent revoke, unchanged-state platform
  boundary, operator issue and operator revoke passed. The only failed tests
  are single learner onboarding and enrolment creation, both at the endpoint
  and response below. No selected successor was skipped or left unrun.

`scripts/b81-last-journey-evidence.py --trace-denials <log> ...` reconstructs
complete counts and closed-code, identifier-normalized HTTP refusal evidence;
it refuses missing, duplicated or incomplete result summaries. Its four unit
fixtures pass and are not staging results.

## Remaining blocker — exact endpoint and response

Both final failures call:

    POST /api/v1/schools/:id/learner-onboarding
    HTTP 403
    code=QUOTA.STUDENTS_LIMIT
    message=Student limit reached

The final trace resources contain that response twice, once per failed
journey. Onboarding retains its created-record/read-back assertions and
enrolment retains its HTTP-200, CREATED, exact membership and consumed
prerequisite assertions. No quota was raised, record deleted or guard bypassed.
Further journey execution stopped at this out-of-scope fixture-capacity
prerequisite. Final-tree enrolment end-to-end success is NOT PROVEN.
The owner must authorize how to provide quota-valid synthetic capacity before
these two positive journeys can be rerun. The missing E2E_OPS_SIGNAL_JOURNEY
remains undeclared as before; it is not among the 21 selected tests.

## Verification performed in this session

Heavy commands used mem-guard and `nice -n 10`; Jest/Vitest used
`--maxWorkers=3`, and Node migration suites used `--test-concurrency=1`.

- G3.4 section, explicit academic/finance/identity-platform PGlite paths:
  `node --test --test-concurrency=1 --test-reporter=tap
  supabase/migrations/tests/preflight_g3_4_academic.test.mjs
  supabase/migrations/tests/preflight_g3_4_finance.test.mjs
  supabase/migrations/tests/preflight_g3_4_identity_platform.test.mjs`:
  310 passed, zero failures/skips/cancellations, exit 0.
- `node scripts/run-preflight-g3-4-postgres.mjs`: exit 0;
  `PG_RLS_DOMAIN_PASS domain=academic tables=58 tests=59 exit=0`,
  `PG_RLS_DOMAIN_PASS domain=finance tables=45 tests=46 exit=0`,
  `PG_RLS_DOMAIN_PASS domain=identity-platform tables=204 tests=205 exit=0`,
  `PG_RLS_PASS domains=3 tables=307 tests=310 exit=0`. Owned containers were
  cleaned up by the runner; the shared Supabase stack was not reset.
  Raw logs (gitignored) are `docs/audit/B81_LAST_JOURNEY_G34_{PGLITE,POSTGRES}_1220.log`.
- `node --test --test-concurrency=1 scripts/preflight-g3-4-postgres.test.mjs`:
  5 passed, exit 0. `node scripts/lib/preflight-g3-4-census.mjs --check`:
  operations=169, tables=307, files=2, exit 0. No pin change.
- `npm --prefix backend run lint:ci`: exit 0.
- Backend Jest named `identity-invitation-reissue-admission.spec.ts` and
  `identity-invitation-reissue.spec.ts`: 2 suites / 34 tests passed, exit 0.
  No backend module was changed; this is diagnostic, not canonical coverage.
- Portal Vitest named `useInviteStaff.reissue.test.tsx`,
  `InviteStaffForm.reissue.test.tsx`, `PlatformGrantsPage.test.tsx`:
  3 files / 15 tests passed, exit 0.
- Portal `tsx --test --test-concurrency=1` named `bff-status-pacing.check.ts`,
  `role-boundary-evidence.check.ts`, `sign-in-evidence.check.ts`,
  `harness.check.ts`, `sign-in-diagnostics.check.ts`, `throttle-pacing.check.ts`,
  `operator-grant-fixture.check.ts`: 64 passed, no failures/skips/cancellations,
  exit 0. Offline Playwright listing uses the low-entropy
  `VITE_SUPABASE_PUBLISHABLE_KEY=test-key-1` fixture and makes no network call.
  An initial harness execution without that variable failed prerequisite
  resolution; it was rerun with the documented fixture, not called a pass.
- `tsc --noEmit -p tsconfig.e2e.json`: exit 0. Explicit E2E ESLint with
  `-c e2e/eslint.roles.config.mjs --max-warnings=0` on every changed TS file:
  exit 0. The root portal ESLint exclusion is not used as evidence.

This is local diagnostic evidence, not canonical backend coverage, graph
admission, code convergence, release approval or live-production evidence.
