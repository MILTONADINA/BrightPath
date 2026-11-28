# Independent verification: portal session hardening (four parts), 2026-11-28

Scope: the five builder commits on `feature/portal-session-hardening-20261128`
(`3f97a142c2` part 1, `fa0c01d271` part 2, `6b0bd18b92` part 3, `40fdb6917b` part 4,
`9227f60925` part 1 type-check), merged with `origin/dev` (`40b0968fb1`, merge
`a7b14b726a`, no conflict; the merge touched no file the builder changed, only
`lib/web-session/local-private-state.ts` and its FR-018 test among session code).

Verifier stance: commit messages were not trusted. Every finding below is backed by
a test that fails without the fix (mutation runs are listed at the end). Local
evidence only: this establishes no release readiness and no live status.

## Verdict per part

| Part | Claim | Verdict |
| ---- | ----- | ------- |
| 1 | A refresh 200 arriving after a sign-in STARTED no longer signs a valid session out | ACCEPT_WITH_CHANGES (fixed here): the flipped expectation (logout 0) is right, but three orderings were unsafe (F1, F2, F3 below) |
| 2 | A refreshed replay as a different principal is refused (`cookieSession.mayReplay`) | ACCEPT_WITH_CHANGES (fixed here): the stamp was null whenever the state was not `authenticated` (F4) |
| 3 | Every BFF session request is bounded by `getConfig().api.timeout` | REJECT as stated, then fixed here: recovery, setup, MFA, elevation and the provider adapter's session calls were unbounded (F5) |
| 4 | `useAcceptInvitationSubmit.ts` is dead; four more files in `pages/accept-invitation/` are dead | ACCEPT: no importer of any of the five; the four were deleted here |

## The model the new tests use

`src/tests/lib/api/session-interleavings.verify.test.ts` joins the real
`BffSessionClient`, web-session projection, shared transport and terminal 401
handler to a fake BFF that keeps a **cookie jar**:

- a request carries the cookie the jar holds when it is SENT;
- a response's Set-Cookie lands when the response ARRIVES (so a rotation answered
  after a sign-in overwrites the sign-in's cookie, which is what a browser does);
- refresh, logout and API writes are refused 403 unless the `x-bp-csrf` proof is the
  one derived for the session the cookie holds (BffHttpPolicy derives the proof from
  the handle);
- login creates a new session and does not revoke the session the request
  presented (`backend/src/auth/bff-web-session.controller.ts` `login`: only
  `passwordLogin` + `issueSession`).

The invariant checked after every ordering (`expectCoherent`): when the client is
`authenticated`, the jar holds that principal's live session and the in-memory
proof is the one it accepts; otherwise the jar holds no live session.

## Interleaving table

R = a refresh (single flight). L = a sign-in. P = the holder, Q = another
principal. "stale" = R's answer arrived after L started (L moves `#epoch`).
Outcome columns: what the client ends as, and whether that is safe against
(a) Q's state keeps P's proof/data, (b) a revoked/signed-out session stays live
and keeps sending, (c) a rotation's proof is dropped while its cookie is live.

