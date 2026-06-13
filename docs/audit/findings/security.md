# Security Audit — Round 10 (session-lifecycle lens)

Scope: backend/src/auth, apps/portal/src auth contexts/lib, supabase/functions auth fns.
Read-only analysis. Verification-gatekeeper re-verifies; nothing marked resolved.

## Findings

### SL10-01 — Portal trusts client-writable `user_metadata.role` as a role fallback (UI-only escalation)

- id: SL10-01
- severity: LOW
- owasp_or_asvs: A01:2021 Broken Access Control / ASVS V4.1.3 (least privilege), V1.4.4
- file: apps/portal/src/contexts/useProfileManager.ts:160-167, 180-186
- evidence_command: `sed -n '155,189p' apps/portal/src/contexts/useProfileManager.ts`
- evidence_output:
  ```
  const metadataRole = user?.id === userId ? user?.user_metadata?.role : undefined;
  if (metadataRole) {
    setRoles([{ role: metadataRole }] as UserRole[]);
    sessionStorage.setItem(cacheKey, JSON.stringify({ roles: [{ role: metadataRole }], timestamp: Date.now() }));
  }
  ...
  if (fetchedRoles.length === 0) {
    const metadataRole = user?.id === userId ? user?.user_metadata?.role : undefined;
    if (metadataRole) { fetchedRoles.push({ role: metadataRole }); }
  }
  ```
- root_cause: When the backend `/auth/roles` returns empty (or errors), the portal falls back to
  `supabase user.user_metadata.role`. Unlike `app_metadata`, `user_metadata` is writable by the user
  themselves via `supabase.auth.updateUser({ data: { role: 'admin' } })`. A user with no `user_roles`
  rows could self-set `user_metadata.role` and the portal would render the corresponding role's UI
  (e.g. admin dashboards). The cross-user guard (`user?.id === userId`) only prevents stale-session
  poisoning, not self-set values.
- impact bound: The backend `RolesGuard` re-queries `public.user_roles` (fresh, tenant-scoped,
  fail-closed) on EVERY request, so no privileged API call or data read succeeds — the escalation is
  purely cosmetic client-side UI. A self-escalated user also has no `user_roles`, so no tenant data is
  ever loaded to expose. This is why it is LOW, not a data-access break.
- proposed_fix: Drop the `user_metadata.role` fallback entirely (the backend is the single source of
  truth for roles per CLAUDE.md Rule 10). If a fallback is needed for offline UX, read only the
  server-issued, non-user-writable `app_metadata.role` and never `user_metadata`.

## Notes — paths walked and found clean (no finding)

- Sign-out flush (`auth-helpers.flushClientSessionData` + `useSessionManager` SIGNED_OUT) clears
  React-Query cache, impersonation_*/roles_*/analytics sessionStorage, secureStorage session_*,
  onboarding drafts, offline queue, CSRF — on every sign-out vector. Solid.
- Flutter `auth_service` signOut + `wipeOfflineData` wipes drift DB + sync queue, nulls user/tenant
  via `signedOut()`/`clearTenant`, drops fencing identity. Solid.
- `supabase.strategy` validates aud/iss/HS256, fails closed on locked/suspended/archived/profile-miss.
- `RolesGuard` fail-closed on missing @Roles; JWT-only tenant derivation; spoof detection.
- Role cache: 2-min TTL, cross-user sweep on SIGNED_IN + token-match-before-fetch (no poisoning).
- Impersonation: tenant-scoped start (level guard) / end / log; token is audit-only (never attached
  to requests, never swaps backend context) — no token-leak/privilege-grant vector.
- TOTP/MFA verify (`POST /security/mfa/:userId/verify`): self-or-admin scoped, otplib verify,
  single-use SHA-256 backup codes, FOR UPDATE SKIP LOCKED consume; brute force bounded by the global
  Postgres-backed ThrottlerGuard (120/min). Not exploitable.
- OTP (phone): 60s resend cooldown + 5-try per-challenge lockout + cross-user identifier rejection.
- Edge verify-email-otp: per-identifier failed-attempt rate limit + single-use. verify-totp edge fn
  is dead (portal routes TOTP verify to the backend). accept-invitation requires JWT/password proof
  before re-homing an existing account. create-invitation role-gates + forces inviter tenant.
- webauthn-verify-auth: full assertion signature verify, challenge/origin/rpIdHash/UP/signCount,
  compare-and-set counter, single-use challenge. Solid.
