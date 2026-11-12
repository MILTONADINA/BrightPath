/**
 * FR-005 inventory of the portal files (apps/portal/src production code; tests
 * and the generated src/integrations/supabase files excluded) that still hold
 * supabase-js code. Re-measured on 2026-11-12 after the FR-005 BFF transport
 * sweep with a grep for `supabase.(auth|from|rpc|functions|storage|channel|
 * removeChannel|realtime)` and for imports of `@/lib/auth/supabase-client`.
 *
 * BFF mode (the only mode a production build can resolve to) reaches none of
 * these calls: each one sits behind `isBffSessionMode()` and BFF mode either
 * uses the same-origin web session or fails closed with a typed `unavailable`
 * result (lib/bff/web-session/provider-ceremony.ts). In BFF mode
 * `@/lib/auth/supabase-client` builds no provider client at all; it exports a
 * stand-in that throws on any use (lib/auth/provider-sdk-disabled.ts).
 *
 * What remains is the supabase-direct transitional path (dev/test builds with
 * the exact opt-in only). It is still a TRANSITIONAL_RELEASE_BLOCKER under
 * ADR-005 and CLAUDE.md rule 3 until the transitional path is deleted. This
 * list is a debt record, never a permission: nothing may read it to allow,
 * route or enable a call.
 *
 * Closed by the FR-005 sweep (no supabase-js code left, removed from this list):
 * contexts/auth-login-recording.ts, lib/api/imports.ts, lib/api/payments.ts,
 * lib/api/user-context.ts, lib/audit/auditLogger.ts, lib/auth/impersonation.ts,
 * lib/auth/otpService.ts, lib/auth/securityAuditLogger.ts,
 * lib/mutations/mutationHelpers.ts, lib/mutations/withAuthAndAudit.ts,
 * lib/rate-limiting/rateLimitService.ts, pages/EndUserOnboarding.tsx,
 * pages/OwnerOnboarding.tsx, pages/onboarding/Welcome.tsx.
 */

export type DirectSupabaseSurface = 'auth' | 'rpc' | 'storage';

/**
 * How BFF mode treats the file's provider calls:
 * - `bff-session`: BFF mode uses the same-origin web session instead;
 * - `fail-closed`: a credential ceremony with no BFF route; BFF mode returns a
 *   typed `unavailable` result and never calls the provider.
 */
export type BffModeDisposition = 'bff-session' | 'fail-closed';

export interface DirectSupabaseCallSite {
  /** Path relative to apps/portal/src. */
  readonly path: string;
  readonly surfaces: readonly DirectSupabaseSurface[];
  readonly status: 'TRANSITIONAL_RELEASE_BLOCKER';
  /** Always false: no BFF-mode path reaches these calls. */
  readonly reachableInBffMode: false;
  readonly bffMode: BffModeDisposition;
}

const transitional = (
  path: string,
  bffMode: BffModeDisposition,
  ...surfaces: DirectSupabaseSurface[]
): DirectSupabaseCallSite =>
  Object.freeze({
    path,
    surfaces: Object.freeze(surfaces),
    status: 'TRANSITIONAL_RELEASE_BLOCKER' as const,
    reachableInBffMode: false as const,
    bffMode,
  });

export const DIRECT_SUPABASE_CALL_SITES: readonly DirectSupabaseCallSite[] = Object.freeze([
  transitional('components/auth/SocialLoginButtons.tsx', 'fail-closed', 'auth'),
  transitional('components/onboarding/steps/user/IdentityStep.tsx', 'fail-closed', 'auth'),
  transitional('contexts/auth-helpers.ts', 'bff-session', 'auth'),
  transitional('contexts/AuthContext.tsx', 'bff-session', 'auth'),
  transitional('contexts/useProfileManager.roles.ts', 'bff-session', 'auth'),
  transitional('contexts/useSessionManager.ts', 'bff-session', 'auth'),
  transitional('lib/api/auth/core.ts', 'bff-session', 'auth'),
  transitional('lib/api/authenticated-user.ts', 'bff-session', 'auth'),
  transitional('lib/api/backend-api-client.ts', 'bff-session', 'auth'),
  transitional('lib/auth/authService.ts', 'fail-closed', 'auth'),
  transitional('lib/auth/passkey.ts', 'fail-closed', 'auth'),
  transitional('lib/auth/reauth.ts', 'fail-closed', 'auth'),
  // Builds no client in BFF mode; constructs the persisted browser provider
  // session (persistSession: true) only on the transitional path.
  transitional('lib/auth/supabase-client.ts', 'bff-session', 'auth'),
  transitional('lib/auth/terminal-unauthorized-handler.ts', 'bff-session', 'auth'),
  transitional('lib/auth/usernameAuth.ts', 'bff-session', 'auth'),
  transitional('lib/bff/web-session/principal-identity.ts', 'bff-session', 'auth'),
  transitional('lib/productionValidation/backend-checks.ts', 'bff-session', 'auth'),
  transitional('lib/services/authService.ts', 'fail-closed', 'auth'),
  transitional('pages/acceptInvitationHelpers.ts', 'fail-closed', 'auth'),
  transitional('pages/Auth.tsx', 'fail-closed', 'auth'),
  transitional('pages/AuthCallback.tsx', 'fail-closed', 'auth'),
  transitional('pages/hooks/useSchoolAdminSignup/useSchoolAdminSignup.ts', 'fail-closed', 'auth'),
  transitional('pages/integrations/GoogleSSOSetup.tsx', 'fail-closed', 'auth'),
  transitional('pages/NewSignupFlow.tsx', 'fail-closed', 'auth'),
  transitional('pages/ResetPassword.tsx', 'fail-closed', 'auth'),
  transitional('pages/ResumeSignup.tsx', 'fail-closed', 'auth'),
]);
