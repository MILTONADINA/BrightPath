# Local staging journeys, fifth recorded run, on dev f75ac4bce6 plus batch 13 (2026-11-27)

Local Docker staging only (compose project `bp-v1-20261120`), synthetic seed only. No hosted Supabase, Vercel or
provider was touched. This is local journey evidence. It does not show release readiness or anything live.

What ran: the portal and journey specs of branch `feature/journeys-list-a-20261127` (clone
`~/Projects/BrightPath-runtime/work/w-journeys-list-a-1127`). That branch is dev f75ac4bce6 merged in (bd763bd97e),
then `feature/batch13-journeys-run4-20261127` merged in (81f7b374c1, carrying dcfd778bd7, the `/identity/accept`
public-route fix), then this job's commits. The backend was rebuilt from f75ac4bce6. Run 4 is
`docs/evidence/staging-journeys-20261127-run4.md`.

**Commit under test (final runs): 5fe0288067** (portal build `dirty files: 0`). Earlier runs are listed with their
own build commit, read from the first line of each `build-<id>.log`.

## Staging commit and rebuild

- Staging tree `~/Projects/BrightPath-runtime/work/staging-20261123`: `git merge --ff-only f75ac4bce6` from
  115999edb9. That was the only git change in the staging tree. f75ac4bce6 is "Merge pull request #811 from
  MILTONADINA/feature/batch12-gates-73-91-50-20261127".
- Migrations: `git diff --diff-filter=A 115999edb9..f75ac4bce6 -- supabase/migrations/*.sql` lists eight new files:
  `20261126235000_scoped_access_path_indexes`, `20261127010000_history_append_only_guards`,
  `20261127010050_gate73_guarded_history_grade_appeals_publications`,
  `20261127010100_gate73_guarded_history_payouts_provider_callbacks`,
  `20261127010200_gate73_guarded_history_webhook_outbox`,
  `20261127010300_gate73_research_results_survive_project_delete`, `20261127020000_gate73_history_no_truncate_guards`,
  `20261127020100_gate73_native_offline_intent_receipts_guarded_history`. They were applied by hand with
  `psql -v ON_ERROR_STOP=1` in the db container, **not in filename order and not all as the same role**: files 3, 4,
  5, 7 and 8 applied as `postgres`; files 1, 2 and 6 failed as `postgres` with "must be owner of table" (each failure
  rolled back: the index or trigger it creates was checked absent), and were then applied as `supabase_admin` (the
  table owner). The eight files touch independent objects, so the order does not change the result, but this is not
  a replay of the migration chain.
- 287 already-applied migrations changed between the two commits; `git diff -U0` shows only comment lines changed
  (gate 73 review declarations; 0 non-comment changed lines), so nothing was re-applied.
- Backend: rebuilt (`docker compose ... up -d --build backend`, staging env file sourced in bash, never printed),
  container healthy, `GET https://bp-staging.localhost:18443/api/v1/health` (staging CA, TLS verified) answered 200.
- Seed: `BP_SEED_RESUME=grants E2E_SIGN_SYNTHETIC_ASSESSMENT_POLICY=true node seed/e2e-principals.mjs`, run from a
  **scratch mirror of the clone's `deploy/selfhost/seed` files** (plus the staging CA) with `BP_DB_CONTAINER`,
  `BP_BACKEND_CONTAINER`, `BP_SEED_CREDENTIALS` and `BP_E2E_FIXTURES` pointing at the staging tree: `seed rc=0`. The
  mirror was used because the P7 seed change (kind 45) is on this branch, not in the staging tree.
- P7 seed, second application: 24 `INSERT 0 0` and 2 `UPDATE 0`, no `ERROR`: it changed nothing.
- `deploy/selfhost/docker-compose.release-local.yml` was not edited or committed (SHA-1 prefix `9b1017de61c1`).

### Runner

`run-listA-dev-v2.sh` as in run 4, with `BP_PORTAL_CLONE` set to the clone and `COMPOSE_PROJECT_NAME=bp-v1-20261120`.
One spec file at a time, one worker. Logs: `~/Projects/BrightPath-runtime/evidence/listA-20261123/run-<id>.log`.
Starts were spaced at least 240 s apart except run-180002 (session file), which started 115 s after run-175807;
the two files sign in different identities (teacher; administrator and step-up), and no throttle answer appears in
either log.