| # | Ordering the code distinguishes | Before this verification | Now | Test |
| - | ------------------------------- | ------------------------ | --- | ---- |
| 1 | R sent, R 200, no L | authenticated, rotated proof | same | existing us-42-6 |
| 2 | R sent, R 401/403/409/0/5xx, no L | fenced `reauth_required`, purged, terminal 401 signs out | same | existing |
| 3 | R sent, L sent, L fails, R 200 (stale) | rotation stands after L settles, rotated proof (builder fix) | same | refresh-discarded #1, live-client "fixed (was BROKEN)" |
| 4 | R sent, L sent, R 200 (stale, waits), L fails | rotation stands, rotated proof | same | refresh-discarded #1, interleavings "two refreshes ... before" |
| 5 | R sent, L sent, R 200 (stale), L succeeds as P (same principal); L's cookie lands last | L's session kept, L's proof | same, plus one status probe confirms the jar | refresh-discarded #2 (fixture now answers status) |
| 6 | R sent, L sent, L succeeds as P, R 200 lands LAST (jar = R's rotation) | **unsafe (c)**: authenticated with L's proof, jar holds R's rotation, next write refused 403 | status probe adopts the jar's proof; authenticated, writes accepted | interleavings "same-principal re-sign-in" (F1) |
| 7 | R sent for P, L as Q succeeds, R 200 for P lands LAST (jar = P's rotation) | **unsafe (a)**: tab shows Q while the cookie is P's live session; reads return P's data into Q's screens; reload would show P | status probe sees P ≠ holder Q: P's rotated session is revoked (with its proof), tab signs out, jar empty | interleavings "P's rotation lands after Q signed in" (F1) |
| 8 | R sent, L sent, L fails, logout, R 200 (stale) | **unsafe (b)**: logout sent with the pre-rotation proof against the rotated cookie: 403, `unconfirmed`, rotated session left live until a reload | the sign-out is given the rotation's proof (as the non-stale path already did): `revoked`, jar empty | interleavings "rotation discarded under a failed step-up, then a logout" (F2) |
| 9 | logout sent, then a 401 asks for R before the logout is processed | **unsafe (b)**: R rotates the cookie; the logout then presents the dead handle, gets 401, reports `revoked` and clears the pending flag; the rotated session stays live and returns on reload | `refresh()` under a sign-out awaits it and sends nothing | interleavings "a 401 during a logout" (F3) |
| 10 | logout unconfirmed (lost twice), then a 401 asks for R | **unsafe (b)**: R re-derives the proof via status, rotates and the client is `authenticated` again: the session the user signed out of comes back | `refresh()` with a pending logout completes the logout instead | interleavings "after an UNCONFIRMED logout" (F3) |
| 11 | logout in flight, R in flight (no L), R 200 | `#end` waits for R; R's proof is adopted (`#authenticated` sets it before checking `#ending`); logout revokes the rotation | same | existing refresh-discarded #3, interleavings |
| 12 | fence (`fenceFromDenial`) during a stale R, then R 200 | stays `reauth_required`, rotated proof not adopted | same (the cookie is not revoked by a fence; the server chain stays until expiry, as before) | refresh-discarded #4 |
| 13 | terminal 401 (server revocation) purged + signed out, then any R | R is refused (dead cookie), client never authenticated | same | interleavings "after a terminal 401 purged" |
| 14 | R 401 (revoked) with L in flight, L fails (either order) | purged, signed out, /auth | same | refresh-discarded "REVOKED ... is still purged" |
| 15 | R requested while L in flight (sharedRefresh) | L replaced as holder: `refreshed`; as another principal: `reauth_required`; L failed: the real refresh runs | same | existing verify tests |
| 16 | L in flight, logout started | L's 200 is discarded (`rejected`); jar may hold L's session; revocation may be 403 (proof mismatch) → `unconfirmed`, pending flag completes it on the next load | same (pre-existing, not live in this tab: state `anonymous`, nothing sent as it) | not added; see open questions |
| 17 | L hung | bounded: L ends `offline`, the revocation it held open is then purged | same, and the bound now also covers ceremonies | hung-sign-in-timeout |

## Findings and fixes

- **F1 (part 1, orderings 6 and 7).** `#rotatedUnderSignIn` dropped a stale rotation
  whenever a sign-in had replaced the session, assuming the sign-in's cookie won.
  The jar holds whichever Set-Cookie arrived last. Fix
  (`lib/web-session/bff-session-client.ts` `#replacedRotation`): ask
  `GET status` whom the cookie holds; the holder keeps it with the proof the status
  answer derives; any other answer (another principal, 401, lost) is signed out,
  so the replaced principal's rotated session is revoked rather than shown as Q.
- **F2 (part 1, ordering 8).** A stale rotation ended by a sign-out did not hand the
  sign-out its proof. Fix: when `#ending` is set and no sign-in replaced the
  session, the rotation's proof is adopted before the revocation is sent.
- **F3 (orderings 9 and 10).** `refresh()` ran during and after an unconfirmed
  sign-out. Fix: a refresh under `#ending` or with the pending-logout flag completes
  the sign-out instead and reports `reauth_required` (a `/revoke-all` answered
  `disabled` falls back to the real refresh).
- **F4 (part 2).** `_sentAsUserId` was the AUTHENTICATED principal, so it was null
  whenever the state was `unavailable` (a status answer lost or 5xx), not only at
  cold start. A request P sent then was replayed as Q after Q took the session (on
  this tab, or by another tab's status answer, which moves no sign-in generation).
  Fix (`lib/auth/sent-as-principal.ts`): the stamp is the cookie holder
  (`BffSessionClient.holderId()`, kept while `unavailable`); a null stamp (cold
  start, or after a fence) is refused once a sign-in has replaced the session since
  its first send. A null stamp with no sign-in in between still replays (cold-start
  read test). The stamp is still taken once, at first send; `_retry` resends keep it.
  The shared hook is unchanged and optional; when absent the old behaviour stands
  (writes in cookie mode are never replayed: no `__replayBinding` is captured, so
  `decideClientReplay` returns RECONCILE).
- **F5 (part 3).** Only `BffSessionClient` was bounded. `bff-ceremonies-client.ts`
  (recovery start/complete, setup, MFA enrol/replace/verify), `bff-elevation.ts`,
  `invitation-setup-client.ts`, `bff-sessions-client.ts`,
  `components/auth-ceremonies/mfa/mfa-transport.ts`, `lib/api/auth/web-session.ts`
  and the provider adapter (`lib/bff/web-session/client.ts`, used by
  `useBffAuthSession`/`bff-roles-fetch`) used an unbounded `fetch`. Fix: the bound
  is applied at the two chokepoints every one of them goes through
  (`webSessionResponse` and `createBffWebSessionClient`); `boundedFetch` returns an
  already bounded fetch unchanged, so no request carries two timers. A timed-out
  revocation is a lost response: retried once, then `unconfirmed` with the pending
  flag kept (never `revoked`).
- **Part 4.** `git grep` over the whole tree found no importer, lazy route, dynamic
  import, glob or string reference for `AcceptInvitationForm`,
  `MaskedInvitationSummary`, `acceptInvitationApi` or `invitationRole` (or the
  already deleted hook, referenced only in the run-5 evidence). No test imported
  them. Deleted. The real entry point is `pages/AcceptInvitation.tsx`, lazily routed
  from `routes/public.routes.tsx` for `/accept`, `/accept-invitation` and
  `/accept-invitation/:token`, forwarding to `IdentityAcceptInvitationPage`; its
  tests (`AcceptInvitation.US-96.3.test.tsx`) pass.

`bff-session-client.ts` stays at 300 lines: the client's dependency defaults moved to
`lib/web-session/bff-session-deps.ts` (type re-exported from the client), and
`logout`/`revokeAll` share one single-flight helper.

## Open questions (not changed here)

- `pages/accept-invitation/invitationToken.ts` has no importer either (not in the
  four named files); after the deletion `formatInvitationRoleLabel` and
  `GENERIC_ACCEPT_FAILURE_MESSAGE` in `acceptInvitationViews.helpers.ts` have no
  importer.
- Ordering 16: a sign-in answered after a sign-out started leaves its new session in
  the jar until the pending logout completes on the next load.
- Cold start: a sign-in as Q before the first status answer has no prior holder, so
  no `principal-changed` purge runs for a previous page's P (the boot purge is the
  only cleanup then).
- A fence does not revoke the cookie (ordering 12): unchanged, as before.

## Commands and results (host load average 45 to 76 throughout)

All vitest runs use `--maxWorkers=3`, from `apps/portal`.

| Run | Result |
| --- | ------ |
| `vitest run src/lib/web-session src/lib/auth src/lib/api src/tests/lib/api src/pages/accept-invitation src/pages/auth` | `Test Files  213 passed (213)`, `Tests  3566 passed (3566)`, exit 0 |
| shared package (`packages/shared`, its vitest config) | `Tests  15 passed (15)`, exit 0; `tsc --noEmit` exit 0 |
| `eslint --max-warnings=0 --no-warn-ignored`, one changed file at a time (13 files) | every file exit 0 |
| `tsc --noEmit -p apps/portal/tsconfig.app.json` (8 GB heap, as `scripts/portal-typecheck-ratchet.sh` runs it; the default heap ran out of memory) | first run: 3 errors, two in the new tests and one in `src/tests/lib/api/conversations.test.ts` brought in by the `origin/dev` merge (`Array.prototype.at` under the ES2020 lib); all three fixed here; the rerun exits 0 with 0 errors. `-p apps/portal/tsconfig.e2e.json` exits 0 |
| `sh scripts/portal-vacuous-test-ratchet.sh` | `portal vacuous tests: 1443 (baseline 1443)`, PASS |
| line counts | `bff-session-client.ts` 300; no portal source file over 300 apart from the two generated type files the guard skips |
| the builder's 7 files, each alone | 3 passed (US-07.2, us-01.12, performance-security); 4 failed by `Test timed out in 30000ms` / a 1 s `findBy` at load ~70. With `--testTimeout=300000` (diagnostic only): AssessmentsManagement, FR-004 and us-09.2 pass; AlumniTabContent still fails one `findBy` (1.2 s); that file mocks `backendApi` and `AuthContext`, so no session code changed here runs in it |

Mutations (each file restored afterwards: `git show HEAD:path > path` for files not
changed in this work, otherwise a backup copy checked byte-identical with `cmp`):

| Mutation | Tests that fail |
| -------- | --------------- |
| builder: part 1 reverted (a stale 200 is always `reauth_required`) | the flipped live-client test and two refresh-discarded tests (3 failed) |
| builder: `mayReplay` never refuses (shared `client.ts`) | 7 failed across bff-cookie-transport, live-client verify and the new interleavings |
| builder: the bound removed (`boundedFetch` returns its argument) | hung-sign-in-timeout 3 failed: two by the runner's `Test timed out in 30000ms`, one by assertion (the suite does not hang) |
| F1 removed (no status probe after a replaced rotation) | 2 failed (P→Q, same-principal) |
| F2 removed (no rotation proof for the sign-out) | 1 failed |
| F3 removed (refresh under / after a sign-out) | 2 failed |
| F4 removed (the stamp is the authenticated principal again) | 1 failed (another tab's status answer) |
| F4 null rule removed | 1 failed (cold start) |
| F5 removed (`webSessionResponse` unbounded) | 3 failed by `Test timed out in 30000ms` |
