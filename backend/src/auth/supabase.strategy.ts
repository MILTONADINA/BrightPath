import { Injectable, Logger, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { PrismaService } from '../prisma/prisma.service';
import { assertTenantActive } from './tenant-active.guard';
import {
  isSessionRevoked,
  recordUserSession,
  sessionIdFromPayload,
} from './session-tracking.helper';
import { resolveLockoutPolicy } from '../security/lockout-policy.helper';

/**
 * JWT Authentication Strategy for Supabase
 *
 * Validates JWT tokens issued by Supabase Auth.
 * The JWT secret is found in your Supabase project settings:
 * Settings > API > JWT Secret
 *
 * Required environment variable:
 * - SUPABASE_JWT_SECRET: The JWT secret from Supabase project settings
 */
@Injectable()
export class SupabaseStrategy extends PassportStrategy(Strategy) {
  private readonly logger = new Logger(SupabaseStrategy.name);

  constructor(private readonly prisma: PrismaService) {
    const jwtSecret = process.env.SUPABASE_JWT_SECRET;

    if (!jwtSecret) {
      throw new UnauthorizedException(
        'SUPABASE_JWT_SECRET environment variable is required. ' +
          'Find it in Supabase Dashboard: Settings > API > JWT Secret',
      );
    }

    // Supabase mints access tokens with audience "authenticated" and an
    // issuer of "<project-url>/auth/v1". Validate both so tokens signed for a
    // different audience/project (or anon tokens) are rejected by passport-jwt.
    const supabaseUrl =
      process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;

    // SEC-5 (owner-approved 2026-06-10): the issuer check is a hard boot
    // requirement, like the JWT secret above. Without it, a token from a
    // DIFFERENT Supabase project sharing the same secret (misconfigured
    // staging/prod split) would be accepted in any environment that forgot
    // the variable — fail fast instead of silently skipping the check.
    if (!supabaseUrl) {
      throw new UnauthorizedException(
        'SUPABASE_URL environment variable is required so the JWT issuer ' +
          'is always validated. Set it to the Supabase project URL.',
      );
    }
    const issuer = `${supabaseUrl.replace(/\/$/, '')}/auth/v1`;

    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: jwtSecret,
      audience: 'authenticated',
      issuer,
      // F-075 (defense-in-depth): pin the accepted signing algorithm to HS256.
      // passport-jwt already defaults to HS256 for a string secret, so alg=none
      // and wrong-secret forgeries are rejected today; making the allowlist
      // explicit keeps it resilient if the verifying key ever changes (e.g. a
      // future move to JWKS) which could otherwise silently widen accepted algs.
      algorithms: ['HS256'],
    });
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
  async validate(payload: Record<string, unknown>) {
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

    // Look up tenant_id and account status from profiles table
    const userId = payload.sub as string;
    let tenant_id: string | null = null;
    let mustChangePassword = false;
    try {
      const profile = await this.prisma.profiles.findUnique({
        where: { id: userId },
        select: {
          tenant_id: true,
          status: true,
          updated_at: true,
          must_change_password: true,
        },
      });
      tenant_id = profile?.tenant_id ?? null;
      mustChangePassword = profile?.must_change_password === true;

      // Reject locked accounts — but check the tenant's configured unlock time.
      if (profile?.status === 'locked') {
        const { autoUnlockMinutes } = await resolveLockoutPolicy(
          this.prisma,
          userId,
        );
        const lockTime = (profile as { updated_at?: Date }).updated_at;
        const minutesSinceLock = lockTime
          ? (Date.now() - new Date(lockTime).getTime()) / 60000
          : 0;

        if (minutesSinceLock < autoUnlockMinutes) {
          this.logger.warn(
            `Locked account attempted API access: userId=${userId}`,
          );
          throw new UnauthorizedException(
            'Account is locked due to too many failed login attempts. Please try again later or contact your administrator.',
          );
        }
        // Auto-unlock: enough time has passed.
        // INV-CONTRACT-008: an UNPROJECTED row-returning Prisma call emits
        // `RETURNING <every model scalar>`, and `profiles.school_id` — declared
        // at schema.prisma:3785 — was DROPPED from the applied schema
        // (see the drop in applied-ddl.sql; it is restored only by the
        // unapplied 20260728084000 migration). Postgres answers 42703, the
        // catch below rethrows it as a fail-closed 401, and the status is never
        // flipped, so an account whose auto-unlock window has elapsed can NEVER
        // unlock. The explicit projection keeps school_id out of RETURNING.
        await this.prisma.profiles.update({
          where: { id: userId },
          data: { status: 'active' },
          select: { id: true },
        });
      }

      // R4-06: enforce account de-provisioning server-side. A suspended or
      // archived (or otherwise disabled) account keeps a valid Supabase JWT
      // until it expires; the only existing suspended/archived gate lived in
      // the portal SPA (useProfileManager), which never runs for the Flutter
      // app or any direct API caller. Fail closed here so a terminated
      // employee, revoked guardian, or compromised account holding a still-
      // valid Bearer token cannot reach ANY authenticated endpoint.
      const DISABLED_STATUSES = ['suspended', 'archived', 'disabled'];
      if (
        typeof profile?.status === 'string' &&
        DISABLED_STATUSES.includes(profile.status)
      ) {
        this.logger.warn(
          `Disabled account attempted API access: userId=${userId} status=${profile.status}`,
        );
        throw new UnauthorizedException(
          'Account is not active. Please contact your administrator.',
        );
      }

      // A decommissioned tenant must not authenticate. Without this the
      // platform's "remove this school" button set a flag nothing read — see
      // tenant-active.guard.ts.
      await assertTenantActive(this.prisma, profile?.tenant_id);

      // Device-session revocation. "Sign out everywhere", the lockout path and
      // staff offboarding all deactivate user_sessions rows; without this check
      // a revoked session's still-valid Bearer token kept working until it
      // expired, so those controls did nothing. A per-user logout cutoff also
      // covers sessions that were never registered by the optional login hook;
      // a newer JWT remains valid so re-authentication is never trapped.
      if (
        await isSessionRevoked(
          this.prisma,
          userId,
          sessionIdFromPayload(payload),
          typeof payload.iat === 'number' ? payload.iat : undefined,
          tenant_id,
        )
      ) {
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

    // Return user context for use in controllers via @Request() decorator
    return {
      sub: userId,
      userId,
      email: payload.email as string,
      role: payload.role as string,
      tenant_id,
      mustChangePassword,
      // Supabase's required session_id claim — lets the login hook record this
      // device session and lets revocation target one device.
      sessionId: sessionIdFromPayload(payload),
      iat: typeof payload.iat === 'number' ? payload.iat : undefined,
      exp: typeof payload.exp === 'number' ? payload.exp : undefined,
      amr: Array.isArray(payload.amr) ? payload.amr : undefined,
      appMetadata: payload.app_metadata,
      userMetadata: payload.user_metadata,
    };
  }
}