## Results table (final run per file)

| Spec file | Run log | Build | Passed | Failed | Skipped |
|---|---|---|---|---|---|
| e2e/list-a-recovery-acceptance.spec.ts | run-181627.log (also run-175807, run-180817: same result) | 5fe0288067 | 2 | 0 | 1 |
| e2e/list-a-session.spec.ts | run-180002.log | 690ac03b32 | 3 | 0 | 0 |
| e2e/list-a-learners.spec.ts | run-180412.log | 5fe0288067 | 12 | 0 | 0 |
| e2e/list-a-attendance.spec.ts | run-181222.log | 5fe0288067 | 6 | 0 | 0 |
| Total | | | 23 | 0 | 1 |

The one skip is `NOT_PROVEN: OQ-96-MASK the masked invitation address on the accept screen is undecided`, a
`test.fixme` that came from dev (not added by this job); OQ-96-MASK is an open owner question.

`list-a-learners` printed `NOT VERIFIED: list A journey "withdrawal" was not declared; missing:
E2E_WITHDRAW_ENROLMENT_ID` (row 22, not one of the 16; the seed writes no withdrawal enrolment).

Not run in this record: `list-a-platform.spec.ts` (rows 1, 3) and the other list A files. Rows 1 and 3 keep their
run-093143 citations; nothing on this branch changes them.

Docker Desktop was restarted by the CTO at 18:25:25 CST (both stacks healthy again by 18:26:26). Every run in this
record finished before that (the last, run-181627, started 18:16:27 and took 1.4 min), so none is affected.

### Invitation acceptance: three consecutive passes

run-175807, run-180817 and run-181627 each passed the invitation journey and the recovery journey. Each pass reached
the last step of the invitation journey (the `[observe]` line it prints after the administrator grant-list read-back
is in all three logs), so none left early on the tenant MFA branch. From run-180817 every NOT_PROVEN branch of the
file is also printed; runs 180817 and 181627 print only the OQ-96-MASK line, so the recovery journey took its full
path (cookie contract asserted after the new password signed in). run-175807 predates that print (build 39e0e0146e),
so for its recovery pass the MFA branch is not ruled out by the log.

What proves the race itself is the unit tests (below), not the passes: with the fix the client sends no refresh
during the rebind sign-in, so a staging pass shows only that the journey now completes.

## Passing tests newly passing for the 16 rows (exact titles)

- run-175807 / run-180817 / run-181627, `e2e/list-a-recovery-acceptance.spec.ts:84`: `BP-INVITATION-ISSUE-001 and
  BP-INVITATION-ACCEPT-001: an invited teacher opens the mailed setup link, sets a password, is accepted, lands signed
  in and holds one teacher grant at the school, read back on the administrator grant list`
- same runs, `e2e/list-a-recovery-acceptance.spec.ts:214` (211 in run-175807): `BP-IDENTITY-RECOVERY-001: the
  invitee requests a reset from the sign-in page, sets a new password from the mailed link and signs in with it; the
  spent link and the old password are refused`
- run-180002, `e2e/list-a-session.spec.ts:100`: `BP-IDENTITY-PASSWORD-001: an unknown address and a wrong password get
  the same identity-opaque refusal and no session; the teacher password then signs in through the BFF only`
- run-180002, `e2e/list-a-session.spec.ts:128`: `BP-SESSION-CREATE-001: the sign-in created one BFF session: an opaque
  Secure HttpOnly __Host- cookie with no Domain, no provider token in the browser or the login answer, and it reads
  back with the teacher role on a protected screen`
- run-180002, `e2e/list-a-session.spec.ts:148`: `BP-SESSION-REFRESH-001: an expired-access 401 on a business read makes
  the portal refresh once through the BFF; the handle rotates, the retried read succeeds, the old handle is refused
  and the teacher stays signed in`. The expired-access 401 is one injected answer of
  `GET /organization/config/detailed`; the refresh, rotation, retry and stale-handle refusal are the real BFF.
