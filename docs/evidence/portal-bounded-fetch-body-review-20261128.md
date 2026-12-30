# Independent review: bounded-fetch covers the response body (PR #825)

Date: 2026-11-28. Reviewed tree: dev tip `bfa1012469`, commit `bf5be9234d`
("fix(portal): the bound on a BFF session request covers the response body").
Review branch (local only, never pushed): `fix/bounded-fetch-review-20261128`.

Note: this branch name was set by the task. `AGENTS.md` retires the `fix/*`
prefix, so if this is integrated it needs a `feature/*` branch.

Under review: `apps/portal/src/lib/web-session/bounded-fetch.ts`,
`apps/portal/src/lib/web-session/bounded-fetch-body.test.ts`.

## Verdict: ACCEPT_WITH_CHANGES

The fix to `boundedFetch` is correct, and I am accepting it with no change to that
file. The review did find the same gap in one other place: the principal data read
after sign-in (`loadPrincipalData`) had no time bound at all. That is fixed in
this branch, with a test that fails without the fix.

## Callers of boundedFetch

- `lib/web-session/bff-session-client.ts:46`: the live session client. Sign-in,
  status and refresh go through the core wire. Sign-out and revoke-all go through
  `sendRevocation`, then `bffRequest`, then `webSessionResponse`.
- `lib/bff/web-session/client.ts:61`: the core wire used by sign-in, status,
  refresh and sign-out.
- `lib/api/auth/web-session-helpers.ts:110`: `webSessionResponse`, used by
  recovery, setup, invitation, MFA, elevation and the sessions list.
- `WeakSet` stops a fetch from being bounded twice, so no request runs two timers.

## Findings

1. Header fidelity: holds.
   - Callers read `status`, `headers` (`Retry-After-*` through
     `WebSessionError.response` and `throttle-retry`) and `json()`.
   - In the session code, the only read of `ok` is in `lib/bff/bff-session-client.ts:111`.
     That client does not use boundedFetch, and nothing in production imports
     `createBffSessionClient` from it (only tests do).
   - No caller reads `url`, `redirected` or `type`. A rebuilt response would
     return `""` and `default` for those, which is visible in the probe output.
     Every request sets `redirect: 'error'`, so `redirected` is always false anyway.
   - Browsers never show `Set-Cookie` to JavaScript, and the CSRF proof travels
     in the body.
   - The probe confirmed that a rebuilt 429 keeps its statusText and its
     `retry-after-short` header.
2. Statuses that must not have a body: holds.
   - Node `Response` probe: 204, 205 and 304 throw when given a 0-byte body, but
     are accepted with `null`. The code passes `null` whenever the body has zero bytes.
   - 101 throws a RangeError even with `null`. `fetch` never shows a 1xx status
     to the page, and these requests use `mode: same-origin` with `redirect: error`,
     so there are no opaque status-0 responses either.
   - A rebuilt empty 200 makes `json()` throw SyntaxError, exactly as the original
     response did. Callers already catch that error.
3. Pass-through for responses without `arrayBuffer`: production cannot reach it.
   - The build target is `es2022`, and no service worker is built.
   - The only override of `window.fetch` is in `monitoring/performanceMonitor/monitor.ts:138`,
     and it returns the native `Response`.
   - There is no fetch polyfill among the portal dependencies.
4. Abort and cleanup: holds, with one latent defect.
   - On timeout the request is aborted, `finally` clears the timer on every path,
     and `Promise.race` catches the late rejection of the body read. The probe
     reported no unhandled rejection.
   - Latent defect (not fixed here): a `signal` the caller puts in `init` is
     replaced and dropped (probe: `caller-signal-forwarded=false`). No caller
     passes one today.
   - Second latent defect: a fetcher that throws synchronously would leave the
     timer armed, so its later rejection would go unhandled. Real `fetch` never
     throws synchronously.
5. Memory and size: no cap is needed now. These routes return small JSON
   envelopes: status, ceremony answers and the session list. A cap would only
   matter if a large or paginated body went through this path.
6. The same gap elsewhere (INV-VERIFY-013).
   - FIXED: `lib/web-session/bff-principal-data.ts` `loadPrincipalData`, which
     reads `/users/me/profile` and `/auth/roles` on every principal change, had
     no bound on the headers or the body.
   - Because the roles read is the session-shared single flight, one stalled read
     also blocked every other `readSessionRoles` caller in that session.
   - It is now bounded with `boundedFetch`. A hang ends as `unavailable`, and the
     failed shared read is released.
   - Not session or ceremony code: `checkBackendHealth`
     (`lib/api/backend-api-client.ts:188`) is bounded only until the headers
     arrive, but it reads only `response.ok` and never the body.
   - `lib/bff/bff-session-client.ts` has no bound, but nothing in production uses it.

## Mutations (each file restored with `git show HEAD:path > path`)

- M1: removing `.then(completeResponse)` makes the stalled-body test in
  `bounded-fetch-body.test.ts` fail.
- M2: removing `controller.abort()` also makes the stalled-body test fail,
  because the signal is no longer aborted.
- M3: passing `bytes` even when it is empty makes the 204 test fail.
- M4: changing `loadPrincipalData` back to use the unbounded fetcher makes both
  tests in `principal-data-bounded.test.ts` fail.

## Runs

- From `apps/portal`, the focused vitest battery (`src/lib/web-session`,
  `src/lib/auth`, `src/lib/bff`, `src/lib/api`, `src/tests/lib/api`,
  `src/tests/lib/bff`, `src/tests/auth`, `src/tests/contexts`) passed:
  241 files and 3803 tests, exit 0.
- `eslint --max-warnings=0` on the four files involved: exit 0.
- `tsc -p tsconfig.app.json --noEmit`: exit 0.
