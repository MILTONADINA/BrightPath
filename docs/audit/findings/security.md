# Security Audit — Round 15 (session-lifecycle lens)

Scope: session & auth lifecycle (logout/forced-signout cache flush, role/permission
cache staleness, impersonation/token leakage, refresh-token handling, MFA/TOTP/WebAuthn,
password reset, invitation/onboarding token reuse). Read-only analysis.

NOTE: Do NOT mark anything resolved — verification-gatekeeper re-verifies.

---

## R15-01 (HIGH) — "Revoke All Other Sessions" is a silent no-op that falsely reports success

- owasp_or_asvs: A07:2021 Identification & Authentication Failures / ASVS 3.3 (session termination)
- file:line: apps/portal/src/hooks/useSessionManagement.ts:240-263 ; apps/portal/src/components/settings/SessionManagement.tsx:79-81
- root_cause: `useLogoutAllDevices().mutationFn` only terminates sessions when
  `keepCurrent` is falsy (`if (!keepCurrent) await sessionsApi.signOutGlobally(...)`).
  The "Revoke All Other Sessions" button calls `revokeAllOtherSessions.mutate(currentToken)`
  where `currentToken = session?.access_token || ''` — a truthy JWT string — so
  `keepCurrent` is truthy, the termination call is skipped entirely, and NO
  `terminate-others`/`terminate-all` API is ever invoked. `onSuccess` then runs
  `toast.success("All other devices logged out")`. The backend exposes the correct
  self-service route `POST /security/sessions/me/terminate-others`
  (security.controller.ts:77) which is never called.
- evidence:
    useSessionManagement.ts:
      mutationFn: async (keepCurrent = false) => {
        ...
        if (!keepCurrent) { await sessionsApi.signOutGlobally(user.id); }   // skipped when truthy
        ...
      },
      onSuccess: (_, keepCurrent) => { ... if (keepCurrent) { toast.success("All other devices logged out"); } }
    SessionManagement.tsx:
      const currentToken = session?.access_token || '';
      revokeAllOtherSessions.mutate(currentToken);   // truthy string => keepCurrent truthy
- impact: A user who suspects account compromise clicks "Revoke All Other Sessions"
  and is told it succeeded, but the attacker's session/refresh token remains fully
  valid. Account-takeover recovery is defeated with a false sense of safety.
- proposed_fix: In the keepCurrent branch, actually call the self-service
  terminate-others endpoint (e.g. `sessionsApi.terminateAllOtherSessions(user.id, currentSessionId)`
  → `POST /security/sessions/:userId/terminate-others` or `.../me/terminate-others`)
  before logging/toasting. Do not toast success unless a termination call resolved.
  Consider typing the mutation (`useMutation<void, Error, boolean>`) so a JWT string
  can never be coerced into the `keepCurrent` flag.

---

## R15-02 (MED) — Self-service session-revocation controls hit admin-only / mis-parameterized routes

- owasp_or_asvs: A07:2021 Identification & Authentication Failures / ASVS 3.3 (session termination)
- file:line: apps/portal/src/hooks/useSessionManagement.ts:245-247 (signOutGlobally) ;
  apps/portal/src/hooks/useUserSessions.ts:54 ; apps/portal/src/lib/api/sessions/extended.ts:206-208
- root_cause:
  (a) The `!keepCurrent` ("Logout All Devices") path calls
  `sessionsApi.signOutGlobally(user.id)` → `POST /security/sessions/:userId/sign-out-all`,
  which is gated `@Roles(...ADMINS)` (security-write.controller.ts:85-91). A non-admin
  user invoking their own self-service "Logout All Devices" gets a 403 instead of using
  the self-service route `POST /security/sessions/me/terminate-all` (security.controller.ts:99).
  (b) `useUserSessions.revokeAllSessions` (useUserSessions.ts:54) calls
  `sessionsApi.revokeAllUserSessions()` with NO argument, but the function signature is
  `revokeAllUserSessions(userId: string)` building `/security/sessions/${userId}/revoke-all`.
  With `userId === undefined` the URL is `/security/sessions/undefined/revoke-all`, which
  the backend `@Uuid('userId')` (ParseUUIDPipe) rejects with 400.
- evidence:
    useSessionManagement.ts: if (!keepCurrent) { await sessionsApi.signOutGlobally(user.id); }
    security-write.controller.ts: @Post('sessions/:userId/sign-out-all') @Roles(...ADMINS)
    useUserSessions.ts: const result = await sessionsApi.revokeAllUserSessions();   // no userId
    extended.ts: export async function revokeAllUserSessions(userId: string): ... `/security/sessions/${userId}/revoke-all`
- impact: Non-admin users cannot reliably terminate all their own sessions from these
  controls (403 / 400). The "Revoke All Sessions" control on the security UserSessionsPage
  always errors. Unlike R15-01 this surfaces an error toast (no false success), so it is a
  broken-control / availability-of-control defect rather than a silent security failure.
- proposed_fix: Route self-service logout-all to `POST /security/sessions/me/terminate-all`
  (no admin role, no userId path param). Pass `user.id` to `revokeAllUserSessions(user.id)`
  or switch to the self-service endpoint. Guard against undefined-id URL construction.