- run-180412, `e2e/list-a-academic.ts:180`: `BP-ACADEMIC-COHORT-001: the administrator publishes a cohort at grade
  level G7 with capacity 30 in the published calendar version of the secondary school (no institution-model
  refusal), and after a reload it is listed as version 1`
- run-180412, `e2e/list-a-academic.ts:207`: `BP-ACADEMIC-ASSIGNMENT-001: the administrator assigns the seeded teacher
  to a subject of that published cohort from today, open-ended, and after a reload the assignment is listed as
  version 1`
- run-180412, `e2e/list-a-people.ts:143`: `BP-LEARNER-ONBOARD-001: the administrator checks one typed learner (nothing
  saved), saves it into a published class, and the learner reads back in the student list`

Also passing in these runs (already PROVEN rows, regression): run-180412 `BP-LEARNER-ONBOARD-BATCH-001 /
BP-ENROLMENT-CREATE-001`, `BP-INVITATION-ISSUE-001` (list-a-people.ts:115), `BP-INVITATION-REVOKE-001`,
`BP-SESSION-REVOKE-001 (named principal)`, `BP-ASSESSMENT-POLICY-001`, `BP-ASSESSMENT-DEFINE-001`,
`BP-ACADEMIC-CALENDAR-001`, and the two NOT_PROVEN academic titles (rows 16, 17); run-181222
`BP-ATTENDANCE-POLICY-001`, `BP-ATTENDANCE-SESSION-001 / -CAPTURE-001 / -COMMIT-001`, `BP-ATTENDANCE-PROJECTION-001`,
`BP-ATTENDANCE-CORRECT-001`, `BP-AUDIT-SEARCH-001`, and the NOT_PROVEN row 43 title.

## Invitation acceptance: the run sequence and the causes found

| Run | Build | Invitation result | What it showed |
|---|---|---|---|
| run-171613 | 81f7b374c1 | failed | The invitee was accepted and landed signed in. The failing assertion required a `teacher` role label; Feature 21 FR-019 / OWNER-GRANT-001 Option A yields one scoped grant, so the assertion was a **test defect**. Fixed in 93cf9cabcc (reads `grant_schools`, reads the grant back on `/admin/role-grants`). |
| run-172128 | 93cf9cabcc | failed | Run 4's cause 2 reproduced: after the rebind sign-in, the revoked-session cleanup's logout ended the new session. **Portal product defect**, fixed in 3d35abc682. |
| run-173211 | 3d35abc682 | failed | No logout any more, but the accept form came back empty (signed out). |
| run-173717 | 3d35abc682 + 4 dirty files | failed | **Diagnostic build only** (temporary `[diag]` logging, removed before any commit). Order: the rebind sign-in starts (client epoch 3); a background `GET /users/accessibility` on the pre-tenant cookie answers 401 and asks for a refresh (epoch 4); the refresh answers 401 and the client fences (epoch 5); the sign-in's 200 arrives at epoch 3, is discarded as stale, and the page is left signed out. The terminal 401 carried stamp 1 against generation 2 and was ignored (the 3d35abc682 fix held). **Portal product defect**, fixed in 3b3c82e95b and 94bbba3e13. |
| run-174436 | 3b3c82e95b | **passed** | The recovery journey ran for the first time and failed: `POST /api/v1/auth/web-session/recovery/complete` answered 400 `VALIDATION.FIELD_INVALID` in 3 ms (backend log). **Portal product defect**, fixed in 0406345675. |
| run-175807, run-180817, run-181627 | 39e0e0146e, 5fe0288067, 5fe0288067 | **passed** | Invitation and recovery both pass, three times in a row. |

## Portal product defects found and fixed (all in `apps/portal/src`, each with a unit test)

