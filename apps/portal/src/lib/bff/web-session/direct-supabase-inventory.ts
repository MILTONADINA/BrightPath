/**
 * FR-005 inventory of the direct supabase-js client call sites still present
 * in apps/portal/src (production code; tests and the generated
 * src/integrations/supabase files are excluded). Taken from a grep for
 * `supabase.(auth|from|rpc|functions|storage|channel|removeChannel|realtime)`
 * on 2026-11-12, excluding files where the match is only a comment.
 *
 * Every entry is TRANSITIONAL_RELEASE_BLOCKER under ADR-005 and CLAUDE.md
 * rule 3: the portal production path must reach NestJS only, through the
 * same-origin BFF. This list is a debt record, never a permission: nothing may
 * read it to allow, route or enable a call.
 */

export type DirectSupabaseSurface = 'auth' | 'rpc' | 'storage';

export interface DirectSupabaseCallSite {
  /** Path relative to apps/portal/src. */
  readonly path: string;
  readonly surfaces: readonly DirectSupabaseSurface[];
  readonly status: 'TRANSITIONAL_RELEASE_BLOCKER';
}

const blocker = (path: string, ...surfaces: DirectSupabaseSurface[]): DirectSupabaseCallSite =>
  Object.freeze({ path, surfaces: Object.freeze(surfaces), status: 'TRANSITIONAL_RELEASE_BLOCKER' as const });

export const DIRECT_SUPABASE_CALL_SITES: readonly DirectSupabaseCallSite[] = Object.freeze([
  blocker('components/auth/SocialLoginButtons.tsx', 'auth'),
  blocker('components/onboarding/steps/user/IdentityStep.tsx', 'auth'),
  blocker('contexts/auth-helpers.ts', 'auth'),
  blocker('contexts/auth-login-recording.ts', 'auth'),
  blocker('contexts/AuthContext.tsx', 'auth'),
  blocker('contexts/useProfileManager.roles.ts', 'auth'),
  blocker('contexts/useSessionManager.ts', 'auth'),
  blocker('lib/api/auth/core.ts', 'auth'),
  blocker('lib/api/authenticated-user.ts', 'auth'),
  // The shared business transport still attaches a provider Bearer token; in
  // BFF mode it must move to cookie + X-BP-CSRF before release.
  blocker('lib/api/backend-api-client.ts', 'auth'),
  blocker('lib/api/imports.ts', 'auth'),
  blocker('lib/api/payments.ts', 'auth'),
  blocker('lib/api/user-context.ts', 'auth'),
  blocker('lib/audit/auditLogger.ts', 'auth'),
  blocker('lib/auth/authService.ts', 'auth'),
  blocker('lib/auth/impersonation.ts', 'auth'),
  blocker('lib/auth/passkey.ts', 'auth'),
  blocker('lib/auth/reauth.ts', 'auth'),
  blocker('lib/auth/securityAuditLogger.ts', 'auth'),
  // Not a grep hit: it constructs the persisted browser provider session
  // (persistSession: true) on import, in every mode.
  blocker('lib/auth/supabase-client.ts', 'auth'),
  blocker('lib/auth/terminal-unauthorized-handler.ts', 'auth'),
  blocker('lib/auth/usernameAuth.ts', 'auth'),
  blocker('lib/mutations/mutationHelpers.ts', 'auth'),
  blocker('lib/mutations/withAuthAndAudit.ts', 'auth'),
  blocker('lib/productionValidation/backend-checks.ts', 'auth'),
  blocker('lib/rate-limiting/rateLimitService.ts', 'auth'),
  blocker('lib/services/authService.ts', 'auth'),
  blocker('pages/acceptInvitationHelpers.ts', 'auth'),
  blocker('pages/Auth.tsx', 'auth'),
  blocker('pages/AuthCallback.tsx', 'auth'),
  blocker('pages/EndUserOnboarding.tsx', 'auth'),
  blocker('pages/hooks/useSchoolAdminSignup/useSchoolAdminSignup.ts', 'auth'),
  blocker('pages/integrations/GoogleSSOSetup.tsx', 'auth'),
  blocker('pages/NewSignupFlow.tsx', 'auth'),
  blocker('pages/onboarding/Welcome.tsx', 'auth'),
  blocker('pages/OwnerOnboarding.tsx', 'auth'),
  blocker('pages/ResetPassword.tsx', 'auth'),
  blocker('pages/ResumeSignup.tsx', 'auth'),
]);
