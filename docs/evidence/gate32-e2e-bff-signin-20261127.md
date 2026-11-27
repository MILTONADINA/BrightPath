# Gate [32] — browser E2E specs moved to the web-session BFF (2026-11-27)

Branch `feature/gate-q-e2e-bff-signin-20261127`, base `81e6267cab`. Lanes:
`apps/portal/e2e/**`, `docs/**`. No product code, harness config
(`playwright*.ts`), verifier or manifest file was changed.

## How the runs were made

Gate [32]'s block of `scripts/ci-local-gates.sh` (lines 1486-1579) was copied
unchanged into a scratch runner. There were three differences: the JSON report
was kept, the Playwright output was saved, and `--workers=2` was added (the
host rule). The env, the production build and the verifier call were the
gate's own. Gate [32] starts no backend. `vite preview` proxies `/api` to
`http://127.0.0.1:3000`, where nothing listens, so every `/api` request that a
spec does not fulfil comes back as a proxy 500 (`[vite] http proxy error ...
ECONNREFUSED 127.0.0.1:3000`).

| Run | Playwright stats | Verifier line |
| --- | --- | --- |
| before (HEAD 81e6267cab) | expected 62, skipped 66, unexpected 12, flaky 0 | `FAIL: portal E2E report: expected-pass total is 62` |
| after (this change) | expected 69, skipped 66, unexpected 5, flaky 0 | `FAIL: portal E2E report: expected-pass total is 69` |

Both runs: `PASS (9/9, floor 9)` for the security assertion contract and
`PASS (14/14, floor 14)` for the report-contract test. `playwright test --list`
showed `Total: 140 tests in 32 files` before and after, with identical test
identities. `npx tsc --noEmit -p apps/portal/tsconfig.e2e.json` exited 0.

## Per-test table (the 12 baseline failures)

Classes: (a) the test asserted the retired provider flow; (b) the product is
wrong against the spec; (c) environment or mock set-up.

