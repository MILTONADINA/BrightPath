# Portal web session and shared client residuals: triage rows 74c, 63b, 56 (2026-11-29)

Source: `triage-open-findings-b-20261129.json` (read-only). Order of work: 74c, 63b, 56 (same file). One commit per row.

## Row 74c: cross-tab CSRF re-derive (f957c3bd17) onto the batch-31 client

- Still true on this tree: yes. `packages/shared/src/api/client.ts` had no `rederiveCsrfToken` and no 403 recovery path; `f957c3bd17` was only in `w-verify-live-defects-1128` / `w-live-defects-from-old-reviews-1128`.
- Clause: ADR-005 decision 6 and feature 42 FR-008 / FR-016 (stale CSRF proof denied before any effect, and the tab must recover); replay safety feature 56 FR-011. No PLATFORM_INVARIANTS_SPEC clause names a cross-tab CSRF recovery: NEW-CLAUSE, general text: "A client that holds a session-bound anti-forgery proof MUST recover a proof invalidated by another tab's rotation exactly once, from the session status, and MUST resend a write only as its generated replay policy allows with an unchanged binding."
- Tests: `apps/portal/src/tests/lib/api/session-interleavings.verify.test.ts` "another tab rotated the shared cookie (cross-tab CSRF proof, ADR-005) > a write sent with the stale proof is refused by the BFF; the proof is re-derived from the status and the next write succeeds" (new); `apps/portal/src/tests/auth/cross-tab-csrf-rederive.test.ts` (from f957c3bd17); `packages/shared/src/api/csrf-rederive.spec.ts` (8 cases; "mayReplay false: the original 403 stands and the request is not resent" is new).
- Fix: cherry-pick of f957c3bd17 resolved against `mayReplay` (kept both options) in `client.ts` and `backend-api-client.ts`. Addition over the held commit: the CSRF_REFRESH resend also asks `cookieSession.mayReplay`, so a request sent as P is never resent after a proof change as Q (the same rule the 401 path has).
- Siblings swept: the 401 path (already asks mayReplay); the bearer transport (no CSRF, not applicable).
- Mutation: rederive wiring removed in `backend-api-client.ts` fails the two portal cases; `mayReplay` guard removed fails the shared case (lines in the final report).
- Wire shape: none. CSRF stays memory-only (`csrf-proof.ts`); no BFF endpoint changed.

## Row 63b: sign-in answered after sign-out; cold-start sign-in purge

- Still true: both defects reproduced by new interleavings that failed before the fix:
  1. login 200 delivered after `logout()` completed left `server.liveFor(Q)` at 1 (live session behind an anonymous tab);
  2. a sign-in invoked while the bootstrap status read was in flight ran no `principal-changed` purge (holder not yet known).
- Clause: ADR-005 (sign-out ends the browser session; FR-018 purge before the next principal renders). PLATFORM_INVARIANTS_SPEC: INV-SEC-015 (sessions established canonically) is nearest, but none states the interleaving: NEW-CLAUSE, general text: "A sign-in answered after a sign-out began MUST leave no live session in the browser, and a sign-in MUST NOT render before the previous holder's local private state is purged."
- Tests (both in `session-interleavings.verify.test.ts`): "a sign-in answered after a sign-out began (ADR-005: sign-out ends the browser session) > the sign-in 200 lands after the logout: its session is revoked, never left live behind an anonymous tab" and "a cold-start sign-in while the bootstrap status read is still in flight > waits for the read, so the previous principal is purged as principal-changed before the new one renders". The test file's purge mock is now a spy.
- Fix: `bff-session-client.ts` `#login`: a stale 200 goes to the new `stale-sign-in.ts`, which (after the sign-out ended) probes the status and revokes only the handle the sign-in answered (equal handle-bound CSRF proof), so a later sign-in or another tab's cookie is never revoked; `#login` awaits an in-flight `#checking` status read. Two doc comments on `fenceFromDenial` and `bootstrap` were dropped to keep the file at the 300-line cap.
- Siblings swept: the refresh path already handles its stale 200 (`#rotatedUnderSignIn`); `status()` completions are epoch-guarded; no other site accepts a login answer.
- Rejected design (cost): probing status before every cold login failed 10 existing tests whose fake wires answer any non-login URL with a session; purging on every cold login failed 8 tests asserting exact purge lists. Neither was kept.
- Open question: a cold sign-in with NO status read started and a status that is `unavailable` leaves the holder unknown, so no purge can name an owner. Candidates: (a) accept (the provider always bootstraps first; cost: none); (b) purge with owner null when state is `unavailable` (cost: ~8 fixtures change, one extra purge on first sign-in after an outage); (c) a non-identifying "private state present" localStorage flag read at login (cost: new storage key, test isolation work, needs a privacy review of persisted markers). Not decided here.
- Wire shape: none.

## Row 56: split `packages/shared/src/api/client.ts`, add the lint script

- Still true: 376 lines at the start (447 after 74c); `packages/shared/package.json` had build, typecheck, test only.
- Clause: AGENTS.md "portal source 300" (quality guards); the cap had no enforcement in this package: NEW-CLAUSE, general text: "Every workspace package whose source is capped MUST run the cap in its own lint script."
- Test: `packages/shared/src/api/client-exports.spec.ts` (runtime exports and type exports of the former client.ts stay reachable from `index.ts`); existing `csrf-rederive.spec.ts`, `error-envelope.spec.ts`, `response-shape-guard.spec.ts`; portal `session-interleavings.verify.test.ts`.
- Fix: seams already in the file: `client-types.ts` (axios augmentation, option/transport types, `BFF_CSRF_HEADER`), `client-support.ts` (pure helpers, stale-CSRF classifier), `client-replay.ts` (FR-011 binding/decision), `client.ts` (the factory; `export * from './client-types'` keeps every export). `index.ts` untouched. `packages/shared/eslint.config.mjs` reuses the portal rule set, ignores `src/api/generated/**` (generated), type-aware on production files; `lint` script added.
- CSRF header behaviour unchanged (moved code only).
- Not done (outside the allowed paths): listing the new `lint` script in `scripts/ci-local-gates.sh` / CI. The CTO or a job with `scripts/**` scope must add `pnpm --filter @brightpath/shared lint`.
- Wire shape: none.
