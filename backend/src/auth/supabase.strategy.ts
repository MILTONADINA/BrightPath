import { Injectable, Logger, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt } from 'passport-jwt';
import { HeaderOnlyBearerStrategy } from './header-only-bearer.strategy';
import { PrismaService } from '../prisma/prisma.service';
import {
  assertSnapshotTenantActive,
  assertTenantActive,
  type TenantLifecycleState,
} from './tenant-active.guard';
import {
  recordUserSession,
  sessionAuthenticatedAtSeconds,
  sessionIdFromPayload,
} from './session-tracking.helper';
import {
  buildRequestAuthorizationSnapshot,
  carrySnapshot,
  DISABLED_PROFILE_STATUSES,
  isRequestSnapshot,
  type RequestAuthorizationSnapshot,
  requestAuthorizationSnapshot,
  type SnapshotPrincipal,
  SnapshotUnavailableError,
} from './request-authorization-snapshot.helper';
import { resolveLockoutPolicy } from '../security/lockout-policy.helper';
import { assertBearerSessionLiveBeforeScope } from './web-credentials/bearer-pre-scope-revocation.helper';
import type { Request } from 'express';
import { readSnapshot } from '../auth-ceremonies/authorization-snapshot.helper';
import {
  supabaseTokenSettings,
  verifyBffProviderToken,
  verifyRequestBearer,
} from './supabase-token-verification.helper';
import {
  impersonationTokenFromRequest,
  resolveEffectiveImpersonation,
  shouldApplyImpersonation,
} from './impersonation-context.helper';
import { atNullableTimestampVersion } from '../common/timestamp-version';
import { serverAuthorityClaims } from './native-signal-authority.helper';
import { applyBrowserSupportElevation } from './browser-support-elevation-context.helper';

/**
 * JWT Authentication Strategy for Supabase
 *
 * Validates JWT tokens issued by Supabase Auth.
 * SUPABASE_URL fixes the issuer and JWKS source.
 * SUPABASE_JWT_SECRET optionally enables legacy HS256 verification.
 */
