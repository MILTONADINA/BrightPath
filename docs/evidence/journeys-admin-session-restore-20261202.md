# Journeys: seeded administrator session restore (P7 / P1 list-A), 2026-12-02

Branch: fix/journeys-admin-session-restore-20261202 (from dev 3e69f3e717).
Logs: /Users/milto/Projects/BrightPath-runtime/evidence/listA-20261123 (run-055107.log, run-060449.log).

## Question: why is seededAdmin's saved session refused on restore, inside one spec file?

Short answer: the product does not revoke the session on sign-in. The restored session is refused because it no
longer carries a second-factor proof, so /auth shows the two-step step instead of the role home. The harness then
signs in with the password again, and each password sign-in spends the per-identifier login budget. The budget
denial (a security control, unchanged) is what made the first run fail.

### Candidates

(a) A later sign-in revokes the earlier session: REFUTED.
- A password login begins an attempt and creates a new BFF session; it does not end other sessions.
  backend/src/auth/bff-session-lifecycle.helper.ts:160 (store.beginLogin) and :171 (store.create).
- public.bff_begin_login only reads the principal epoch and writes an attempt row
  (supabase/migrations/20260906020000_durable_bff_sessions.sql:68-79).
- The only "revoke the other sessions" path is the password-change path
  (backend/src/auth/web-credentials/bff-revocation.helper.ts:105 revokeOtherBffSessionsInTransaction, reached
  through revokeAllUserSessions keep, backend/src/auth/session-tracking.helper.ts:309).

(b) A test signs the admin out or revokes sessions: REFUTED for full-school-ops-a.spec.ts.
- The spec has no sign-out, revoke, or forgetSession call (grep count 0).

(c) The second-factor proof is not carried by the restored session: SUPPORTED (mechanism); the log does not
show the refresh or the elevation age per restore, so the exact trigger is not confirmed.
- The admin is in the MFA-required population, so MfaPolicyGuard denies without a proof
  (backend/src/auth/mfa-policy.guard.ts:41-63, decideMfaPolicy).
- A proof is a row in auth_mfa_elevations that is valid only for 15 minutes after the challenge
  (backend/src/auth/mfa-session-proof.helper.ts:187 `e.elevated_at > clock_timestamp() - interval '15 minutes'`),
  and, when bound, only while the BFF session generation is unchanged
  (mfa-session-proof.helper.ts:192 `s.generation = e.bff_generation`; written at
  backend/src/auth/web-ceremonies/bff-mfa-custody.helper.ts:99).
- Every refresh increments the generation (supabase/migrations/20260906020000_durable_bff_sessions.sql:139), and
  the portal rotates the handle on a 401 (apps/portal/src/contexts/AuthContext.tsx:10). A restored cookie from
  before a rotation therefore carries no proof.
- The MFA message from the CTO log ("MfaPolicyGuard Blocked API access ... no current second-factor proof") is cited
  in the CTO note, not in the evidence files I could open (see open questions).

(d) The saved state goes stale across workers or groups: PARTLY.
- The file is keyed by spec file and principal and emptied per run (apps/portal/e2e/session-state.ts:17-24).
- The worker memory map was not keyed by spec file, so a session could cross spec files within one worker. Fixed here.

### Test order around the refusals (run-055107.log)

Each "[bff-login]" line is printed by the fixture before the test whose result line follows it.
- line 5: "[bff-login] principal=seededAdmin spec=full-school-ops-a.spec.ts" (test 1, failed at auth.fixture.ts:136)
- line 15-16: a seededAdmin sign-in, then test 6 passes.
- line 17-19: "session restore refused for seededAdmin; landed on /auth", a fresh sign-in, then test 7 passes.
- lines 39-41, 43-45, 47-49: the same pattern for tests 24, 26, 28.
- line 56: "- waiting for getByRole('region', { name: 'Two-step sign-in' }) to be visible"
- line 262: "  6 failed", line 269: "  22 passed (5.5m)".

run-060449.log: line 34 "session restore refused for teacher; landed on /teacher/home"; line 427 "  11 failed";
line 439 "  17 passed (7.0m)".

Login budget: REBUILD-20261201.md:235 quotes the backend line "LoginBudgetGuard login budget denied: class=login
ceiling=identifier". The shared administrator's identifier also appears in the CTO's auth timelines from other
runs in the same minutes (auth-timeline-run-055331.txt), so the per-identifier budget was shared across runs on
the staging stack. The budget is not changed by this work.

## Fix (apps/portal/e2e, harness only; no product code, no backend config, no test deleted or skipped)

- session-bookkeeping.ts (new, pure): the rules for the kept session per spec file and principal.
  - A sign-in or a successful restore makes its session the kept one (the newest replaces the older).
  - A journey that reuses the kept session keeps the cookies it ends with; a journey that ends with no cookies
    (signed out) keeps nothing, whether or not it reused the session.
  - A refused restore or a forgotten principal keeps nothing.