| # | Test (file:line at HEAD) | Baseline failure | Class | Old assertion → new assertion | After |
| --- | --- | --- | --- | --- | --- |
| 1-5 | security.spec.ts:97 `XSS Prevention › Auth submission treats XSS vector as inert input: …` (5 vectors) | timed out at `page.waitForRequest(/\/auth\/v1\/token/)`: the portal no longer calls the provider | (a) | `AUTH_TOKEN_REQUEST` matched provider `/auth/v1/token`, which was stubbed with a revealing 400 → now matches the same-origin BFF `POST /api/v1/auth/web-session/login`, stubbed with a revealing 401; status stubbed as anonymous 401. Kept: POST with `{email,password}` as typed, exactly one login, the generic `Invalid email or password` is visible, the revealing text has count 0, the page stays on /auth, the payload stays inert. Added: the request is same-origin with no `Authorization` header; zero provider (`/auth/v1/`, `supabase.co/in`) requests; no `__Host-bp_session` cookie after the refusal; nothing token-shaped in script-visible cookies, local/sessionStorage or the DOM; typed password not in cookies/storage | pass |
| 6 | security.spec.ts:382 `Sensitive Data Exposure › Generic invalid-credentials response does not reveal whether an account exists` | timed out (same helper) | (a) | Same helper rewrite as 1-5; the `USER_ENUMERATION_PHRASES` body check is unchanged | pass |
| 7 | multi-role-dashboard.spec.ts:23 `unauthenticated /parent/home redirects gracefully` | path stayed `/parent/home` (a 404 page) | (a) | Old precondition: clearing local/sessionStorage and cookies means signed out. That was true of the retired browser provider session. Under ADR-005 the BFF decides it, and with the proxy 500 the BFF was "unavailable", not "anonymous". New: `/api/v1/**` is fulfilled with the anonymous 401 `AUTH.SESSION.ABSENT`. Kept: the path leaves the protected route. Added: the BFF status was asked at least once; zero provider requests | pass |
| 8 | multi-role-dashboard.spec.ts:23 `unauthenticated /student/home redirects gracefully` | same as 7 | (a) | same as 7 | pass |
| 9 | auth-password-signin.spec.ts:84 `BP-IDENTITY-PASSWORD-AC-001 …` | unknown-subject vs wrong-password feedback differed. The global `Something went wrong. Our team has been notified.` toast, caused by the unrouted `GET /api/v1/organization/config/detailed` getting a proxy 500, was read before the login feedback had settled | (c) | No assertion changed. Unrouted `/api/v1/**` now gets the anonymous 401 (routes registered later still win). The feedback read now waits until two reads 500 ms apart agree | pass |
| 10 | auth-password-signin.spec.ts:127 `BP-BLUEPRINT-0145-R01-AC-001 …` | `#password` autocomplete is `new-password`; the test expects `/current-password/` | **(b)** | Not changed (finding B1) | fail (b) |
| 11 | auth-recovery.spec.ts:89 `BP-IDENTITY-RECOVERY-AC-001 …` | existing-account vs missing-account confirmation differed (same stray toast race as #9) | (c), which then exposes (b) | Same harness fix as #9, no assertion changed. The enumeration comparison now passes. The test then times out in `submitNewPassword` because the portal leaves `/reset-password` for `/auth` (finding B2) | fail (b) |
| 12 | auth-recovery.spec.ts:134 `BP-BLUEPRINT-0146-R01-AC-001 …` | same as 11 | (c), which then exposes (b) | same as 11 | fail (b) |

The same realistic anonymous `/api` answer also turns two recovery tests that
passed at baseline (auth-recovery.spec.ts:111 `BP-BLUEPRINT-0116-R01-AC-001`
and :153 `BP-BLUEPRINT-0147-R01-AC-001`) into the B2 failure. They passed only
because the dead proxy answered 500 where a real backend answers 401. B2 is
the reason. Their assertions were not touched.

Other strengthening, with no baseline failure behind it:

- security.spec.ts `CSRF Protection › State-changing requests without auth are rejected`: added `POST /auth/web-session/refresh` and `POST /auth/web-session/logout` (no cookie, no `X-BP-CSRF`) to the endpoints that must answer 401/403. This is ADR-005 decision 6. The test is still guarded by `requireApi`, so in gate [32] it is NOT VERIFIED.
- security.spec.ts `CSRF Protection › Cross-origin request to API returns no auth cookie (SameSite enforcement)`: the probe used the retired `POST /auth/login`, a route that no longer exists in `backend/src`. It now uses `POST /auth/web-session/login`. Added: status ≥ 400, and no `__Host-bp_session=` in `Set-Cookie`, so a wrong-password login creates no session. Still `requireApi`-guarded.
- security.spec.ts `Session Fixation › Session tokens are not reflected from request parameters`: the stale "Supabase stores tokens in localStorage" rationale was replaced. Added: no `__Host-bp_session` cookie exists after an injected cookie, and `document.cookie` never shows it.

## Findings (class b, not "fixed" in tests)

**B1. The sign-in password field tells password managers it is a new password.**
`apps/portal/src/pages/Auth.tsx:238` renders `PasswordInput`, which hard-codes
`autoComplete="new-password"` (`apps/portal/src/components/auth/PasswordInput.tsx:93`).
Spec sentence (BP-BLUEPRINT-0145-R01-AC-001, in
`docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1_SUBSET_REVIEW_RESULT.json`):
"Test password-manager paste, Unicode and length boundaries against selected
provider policy; truncation/logging or invented composition enforcement fails
the ceremony." With `new-password`, managers offer to generate a password
instead of filling the saved one. The fix belongs in product code: a
`current-password` mode for the sign-in use.

**B2. An anonymous visitor on the recovery link is sent away from `/reset-password`.**
Observed in a scratch Playwright probe against the gate's production build.
The session status was stubbed as anonymous 401. `GET
/api/v1/organization/config/detailed` then answered 401, which is what the real
backend returns to a caller with no session (`OrganizationDetailController`,
`@UseGuards(SupabaseGuard, RolesGuard)`). The page navigated `/reset-password`
→ `/auth` about 0.5 s after load, and `#new-password` was never fillable. When
the same call answered 500 (the dead-proxy case), the page stayed and the form
filled. Spec sentence: AC BP-BLUEPRINT-0147-R01-AC-001, "Recovery: Password
recovery produces a coherent session transition". feature-05 FR-003 / US-05.3
(the spec header of `auth-recovery.spec.ts`) also requires completion through
`/api/v1/auth/web-session/recovery/complete` from the emailed link. The token
is already stripped from the URL by then, so the bounce loses the link. Root
cause not traced. The trigger is the 401 on that background call.

## Blocked outside the lanes (class c, environment/contract)

**C1. The gate's verifier pins 19 files, but the suite has 32.**
`scripts/verify-portal-security-report.mjs` `EXPECTED_E2E_FILE_OUTCOMES` and
`scripts/portal-e2e-manifest.mjs` list 19 files and 106 tests. The
report holds 32 root files and 140 tests. The 13 unpinned ones are `auth-mfa-totp`,
`auth-password-signin`, `auth-recovery`, `bff-credential-canary`,
`full-commercial-platform`, `full-school-ops-a`, `pwa-offline-boundary` and
the six `ux-*` specs. So the verifier fails its inventory check even with zero
failing tests. Today it stops one check earlier, at the expected-pass total.
Both files are in `scripts/`, outside this job's lanes. Re-pinning them is an
owner/gate change.

## What the gate cannot prove locally

Gate [32] runs no backend and holds no credentials, so it cannot observe
these:

- the real `Set-Cookie` attributes of a successful login. The source sets
  `Path=/; Secure; HttpOnly; SameSite=Lax` in
  `backend/src/auth/bff-http-policy.helper.ts:168`;
- the refusal of a cookie-authenticated mutation sent without CSRF;
- the refusal of a replayed cookie after logout.

The `requireApi`-guarded probes above assert the reachable parts when
`E2E_BACKEND_URL`/`API_URL` point at a local stack. The success-path cookie
and logout-replay properties need a credentialed run (the `auth.fixture.ts` /
`list-p3-bff.ts` journeys on the local staging stack). They are NOT VERIFIED
here.

## Part 2 — B1, B2 and C1 (product and manifest fixes)

Lanes for this part: `apps/portal/**`, `scripts/**`, `docs/**`. No backend
change was needed. Runs used gate [32]'s block of `scripts/ci-local-gates.sh`,
copied unchanged into a scratch runner. Three things were added: the JSON report
was kept, the Playwright output was saved, and `--workers=2` was passed.

### B1. Sign-in password field: `current-password`

`PasswordInput` (`apps/portal/src/components/auth/PasswordInput.tsx`) now takes
a typed prop, `autoCompleteMode?: "new-password" | "current-password"`. It
defaults to `"new-password"`, so no other form changed. `pages/Auth.tsx` passes
`"current-password"`. It uses the line of the redundant `placeholder=""`, which
equalled the default, so the file stays at 300 lines.

Tests:

- `src/tests/components/auth/PasswordInput.test.tsx` covers the default mode,
  both explicit modes, and checks that the mode survives the reveal toggle.
- `src/tests/components/auth/PasswordInput.autocomplete-forms.test.tsx` renders
  each form with the real component and asserts the actual attribute. It also
  fails if a new source file starts rendering `PasswordInput` without being
  listed.

| Form | Field(s) | `autocomplete` |
| --- | --- | --- |
| `pages/Auth.tsx` (sign-in) | `#password` | `current-password` |
| `web-session/StepUpDialog.tsx` | `#step-up-password` ("Current password") | `new-password` (default, unchanged; see open question) |
| `web-session/LinkCompletionForm.tsx` (recovery, setup) | both fields | `new-password` |
| `pages/ResetPassword.tsx` | `#new-password` | `new-password` |
| `auth/ChangePasswordPrompt.tsx` | `#new-password`, `#confirm-password` | `new-password` |
| `auth/signup/SignupForm.tsx` | both fields | `new-password` |
| `pages/SchoolAdminSignup.tsx` | password | `new-password` |
| `pages/SchoolAdminSignupPersonalInfo.tsx` | password | `new-password` |
| `pages/NewSignupPasswordStep.tsx` | both fields | `new-password` |

Open question: the step-up dialog asks for the user's *current* password. By
the same spec sentence it would also want `current-password`. The task said
"default unchanged so no other form changes", so it was left as is.

### B2. An anonymous visitor on `/reset-password` was sent to `/auth`

Root cause, traced in source:

1. `AuthenticatedApplication.tsx` wraps **every** non-`/` route, public ones
   included, in `DirectionProvider`. On mount, `DirectionProvider` called
   `fetchTenantConfigTable()` → `GET /api/v1/organization/config/detailed`
   with no regard to whether a session exists. The backend guards that route
   (`SupabaseGuard, RolesGuard`), so an anonymous caller gets 401.
2. The shared transport (`packages/shared/src/api/client.ts`) answers a 401 by
   setting `config._retry = true` and calling the BFF refresh. For an
   anonymous visitor the refresh returns `reauth_required` → `null`, and the
   original error is rejected with `_retry === true`.
3. `lib/auth/terminal-unauthorized-handler.ts` treats any retried 401 as a
   revoked session. It purges client data, calls `webSessionLogout()` and runs
   `window.location.assign("/auth")` on every path except `/auth`. The emailed
   token had already been stripped from the URL, so the link was lost.

Fix at the cause:

- `DirectionProvider` reads tenant branding only after the BFF reports a
  principal (`currentWebSessionPrincipal()` / `onWebSessionChange`), once per
  user. An anonymous visitor sends no session-bound call.
- `lib/auth/public-route-paths.ts` names the pre-principal and informational
  routes: `/`, `/auth`, `/auth/recovery`, `/auth/setup`, `/reset-password`,
  `/accept*`, `/contact`, `/privacy`, `/terms`, `/security-info`, `/help`,
  `/forbidden` and `/verify-certificate/*`. On these routes the terminal
  handler only rejects. It does not purge, call logout or redirect.
  Deliberately not listed: onboarding, `/setup`, `/setup-required`,
  `/auth/mfa`, `/auth/callback` and unknown paths.
- `src/tests/lib/auth/public-route-paths.test.tsx` checks each entry against
  `getPublicRoutes()`. Every entry must be rendered in the public layout, and
  no route rendered in the protected layout may be exempt.

Tests in `src/tests/lib/api/backend-api-client.public-route.test.ts` go
through the real `backendApi` interceptor chain:

- An anonymous 401 on seven public paths leaves the page alone: no purge, no
  logout, no redirect. The same holds for a 401 that survives a refresh on
  `/reset-password`.
- A terminal 401 on `/dashboard`, `/admin/dashboard`,
  `/onboarding/school-admin` or `/auth/mfa` still purges, logs out once and
  assigns `/auth`. So does a 401 whose refresh finds no session on
  `/dashboard`. This is the existing signed-in behaviour, unchanged.
  `src/tests/components/DirectionProvider.test.tsx` covers the anonymous
  no-read case and the read-after-sign-in case.

The enumeration assertion is unchanged and passes. In `auth-recovery.spec.ts`,
BP-IDENTITY-RECOVERY-AC-001 compares the existing-account and missing-account
confirmations.

Mutation runs: with the guard removed (`|| isOnPublicRoute()`), with the
mount-time read restored in `DirectionProvider`, or with `Auth.tsx` back to the
default mode, 11 of the new tests fail. The signed-in-tree cases still pass
under these mutations. Each file was then restored, and all 62 tests in the 5
touched files pass.

### C1. The manifest pinned 19 of the 32 files

Contract, from the scripts and their history: `EXPECTED_E2E_FILE_OUTCOMES`
must equal the root files of gate [32]'s report exactly (`exactKeys`).
`EXPECTED_E2E_TESTS` must equal every test identity, with its outcome
category. Gate [32] runs `playwright test` with no file filter
(`testIgnore: ['roles/**']` only), so every file in `e2e/` is in this gate's
run. There is no exclusion mechanism and no update script. The precedent is
1a532c908d, which added the missing `pwa-disabled.spec.ts` to both files and
raised the exact contract. No `run_proof` line in
`.github/workflows/gate-integrity.yml` or `workflow-guard-tests.yml` names
either script. They are executed by gate [32] (`node_test_floor`) and bound by
`scripts/r122-verification-wiring.test.mjs` (gate [27a], floor 43).

All 13 files are therefore pinned, with their exact gate-[32] outcomes:

| File | tests / pass / skip | Categories |
| --- | --- | --- |
| auth-mfa-totp | 4 / 0 / 4 | `admin` |
| auth-password-signin | 3 / 3 / 0 | `pass` |
| auth-recovery | 4 / 4 / 0 | `pass` |
| bff-credential-canary | 1 / 1 / 0 | `pass_bff_build_unconfirmed` (pinned `NOT VERIFIED: E2E_BFF_WEB_SESSION is not true…` annotation) |
| full-commercial-platform | 2 / 2 / 0 | `pass` (the List-A journeys are declared only under `E2E_LIST_A_JOURNEYS=true`) |
| full-school-ops-a | 5 / 0 / 5 | `not_proven` (`test.skip('NOT_PROVEN: …')`, title prefix checked) |
| pwa-offline-boundary | 2 / 2 / 0 | `pass` |
| ux-accessibility-critical-journeys | 3 / 0 / 3 | `ux_harness`, `ux_audit`, `ux_audit_teacher` |
| ux-attendance-lowend-usability | 2 / 0 / 2 | `ux_harness`, `teacher_attendance_class` |
| ux-deployed-journey-synthetics | 2 / 0 / 2 | `ux_harness` |
| ux-effect-confirmation | 2 / 0 / 2 | `ux_harness` |
| ux-release-gate-evidence | 2 / 0 / 2 | `ux_harness` |
| ux-responsive-layout | 2 / 1 / 1 | `pass_ux_responsive_report` (six pinned 360/768/1280 × scale 1/2 measurements), `ux_harness` |

Each new category binds its exact, ordered reasons and the spec-file skip
location. Two existing drifts were found and corrected:

- The principal skip reasons for admin/teacher/student/finance had changed in
  `e2e/auth-principals.ts`; they now include the `SYNTH_*` seed alternatives.
- `auth.spec.ts` AUTH-02 is now nested under `AUTH-02 sign-out` (4373cde3b3).

No entry or check was removed. The contract rose from 19/106/61 to
32/140/74 (66 skips). The verifier suite went from 14 to 19 tests, and its
gate-[32] floor went from 14 to 19. `r122-verification-wiring.test.mjs` now
pins 140 manifest rows and floor 19. Mutation run: dropping
`auth-recovery.spec.ts` from the verifier fails 17 of 19 verifier tests.
Restored, 19/19 pass.

### Result

| Run | Playwright stats | Verifier line |
| --- | --- | --- |
| Part 1 (d0e5d7229d) | expected 69, skipped 66, unexpected 5 | `FAIL: portal E2E report: expected-pass total is 69` |
| Part 2 | expected 72, skipped 66, unexpected 2 | `FAIL: portal E2E report: expected-pass total is 72` |

B1 (#10) and B2 (#11, #12, plus the two recovery tests B2 had turned red) now
pass. `playwright test --list` shows `Total: 140 tests in 32 files` before and
after.

**Remaining (2), not fixed: they need an owner decision.**
`multi-role-dashboard.spec.ts` `unauthenticated /parent/home redirects
gracefully` and `… /student/home …`. Gate [32] serves a production build.
There, `/parent/*` and `/student/*` are `ABSENT` from FIRST_SCHOOL_PORTAL_V1
(`src/routes/release-profile-routes.ts`, feature 21 FR-005 / Q-07), so the
path renders the public 404 page (error context: `heading "404"`, `Page not
found`). Feature 13 states "Absent routes answer like unknown routes (`404`)".
These two tests passed in Part 1 only through the B2 defect: the anonymous
401 on the branding read ran the revocation redirect from the 404 page. The
redirect assertion conflicts with the release profile for absent routes. Two
resolutions are possible, and either is an owner change:

- the spec asserts the not-found answer for release-absent routes;
- the product sends anonymous visitors on unknown routes to sign-in. This
  contradicts `navigation.spec.ts` `404 page renders for invalid routes`.

Not changed in this part: `PLATFORM_INVARIANTS_SPEC.md` INV-VERIFY-008 still
describes the "full 104-test Chromium inventory" (already stale before this
change at 106). It is left for the spec owner, because that document is read by the
`scripts/masterpiece` control plane, and this part did not re-seal the corpus.

## Part 3: the last two failures and two follow-ups

Lanes: `apps/portal/**`, `scripts/**`, `docs/**`. No backend change. Commits:
`ef9755d2e9` (item 1), `ffe787ebca` (item 2), `01801e04e1` (item 3), plus this
evidence commit. Runs used the same scratch runner as Part 2: gate [32]'s block
copied unchanged, with the JSON report kept, the Playwright output saved and
`--workers=2` passed.

### 1. `multi-role-dashboard`: anonymous `/parent/home` and `/student/home`

The specification decides this. Feature 13
(`features/feature-13-department-policy.md`, Security table, row "Enumeration
of family operations") says:

> Absent routes answer like unknown routes (`404`).

A release build leaves every `/parent/*` and `/student/*` route out of
FIRST_SCHOOL_PORTAL_V1 (`src/routes/release-profile-routes.ts`). So in that build
an anonymous visitor must get the same not-found page as any unknown path
(`navigation.spec.ts` `404 page renders for invalid routes`), with no redirect
to sign-in.

The suite runs in two build modes. `playwright.config.ts` serves the
`vite build` output (mode `production`) when `E2E_SERVE_BUILD` or
`E2E_REQUIRE_SERVICE_WORKER` is `true`; gates [32] and [40] use this mode.
Otherwise it runs the Vite dev server (mode `development`), where the routes
are mounted. The test now takes the answer per route from
`portalRouteInBuild(route, mode)`, the same function the route tables use:

- **Route absent from the build:** the `404` heading and `Page not found` are
  visible. The path is still the typed route after network idle, so there is no
  redirect to sign-in, and there is no sign-in form.
- **Route mounted:** the path becomes `/auth`. This is stricter than the old
  "path is not the route" check. The BFF session status was asked at least
  once. The poll waits up to 15 s, the same as the not-found branch, because a
  dev server compiles each lazy route chunk on first request. With the
  default 5 s, three dev-mode runs failed while the page still showed
  `Loading BrightPath…`.
- **Both modes:** no heading of that role's screen (`parent dashboard`,
  `student home|welcome back,`, and so on) and zero identity-provider requests.
  The learner greeting is `Welcome back, <name>!`. The comma keeps it apart
  from the sign-in page's own `Welcome back` heading. A first run with a bare
  `welcome back` matched the sign-in page on the three mounted routes.

The test titles (`… redirects gracefully`) are unchanged, so the 140 manifest
identities still hold. No `skip` or `fixme` was added.

`release-profile-routes.ts` uses `import.meta.env.MODE`. The e2e TypeScript
program now loads it, so the file declares `/// <reference types="vite/client" />`.
Without that, `tsc -p tsconfig.e2e.json` failed with `TS2339: Property 'env'
does not exist on type 'ImportMeta'`.

| Run of `multi-role-dashboard.spec.ts` | Unauthenticated tests |
| --- | --- |
| production build, gate [32] env | 5 expected, 0 unexpected |
| Vite dev server (`development`) | 5 expected, 0 unexpected |

### 2. `StepUpDialog` asks for the current password

`#step-up-password` now passes `autoCompleteMode="current-password"`. A
step-up prompt re-enters the existing password, so a password manager must
fill the saved one and must not offer to generate one.
`src/tests/components/web-session/StepUpDialog.autocomplete.test.tsx` checks
four things: the attribute; that the dialog has no `new-password` field; that
the mode survives the reveal toggle; and that the typed password reaches
`elevateBffSession` unchanged. The forms test now expects `current-password`
for the dialog. Mutation run: with the prop removed, 4 tests fail. Restored,
they pass.

`eslint --max-warnings=0` already failed on `StepUpDialog.tsx` at HEAD, with
`react-refresh/only-export-components` on `STEP_UP_PURPOSE_LABELS`. That
constant moved to `step-up-purpose-labels.ts`. Its two importers changed with
it: `web-session/index.ts` and `inv-authz-044-platform-elevation-purposes.test.ts`.

`reachability.py --check` (run by gate [48] in `scripts/ci-local-gates.sh`) was already stale on this branch.
9889f8d42f had not recorded `src/lib/auth/public-route-paths.ts`. The manifest
was regenerated with `python3 scripts/masterpiece/reachability.py --write`. Two
paths were added, that file and the new labels module.

Every use of `PasswordInput`, and its mode:

| Form | Field(s) | Mode | Why |
| --- | --- | --- | --- |
| `pages/Auth.tsx` (sign-in) | `#password` | `current-password` | signs in with the existing password |
| `web-session/StepUpDialog.tsx` | `#step-up-password` | `current-password` | re-enters the existing password to elevate |
| `web-session/LinkCompletionForm.tsx` (recovery, setup) | both fields | `new-password` | sets a new password from an emailed link |
| `pages/ResetPassword.tsx` | `#new-password` | `new-password` | sets the replacement password |
| `auth/ChangePasswordPrompt.tsx` | `#new-password`, `#confirm-password` | `new-password` | forced change: both fields are the new password; the form has no "current password" field |
| `auth/signup/SignupForm.tsx` | both fields | `new-password` | creates the account's first password |
| `pages/SchoolAdminSignup.tsx` | password | `new-password` | creates the account's first password |
| `pages/SchoolAdminSignupPersonalInfo.tsx` | password | `new-password` | creates the account's first password |
| `pages/NewSignupPasswordStep.tsx` | both fields | `new-password` | creates the account's first password |

If a change-password form adds a "current password" field, that field takes
`current-password`. The forms test fails if a new source file renders
`PasswordInput` without being listed.

### 3. INV-VERIFY-008's "104-test" inventory

The number in the clause described the suite. It was not a pin. The pin is the
`EXPECTED_E2E_TESTS` rows of `scripts/portal-e2e-manifest.mjs`, 140 since
9889f8d42f. `scripts/r122-verification-wiring.test.mjs` requires exactly 140
(`'the exact portal E2E manifest must bind all 140 tests'`). No script reads the
number from the clause. The clause now says 140 and names where the pin lives.
`node scripts/check-spec-traceability.mjs` still exits 1 on unrelated clauses,
and its full output is byte-identical before and after the edit.

### Result

| Run | Playwright stats | Verifier line |
| --- | --- | --- |
| Part 2 | expected 72, skipped 66, unexpected 2 | `FAIL: portal E2E report: expected-pass total is 72` |
| Part 3 | expected 74, skipped 66, unexpected 0, flaky 0 | `PASS: portal E2E report binds 140 tests in 32 files (74 local passes, 66 explicit NOT VERIFIED skips; security 14/7)` |

Also run: `PASS (9/9, floor 9)` and `PASS (19/19, floor 19)` for the two
`node_test_floor` checks; `playwright test --list` `Total: 140 tests in 32
files` in both modes; `tsc -p tsconfig.e2e.json` exit 0; portal typecheck
`PASS`; `r122-verification-wiring.test.mjs` 46/46.

The portal ESLint config ignores `e2e/**`, so ESLint does not cover the e2e
spec. `tsc -p tsconfig.e2e.json` is the static check for it.