@Injectable()
export class SupabaseStrategy extends PassportStrategy(
  HeaderOnlyBearerStrategy,
  'jwt',
) {
  private readonly logger = new Logger(SupabaseStrategy.name);
  readonly #tokenSettings: ReturnType<typeof supabaseTokenSettings>;

  constructor(private readonly prisma: PrismaService) {
    const settings = supabaseTokenSettings();
    super();
    this.#tokenSettings = settings;
  }

  /** BFF credentials must be verified before reaching the shared live-account boundary. */
  async validateProviderAccessToken(token: string) {
    return this.validate(
      await verifyBffProviderToken(token, this.#tokenSettings),
    );
  }

  applyBrowserSupportElevation(
    principal: Awaited<
      ReturnType<SupabaseStrategy['validateProviderAccessToken']>
    >,
    sessionId: string,
    request?: Request,
  ) {
    return applyBrowserSupportElevation(
      this.prisma,
      principal,
      sessionId,
      request,
    );
  }

  /**
   * Validate the JWT payload and return user info
   * The payload contains Supabase user data including:
   * - sub: User ID (UUID)
   * - email: User's email
   * - role: User's Supabase role (authenticated, anon)
   * - app_metadata: Custom app metadata
   * - user_metadata: User profile metadata
   */
  async validate(
    requestOrPayload: Request | Record<string, unknown>,
    maybePayload?: Record<string, unknown> | string,
  ) {
    const request = maybePayload ? (requestOrPayload as Request) : undefined;
    if (
      typeof maybePayload === 'string' &&
      (!request ||
        ExtractJwt.fromAuthHeaderAsBearerToken()(request) !== maybePayload)
    )
      throw new UnauthorizedException('Bearer authorization header required');
    let payload: Record<string, unknown>;
    if (typeof maybePayload === 'string' && request) {
      // Same single per-request decision the global guards already used.
      const outcome = await verifyRequestBearer(request);
      if (outcome.status !== 'verified')
        throw new UnauthorizedException('Invalid provider session');
      payload = outcome.payload;
    } else if (maybePayload && typeof maybePayload === 'object') {
      payload = maybePayload;
    } else {
      payload = requestOrPayload as Record<string, unknown>;
    }
    // Ensure the token has a subject (user ID)
    if (!payload.sub) {
      this.logger.warn('JWT validation failed: token missing sub claim');
      throw new UnauthorizedException('Invalid token: missing user ID');
    }

    // Only fully-authenticated users may reach the API. Anonymous Supabase
    // tokens carry role "anon" and must be rejected here.
    if (payload.role !== 'authenticated') {
      this.logger.warn(
        `JWT validation failed: unexpected role "${String(payload.role)}"`,
      );
      throw new UnauthorizedException('Invalid token: not authenticated');
    }

    // Feature 42 FR-003: a revoked device session or identity-wide logout-all
    // is denied BEFORE any business scope (profile, tenant, role) is read.
    // The tenant-scoped cutoff is still checked below once the tenant is known.
    const taken = request ? readSnapshot(request) : undefined;
    await assertBearerSessionLiveBeforeScope(
      this.prisma,
      payload,
      undefined,
      isRequestSnapshot(taken) ? taken : undefined,
    );

    // FR-014: account, tenant and session state come from the request's ONE
    // immutable authorization snapshot (built here from the payload just
    // verified, or reused when a global guard already took it for this same
    // subject). Every later guard reads the same object, so this request
    // cannot authenticate on one state and authorize on another.
    const userId = payload.sub as string;
    const principal: SnapshotPrincipal = {
      subjectId: userId,
      sessionId: sessionIdFromPayload(payload),
      // FR-016: cutoffs compare the session's authentication time, which a
      // refresh keeps, not the refreshed token's issue time.
      iat: sessionAuthenticatedAtSeconds(payload),
    };
    let tenant_id: string | null = null;
    // Feature 36 FR-023: a restricted or suspended tenant still authenticates
    // and carries its state; LifecycleBoundaryGuard confines it to retained paths.
    let tenant_lifecycle: TenantLifecycleState | undefined;
    let mustChangePassword = false;
    let snapshot: RequestAuthorizationSnapshot | null = null;
    try {
      snapshot = request
        ? await requestAuthorizationSnapshot(this.prisma, request, principal)
        : await buildRequestAuthorizationSnapshot(this.prisma, principal);
      if (!snapshot) throw new SnapshotUnavailableError('incomplete');
      const profile = snapshot.profile;
      tenant_id = snapshot.principalTenantId;
      mustChangePassword = profile.mustChangePassword;

      // Reject locked accounts — but check the tenant's configured unlock time.
      if (profile.status === 'locked') {
        const { autoUnlockMinutes } = await resolveLockoutPolicy(
          this.prisma,
          userId,
        );
        const minutesSinceLock =
          profile.updatedAtMs !== null
            ? (Date.now() - profile.updatedAtMs) / 60000
            : 0;

        if (minutesSinceLock < autoUnlockMinutes) {
          this.logger.warn(
            `Locked account attempted API access: userId=${userId}`,
          );
          throw new UnauthorizedException(
            'Account is locked due to too many failed login attempts. Please try again later or contact your administrator.',
          );
        }
        // Auto-unlock is a compare-and-set against the exact lock snapshot we
        // observed. A concurrent failed-login threshold may have installed a
        // fresh lock after the read; an id-only update would erase it.
        const unlocked = await this.prisma.profiles.updateMany({
          where: {
            id: userId,
            tenant_id,
            status: 'locked',
            updated_at: atNullableTimestampVersion(
              profile.updatedAtMs !== null
                ? new Date(profile.updatedAtMs)
                : null,
            ),
          },
          data: { status: 'active' },
        });
        if (unlocked.count !== 1) {
          throw new UnauthorizedException(
            'Account lock changed while it was being verified. Please try again later.',
          );
        }
      }

      // R4-06: enforce account de-provisioning server-side. A suspended or
      // archived (or otherwise disabled) account keeps a valid Supabase JWT
      // until it expires; the only existing suspended/archived gate lived in
      // the portal SPA (useProfileManager), which never runs for the Flutter
      // app or any direct API caller. Fail closed here so a terminated
      // employee, revoked guardian, or compromised account holding a still-
      // valid Bearer token cannot reach ANY authenticated endpoint.
      if (
        typeof profile.status === 'string' &&
        DISABLED_PROFILE_STATUSES.includes(profile.status)
      ) {
        this.logger.warn(
          `Disabled account attempted API access: userId=${userId} status=${profile.status}`,
        );
        throw new UnauthorizedException(
          'Account is not active. Please contact your administrator.',
        );
      }

      // A decommissioned or missing tenant must not authenticate. Without this
      // the platform's "remove this school" button set a flag nothing read —
      // see tenant-active.guard.ts. FR-014: decided from the request snapshot.
      // Restricted/suspended tenants authenticate with their lifecycle state
      // (feature 36 FR-023).
      tenant_lifecycle = assertSnapshotTenantActive(snapshot)?.lifecycle;

      // Device-session revocation. "Sign out everywhere", the lockout path and
      // staff offboarding all deactivate user_sessions rows; without this check
      // a revoked session's still-valid Bearer token kept working until it
      // expired, so those controls did nothing. A per-user logout cutoff also
      // covers sessions that were never registered by the optional login hook;
      // a newer JWT remains valid so re-authentication is never trapped.
      if (snapshot.sessionRevoked) {
        this.logger.warn(
          `Revoked session attempted API access: userId=${userId}`,
        );
        throw new UnauthorizedException(
          'This session has been signed out. Please sign in again.',
        );
      }

      // Every client eventually crosses this canonical boundary, including
      // Flutter, OAuth and invitation flows that never call the optional portal
      // login hook. Best-effort recording must not turn a telemetry outage into
      // an authentication outage; the revocation check above remains fail-closed.
      await recordUserSession(this.prisma, this.logger, {
        userId,
        tenantId: tenant_id,
        payload,
        ip: null,
        userAgent: null,
      });
    } catch (error) {
      // Re-throw UnauthorizedException (account locked / suspended / archived)
      if (error instanceof UnauthorizedException) {
        throw error;
      }
      // Profile lookup failed — fail closed. Continuing here would authenticate
      // the request with tenant_id=null, bypassing tenant isolation.
      this.logger.warn(`Profile lookup failed for user ${userId}`);
      throw new UnauthorizedException(
        'Unable to verify account. Please try again later.',
      );
    }

    let effectiveUserId = userId;
    let effectiveEmail = payload.email as string;
    let impersonationSessionId: string | undefined;
    const impersonationToken = impersonationTokenFromRequest(request);
    if (impersonationToken && shouldApplyImpersonation(request)) {
      try {
        const context = await resolveEffectiveImpersonation(
          this.prisma,
          userId,
          impersonationToken,
          request,
        );
        tenant_lifecycle = (
          await assertTenantActive(this.prisma, context.tenantId)
        )?.lifecycle;
        effectiveUserId = context.effectiveUserId;
        effectiveEmail = context.email ?? effectiveEmail;
        tenant_id = context.tenantId;
        impersonationSessionId = context.sessionId;
      } catch (error) {
        if (error instanceof UnauthorizedException) throw error;
        this.logger.warn(`Impersonation lookup failed for actor ${userId}`);
        throw new UnauthorizedException(
          'Unable to verify impersonation session',
        );
      }
    }

    // Feature 82 FR-012..014: local presence, device risk and distribution
    // claims are projected out before anything downstream can read them.
    const claims = serverAuthorityClaims(payload);
    // Return effective identity while retaining the original actor for audit.
    const authenticated = {
      sub: effectiveUserId,
      userId: effectiveUserId,
      email: effectiveEmail,
      role: payload.role as string,
      tenant_id,
      tenant_lifecycle,
      mustChangePassword,
      // Supabase's required session_id claim — lets the login hook record this
      // device session and lets revocation target one device.
      sessionId: sessionIdFromPayload(payload),
      iat: typeof payload.iat === 'number' ? payload.iat : undefined,
      exp: typeof payload.exp === 'number' ? payload.exp : undefined,
      amr: claims.amr,
      appMetadata: claims.appMetadata,
      userMetadata: claims.userMetadata,
      actorSub: impersonationSessionId ? userId : undefined,
      impersonationSessionId,
    };
    // Token-only validation (the BFF path) has no request to attach to: the
    // snapshot rides on the principal, non-enumerable and never serialized,
    // and the request that adopts this principal reuses it.
    if (!request && snapshot) carrySnapshot(authenticated, snapshot);
    return authenticated;
  }
}