- auth.fixture.ts: uses the book; the kept key is sessionKeyOf(spec, principal); keeps the "[bff-login]" line.
  - A restored session that lands on the two-step step is answered with a fresh TOTP code on that session
    (answerSignInChallenge), instead of being refused. No password login is spent on it.
- session-bookkeeping.check.ts (new, node:test, 12 cases) pins the rules.
- harness.check.ts: one source-shape assertion moved from the old memory-map literal to the new `sessionBook`
  declaration; the property it guards (worker memory plus a state file under the output directory) is unchanged.
- tsconfig.app.json: lists the new module next to session-state.ts (the typecheck ratchet requires it).

## Proof run here (no staging stack; Playwright was not run)

- node --test apps/portal/e2e/session-bookkeeping.check.ts: 12 pass, 0 fail.
- Mutation (the old rule: a signed-out journey keeps the previous session), helper edited then restored:
  2 cases fail (not ok 2, not ok 5), exit 1.
- npx tsc -p apps/portal/tsconfig.e2e.json --noEmit: exit 0.
- bash scripts/portal-typecheck-ratchet.sh: PASS, portal typecheck 0 errors.
- node --test scripts/verify-portal-security-report.test.mjs (gate 32 report contract): 20 pass, 0 fail.
- node --test apps/portal/e2e/security-spec-assertions.check.ts (gate 32): 9 pass, 0 fail.
- npx tsx --test e2e/harness.check.ts: 1 test fails, "the default config lists no roles/ test", with
  "REFUSED: VITE_SUPABASE_PUBLISHABLE_KEY is not set". That test runs the Playwright config, which this change does
  not touch, and the environment variable is not set on this host. Not attributed to this change.
- The manifest for gate 32 is scripts/portal-e2e-manifest.mjs (a constant list; it has no --check mode). Its 135
  entries are unchanged.

## Expected seeded administrator sign-ins for full-school-ops-a.spec.ts after the fix

Expected: one "[bff-login] principal=seededAdmin spec=full-school-ops-a.spec.ts" line per run of the file, from the
first journey that needs the administrator. A restore that lands on the two-step step is answered with a code, not a
password sign-in. A restore refused for another reason still falls back to one password sign-in.

This is an expectation, not a measurement: the restored-challenge path runs only in a browser against the staging
stack, which this job did not run. The run must confirm it.

## Open questions

- The restored-challenge path (landedOrChallenged, answerSignInChallenge on /auth) is untested in a browser.
- The CTO's backend log lines (LoginBudgetGuard, MfaPolicyGuard) are quoted in REBUILD-20261201.md but the backend
  log file itself was not found under the evidence directory; the attributions above rely on the quoted lines.
- Whether a BFF refresh (a 401 rotation) happens during these journeys is not in the auth timelines reviewed.
- The teacher restore that landed on /teacher/home (run-060449.log:34) is not explained by the MFA path.

## Round two (run 063856 of the CTO, commit 50f80129fe)

Log: /Users/milto/Projects/BrightPath-runtime/evidence/listA-20261123/run-063856.log (full-school-ops-a.spec.ts, 28 passed).
Refused restores, by the test that ran just before each (its result line precedes the warning):
- before test 8 (after test 7, the learner-profile read): "landed on /admin/dashboard". The restore WAS on the app;
  the fixture still refused it because the success path threw on the BFF status probe (`web-session status ${status}`),
  and the shell check that follows the probe was never reached. Fixed: a signed-in shell off /auth is success; the
  status probe answers only when no shell renders (not-found routes).
- before tests 24, 25, 28 (after tests 23, 24, 27): "landed on /auth". None of these tests signs out, opens a second
  context or idles (the spec uses only seededAdminPage, in-page navigation and GET reads; idle timeout on staging is
  1800 s, gen-staging-bff-env.sh:33). The log does not say whether the two-step step was shown or the session was dead,
  so the cause is NOT established. The fixture now logs "[restore-step-up] principal=<p> outcome=<answered|not-shown|failed>"
  and the warning carries the probe result; the next run decides it.
- The /auth wait for the two-step step and for leaving /auth is 30 s (was 15 s). That is a guess at host load, to be
  confirmed by the outcome line.

Checks in round two: session-bookkeeping.check.ts 14/14 pass; tsc -p apps/portal/tsconfig.e2e.json exit 0; portal
typecheck ratchet PASS; harness.check 32/33 (the one failure needs VITE_SUPABASE_PUBLISHABLE_KEY, unchanged from round
one). eslint ignores apps/portal/e2e (ignore pattern), so no eslint result is claimed for these files. Browser run not
done (merge bar).
