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