1. **A terminal 401 from a replaced session ended the new one** (3d35abc682,
   `lib/auth/terminal-unauthorized-handler.ts`). Every request is stamped with the sign-in generation when it is sent
   (`_signInGeneration`, request interceptor). A 401 whose stamp differs from the current generation belongs to a
   session a later sign-in replaced and is ignored. The cleanup (`purgeRevokedSession`) checks the generation again
   after its flush and abandons (no logout, no redirect) if a sign-in started meanwhile. Test:
   `src/tests/lib/api/terminal-unauthorized-stale-session.test.ts`, 6 cases, 3 red before the fix.
   The generation counts **every** sign-in from its start, including failed ones and the step-up re-authentication
   in `lib/auth/reauth.ts`: a request in flight at that moment that then answers 401 is exempt from the purge (it is
   treated as belonging to the replaced session). The next request on the current session is stamped with the new
   generation and purges normally.
2. **A refresh asked for during a sign-in fenced that sign-in** (3b3c82e95b, then 94bbba3e13).
   - New `lib/web-session/sign-in-flight.ts` (`SignInFlight`): counts sign-ins from their start (`generation()`,
     the value the terminal handler stamps) and holds the one in flight.
   - `BffSessionClient.login` is tracked by it (the old body is the private `#login`).
   - `BffSessionClient.refresh()`: while a sign-in is in flight, a refresh does not rotate the handle that sign-in is
     replacing and does not fence; it shares the sign-in's outcome.
   - 94bbba3e13 (review): it shares `refreshed` only when the sign-in succeeded **and** its `principal.userId`
     equals the principal the session held when the refresh was asked (`#lastPrincipalId`); otherwise
     `reauth_required`. The transport replays the refused request on the new cookie, so one person's request is
     never replayed as another's.
   - A refresh with no sign-in in flight rotates and fences exactly as before.
   - Test: `src/tests/auth/bff-session-refresh-during-sign-in.test.ts`, 4 cases (same-principal race, different
     principal, refused sign-in, unchanged fence). Before the fix the held sign-in resolved
     `{ ok: false, reason: 'rejected' }`. Mutation: disabling the share (`if (shared) return shared;` removed)
     turns the two race cases red; restored, 4/4 pass.
3. **Every portal password recovery completion was refused 400** (0406345675). `WebCeremonyLinkCompleteDto.intent_id`
   is `@IsUUID('4')` (`backend/src/auth/web-ceremonies/dto/web-ceremony-link.dto.ts`). `pages/ResetPassword.tsx` and
   `pages/accept-invitation/useAcceptInvitationSubmit.ts` imported `newIntentId` from `lib/api/auth/web-session`,
   which returns `intent:<uuid>`. Both now import the ceremony client's generator
   (`lib/web-session/bff-session-http.ts`, a bare UUID v4). Test: `src/tests/pages/ResetPassword.test.tsx` asserts
   the body `intent_id` is a UUID v4 (red before, green after). The backend is right here; the portal sent a value the
   documented contract refuses. Only recovery was observed failing: in run-174436 `setup/complete` (same DTO) answered
   200 before this fix, so for the invitation setup page the change is alignment with the contract, not an observed
   failure.

Unit and static checks after the last product change: related suites (auth, api, pages, web-session) 201 files,
3489 tests passed; eslint `--max-warnings=0` on the changed files; portal typecheck ratchet PASS;
`npx tsc --noEmit -p apps/portal/tsconfig.e2e.json` exit 0. Full portal vitest run: see "Full unit suite" below.

### Full unit suite

`npx vitest run` in `apps/portal` on 5fe0288067 (the commits after it change only `docs/`): `Test Files  3201 passed
(3201)`, `Tests  27699 passed (27699)`, rc 0. Another job's vitest shards were running on the machine at the same
time; nothing failed or timed out.

## Failures and findings, classified

No failing test in the final runs. Findings:

| Finding | Class | Evidence |
|---|---|---|
| The invitation read-back asserted a role label (run-171613) | test defect (fixed, 93cf9cabcc; the extra "no label" assertion was then dropped in 39e0e0146e as not specified) | FR-019 rules out a role before acceptance, it does not say what acceptance writes. |
| Cleanup logout ended the rebound session (run-172128) | product defect, portal (fixed) | above, defect 1 |
| Refresh during the rebind sign-in fenced it (run-173717) | product defect, portal (fixed) | above, defect 2 |
| Recovery completion 400 (run-174436) | product defect, portal (fixed) | above, defect 3 |
| **A grant-only teacher cannot reach the teacher view** | not specified / needs backend or owner; not fixed | run-175807, run-180817 and run-181627: `[observe] invitee roles=[] teacher-home path=/ heading="BrightPath"`. The accepted invitee holds one current teacher grant, but `GET /auth/roles` returns no role label and `grant_schools` carries school ids only (`backend/src/auth/dto/current-user-roles-response.dto.ts:22`, `string[]`). The portal's route access (`components/RBACRoute.tsx` via `useCapabilities().canAccessRoute`) and home route (`lib/rbac/visibility.ts:94`) are role-label based, so `/teacher/home` redirects to `/`. The portal cannot derive the granted role from that answer; exposing it is a backend change (out of this job's lanes) or an owner decision on how grant-only staff are routed. The invitation journey asserts the grant, not teacher-view access. Not confirmed: that the session was still signed in when `/teacher/home` redirected (the observation prints path and heading only; the grant-list read-back just before it ran in the administrator's context). |
| `withdrawal` journey not declared | seed gap (row 22, not one of the 16) | `NOT VERIFIED ... missing: E2E_WITHDRAW_ENROLMENT_ID` (run-180412) |

## The 16 rows after this run

| # | Operation | Status | Evidence |
|---|---|---|---|
| 1 | BP-TENANT-PROVISION-001 | NOT_PROVEN | no provider subject verifier bound (run-093143; backend/provider) |
| 3 | BP-SAAS-ACTIVATE-001 | NOT_PROVEN | catalogue read needs saas.catalog.manage, no approved offer (run-093143) |
| 4 | BP-PRINCIPAL-BIND-001 | NOT_PROVEN | the only route refuses pending DECISION::BP-PRINCIPAL-BIND-001 / OWNER-IDENTITY-001 (re-read on dev f75ac4bce6) |
| 5 | BP-IDENTITY-PASSWORD-001 | PROVEN | run-180002 |
| 6 | BP-IDENTITY-RECOVERY-001 | PROVEN | run-175807, run-180817, run-181627 |
| 7 | BP-SESSION-CREATE-001 | PROVEN | run-180002 |
| 8 | BP-SESSION-REFRESH-001 | PROVEN | run-180002 (one injected 401) |
| 11 | BP-INVITATION-ACCEPT-001 | PROVEN | run-175807, run-180817, run-181627 (grant proven; teacher-view access is the finding above) |
| 16 | BP-ACADEMIC-LEVEL-001 | NOT_PROVEN | release admission off (run-180412, NOT_PROVEN title passes) |
| 17 | BP-ACADEMIC-SUBJECT-001 | NOT_PROVEN | release admission off (run-180412) |
| 18 | BP-ACADEMIC-COHORT-001 | PROVEN | run-180412 |
| 19 | BP-ACADEMIC-ASSIGNMENT-001 | PROVEN | run-180412 |
| 43 | BP-REPORT-VIEW-001 | NOT_PROVEN | no projection registered (run-181222, retitled in 5fe0288067) |
| 50 | BP-LEARNER-ONBOARD-001 | PROVEN | run-180412 |
| 54 | BP-CRASH-EVENT-001 | NOT_PROVEN | backend crash provider only, no browser route (LB-26; re-read on dev f75ac4bce6) |
| 55 | BP-ENROLMENT-BATCH-001 | NOT_PROVEN | no backend route or OpenAPI path |

8 of the 16 are PROVEN (5, 6, 7, 8, 11, 18, 19, 50), 8 NOT_PROVEN (1, 3, 4, 16, 17, 43, 54, 55), 0 NO_JOURNEY. List A totals: 47 PROVEN, 8 NOT_PROVEN, 0 NO_JOURNEY (55).

## Not done or not verified

- MFA intent ids, not traced to the end: `lib/api/auth/web-session.ts` (`webSessionMfa.enroll/replace/remove`,
  lines 118, 127, 129) default `intent_id` to the prefixed `intent:<uuid>` and post to `/auth/mfa/<action>`. No
  backend controller route with that path was found by grep; the BFF MFA ceremony (`/auth/web-session/mfa/*`,
  `web-ceremony-mfa.dto.ts` `@IsUUID('4')`) is called by `MfaCeremonyPanel.tsx`, which uses the UUID generator. Whether
  any screen reaches the prefixed path was not established; not changed.
- Step 7 of the invitation journey (observation only) swallows a `networkidle` wait timeout and a missing heading with
  `.catch(...)`; two similar `.catch(() => undefined)` calls in `auth.fixture.ts` came with batch 13 (f0a842d088).
  They are not lint or type suppressions; they are recorded here because they hide a timeout.
- The list A specs are not in the gate-[32] manifest (`scripts/portal-e2e-manifest.mjs` lists none of them), so the new
  `list-a-session.spec.ts` needed no entry.
- One read-only `git stash list` ran in the clone during the job (it lists, it changes nothing); no stash was made.

- `apps/portal/src/components/navigation/capability-projection/navOperationBindings.ts:81` still says the reports
  route "grants no report.view.* capability yet"; a comment only, left unchanged.
- `scripts/masterpiece/corpus-contract.json` took dev's side in the batch 13 merge conflict and was not resealed;
  the integration batch must reseal it in a clean tree.
- `npx playwright test --list` on 5fe0288067 (placeholder publishable key, listing only): `Total: 135 tests in 31
  files`. A listing earlier in the job printed 140; it was attributed to f0a842d088's environment-gated ops-a tests,
  which was not re-checked.
- Rows 1 and 3 were not rerun; rows 4 and 54 were inherited from the dead job's review and re-read on dev, not
  driven.

## Run 5b: the same journeys on the final batch head (2026-11-27, 20:45 to 21:02 CST)

After run 5 an independent verifier found that the session fixes of this branch let a FAILED sign-in in flight
swallow a revocation (a refresh shared the failed sign-in's outcome; the terminal 401 handler then ignored the
answer). The CTO changed the session code (`6442d13362`, `1e5ec979f4`: the sign-in generation counts only
sign-ins that replaced the session; a failed or rejected sign-in hands over to the real refresh; the handler and
its cleanup wait for a sign-in in flight). Run 5 was recorded on the code before that change, so the journeys it
is about were run again on the changed code.

- **Portal under test:** built from the batch clone at `3e48ae8edb` (`dirty files: 0`, first line of each
  `build-<id>.log`), which contains the session change and dev `ece696d166`.
- **Backend and data:** unchanged from run 5 (staging tree `f75ac4bce6`); nothing was rebuilt, migrated or
  seeded. The portal is therefore three dev merges ahead of the backend; these journeys exercise sign-in,
  invitation, recovery and refresh only.
- **Runner:** `run-listA-dev-v2.sh` as in run 5, one spec file per run, one worker, starts at least 240 s apart.

| Run | Spec file | Result |
| --- | --- | --- |
| run-204556 | `e2e/list-a-recovery-acceptance` | 2 passed, 1 skipped (`BP-INVITATION-ISSUE-001` and `BP-INVITATION-ACCEPT-001`; `BP-IDENTITY-RECOVERY-001`) |
| run-205121 | `e2e/list-a-recovery-acceptance` | 2 passed, 1 skipped |
| run-205651 | `e2e/list-a-recovery-acceptance` | 2 passed, 1 skipped |
| run-210222 | `e2e/list-a-session` | 3 passed (`BP-IDENTITY-PASSWORD-001`, `BP-SESSION-CREATE-001`, `BP-SESSION-REFRESH-001`) |

The skipped test in each acceptance run is the existing `NOT_PROVEN: OQ-96-MASK` placeholder (an open owner
question), as in run 5. Logs: `~/Projects/BrightPath-runtime/evidence/listA-20261123/run-<id>.log`; the combined
console output is `~/Projects/BrightPath-runtime/evidence/batch16/staging-rerun-3e48ae8edb.txt`.

What this does not show: the other list A files of run 5 were not run again on this head (their code paths do not
include the changed session files beyond ordinary sign-in, which the four runs above exercise); the new behaviour
itself (a revocation arriving while a sign-in fails) is proved by unit tests and six mutations
(`~/Projects/BrightPath-runtime/evidence/batch16/session-fix-mutations-6442d13362.txt`), not by a staging journey.

### Run 5c: again after the second verifier's correction (2026-11-27, 22:43 to 23:30 CST)

The second independent verifier found one regression in the change above (the sign-in count was bumped after
listeners heard of the new session); it was corrected in `c5785442c1`. The host machine crashed at 22:36 CST and
was restarted; both staging stacks came back healthy. The journeys were then run again on the corrected code.

| Run | Portal build | Spec file | Result |
| --- | --- | --- | --- |
| run-224338 | `c5785442c1` | `e2e/list-a-recovery-acceptance` | 2 passed, 1 skipped |
| run-224920 | `c5785442c1` | `e2e/list-a-recovery-acceptance` | 2 passed, 1 skipped |
| run-225450 | `c5785442c1` | `e2e/list-a-recovery-acceptance` | 2 passed, 1 skipped |
| run-230021 | `c5785442c1` | `e2e/list-a-session` | 2 passed, **1 failed** (`BP-SESSION-REFRESH-001`: the test's 30 s limit ran out with the page still on the sign-in screen; no refresh was awaited yet) |
| run-230139 | `c5785442c1` | `e2e/list-a-session` | 3 passed (12.2 s) |
| run-232946 | `36edf822d4` | `e2e/list-a-session` | 3 passed (12.3 s) |

The one failure is recorded, not explained away: it happened while a portal test bar, a Flutter test bar and five
worker jobs were running (host load average about 75); the same file passed 78 seconds later and again on the final
batch head. It is consistent with the sign-in not completing inside the test's 30 s limit under load, but that was not
proven. `36edf822d4` is `c5785442c1` plus the merge of dev and the corpus reseal (no portal source change).

### Run 5d: the session-refresh journey explained, the test corrected, a review finding fixed (23:42 to 00:05 CST)

The one failure in run 5c was not left as "consistent with load". It happened again (run-234211), so the staging
gateway's access log for that run was read (time, method, path and status only):

```
23:42:43.038  GET  /api/v1/auth/web-session/status   200   (the signed-in document)
23:42:43.049  GET  /teacher/home                      200   (the test's navigation)
23:42:43.052  POST /api/v1/auth/web-session/refresh   0     (aborted by the browser)
23:42:43.123  GET  /api/v1/auth/web-session/status   401
23:42:43.147  GET  /api/v1/auth/web-session/status   401
```

The test armed its single refused read and then navigated. The signed-in document sent that read first, was refused
and started a refresh; the navigation aborted the refresh 3 ms later. The server had rotated the handle, the browser
never stored the new cookie, and the next document presented the rotated handle and was signed out.

- **Test:** `e2e/list-a-session.spec.ts` now leaves the signed-in document (`about:blank`) before arming the refused
  read, so only the new document can take it (`525f232b68`). The journey's assertions are unchanged.
- **Product finding, not fixed here and present on dev:** a page navigation while a session refresh is on the wire
  signs the user out (the rotation is lost and the old handle is then treated as a replay). Recorded for a backend
  job; the allowed remedy has to come from feature 42 FR-013 and ADR-005.
- **Review finding on the pull request, fixed (`a47b144b78`):** a request replayed on the new session after a
  same-principal sign-in kept the stamp of its first send, so a refusal of the replay was taken for the replaced
  session's answer. A replay is now stamped with the session it is sent on.

| Run | Portal build | Spec file | Result |
| --- | --- | --- | --- |
| run-234211 | `a47b144b78` | `e2e/list-a-session` | 2 passed, **1 failed** (the race above) |
| run-234713 | `a47b144b78` | `e2e/list-a-recovery-acceptance` | 2 passed, 1 skipped |
| run-235513 | `525f232b68` | `e2e/list-a-session` | 3 passed |
| run-235944 | `525f232b68` | `e2e/list-a-session` | 3 passed |
| run-000412 | `525f232b68` | `e2e/list-a-session` | 3 passed |

Totals for `BP-SESSION-REFRESH-001` on 2026-11-27 evening: failed 2 of 5 runs before the test was corrected (both the
same race), passed 3 of 3 after. The invitation and recovery journeys passed in every run of the evening (3 + 3 + 1).
