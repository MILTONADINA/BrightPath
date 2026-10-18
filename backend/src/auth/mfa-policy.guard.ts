import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import { IS_PUBLIC_KEY } from './public.decorator';
import { ALLOW_WITHOUT_MFA_KEY } from './allow-without-mfa.decorator';
import { PrismaService } from '../prisma/prisma.service';
import {
  resolveAuthenticatedPrincipal,
  unverifiable,
} from '../common/guards/subscription-tenant-resolver';
import { mfaSessionProof } from './mfa-session-proof.helper';
import { MFA_PROOF_MODE_KEY, MfaProofMode } from './mfa-proof.decorator';
import { loadVerifiedMfaFactor } from './user-mfa-version-fallback.helper';

/**
 * MfaPolicyGuard — enforces `tenant_security_settings.require_mfa` SERVER-SIDE.
 *
 * POST /security/settings persists require_mfa and GET echoes it back, so the
 * tenant's compliance screen showed "MFA required" as an active control. It was
 * read by nothing: the only reference outside the DTO was the settings service
 * returning it to the caller that had just written it. A tenant could switch
 * mandatory MFA on and every account in it kept full API access with a password
 * alone — on the portal, the Flutter app and any direct Bearer-token caller.
 *
 * A caller in a require_mfa tenant must hold an ENABLED and VERIFIED second
 * factor and must have completed a challenge in the CURRENT Supabase session.
 * Historical enrollment is not proof that a new password-authenticated session
 * completed MFA.
 *
 * Registered as a GLOBAL APP_GUARD (like MustChangePasswordGuard), so it runs
 * BEFORE the controller-scoped SupabaseGuard/RolesGuard and `request.user` is
 * usually still undefined. It therefore resolves the principal from the
 * verified bearer JWT itself, preferring a populated `request.user` when one
 * exists.
 *
 * Routes marked @AllowWithoutMfa() and @Public() always pass — that allowlist
 * is the only reason a non-compliant user can still reach the enrolment
 * endpoints and is not locked out of becoming compliant.
 */
@Injectable()
export class MfaPolicyGuard implements CanActivate {
  private readonly logger = new Logger(MfaPolicyGuard.name);

  constructor(
    private readonly reflector: Reflector,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const proofMode = this.reflector.getAllAndOverride<MfaProofMode>(
      MFA_PROOF_MODE_KEY,
      [context.getHandler(), context.getClass()],
    );
    const exempt = this.reflector.getAllAndOverride<boolean>(
      ALLOW_WITHOUT_MFA_KEY,
      [context.getHandler(), context.getClass()],
    );
    // A conditional proof marker wins over a broad exemption if both are ever
    // applied accidentally. Sensitive factor mutations must not become exempt.
    if (exempt && !proofMode) return true;

    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const request = context.switchToHttp().getRequest<
      Request & {
        user?: {
          sub?: string;
          tenant_id?: string;
          sessionId?: string | null;
        };
        params?: { userId?: string };
      }
    >();

    const bearerPrincipal = request.user?.sub
      ? undefined
      : await resolveAuthenticatedPrincipal(request);
    // A bearer that cannot be verified (bad token or JWKS outage) is refused:
    // skipping MFA for it would fail open if another guard then authenticates.
    if (bearerPrincipal?.status === 'unverifiable') throw unverifiable();
    const verified =
      bearerPrincipal?.status === 'verified' ? bearerPrincipal : undefined;
    const userId = request.user?.sub ?? verified?.userId;
    const sessionId = request.user?.sessionId ?? verified?.sessionId;
    // No bearer at all → SupabaseGuard fails closed on unauthenticated access.
    // Answering 403 MFA_REQUIRED here would leak that the tenant enforces MFA.
    if (!userId) return true;

    try {
      const tenantId = await this.resolveTenantId(request, userId);

      if (proofMode) {
        const targetUserId = request.params?.userId ?? userId;
        const targetFactor =
          proofMode === 'first-enrollment'
            ? await this.verifiedFactor(targetUserId)
            : undefined;
        // Bootstrap stays reachable. Only replacing a factor that was already
        // proven requires the current authenticated session's MFA proof.
        if (
          proofMode === 'first-enrollment' &&
          targetUserId === userId &&
          !targetFactor
        ) {
          return true;
        }

        const actorFactor =
          targetUserId === userId && targetFactor
            ? targetFactor
            : await this.verifiedFactor(userId);
        if (
          actorFactor?.verified_at &&
          sessionId &&
          (await this.hasSessionProof(
            userId,
            tenantId,
            sessionId,
            actorFactor.id,
            actorFactor.version,
            actorFactor.verified_at,
          ))
        ) {
          return true;
        }
      } else {
        if (!tenantId) return true;

        const settings = await this.prisma.tenant_security_settings.findUnique({
          where: { tenant_id: tenantId },
          select: { require_mfa: true },
        });
        if (settings?.require_mfa !== true) return true;

        const factor = await this.verifiedFactor(userId);
        if (
          factor?.verified_at &&
          sessionId &&
          (await this.hasSessionProof(
            userId,
            tenantId,
            sessionId,
            factor.id,
            factor.version,
            factor.verified_at,
          ))
        ) {
          return true;
        }
      }
    } catch (error) {
      // Fail CLOSED. A settings/factor lookup can fail while an unrelated API
      // dependency still works; allowing the request turns that partial outage
      // into a concrete mandatory-MFA bypass for password-only bearer tokens.
      this.logger.error(
        `MFA policy check could not be evaluated for user ${userId}: ` +
          `${error instanceof Error ? error.message : String(error)}`,
      );
      throw new ServiceUnavailableException({
        statusCode: 503,
        error: 'Service Unavailable',
        code: 'MFA_POLICY_UNAVAILABLE',
        message: 'Unable to verify MFA policy. Please try again.',
      });
    }

    this.logger.warn(
      `Blocked API access for user ${userId}: this session has no current ` +
        `second-factor proof${proofMode ? ' for an MFA mutation' : ''}`,
    );
    throw new ForbiddenException({
      statusCode: 403,
      error: 'Forbidden',
      code: 'MFA_REQUIRED',
      message: proofMode
        ? 'Complete two-factor verification before changing MFA settings.'
        : 'Your school requires two-factor authentication. Complete ' +
          'verification in Security settings to continue.',
    });
  }

  // INV-CONTRACT-008: `user_mfa.version` is added only by an UNAPPLIED
  // migration, so selecting it raised P2022 and the fail-closed catch above
  // turned EVERY MFA-enforced and MFA-settings route into a 503. The loader
  // reads the applied columns when the pending one is absent.
  private verifiedFactor(userId: string) {
    return loadVerifiedMfaFactor(this.prisma, userId);
  }

  private async hasSessionProof(
    userId: string,
    tenantId: string | null,
    sessionId: string,
    factorId: string,
    factorVersion: number,
    factorVerifiedAt: Date,
  ): Promise<boolean> {
    const session = await this.prisma.user_sessions.findFirst({
      where: {
        user_id: userId,
        tenant_id: tenantId,
        session_token: sessionId,
        is_active: true,
        ended_at: null,
      },
      select: { device_info: true },
    });
    const proof = mfaSessionProof(session?.device_info);
    return (
      !!proof &&
      proof.at >= factorVerifiedAt &&
      proof.factorId === factorId &&
      proof.factorVersion === factorVersion
    );
  }

  /**
   * Prefer the tenant already on the request; otherwise read it from the
   * profile. The JWT does not carry tenant_id, so at global-guard time this is
   * usually the profile lookup.
   */
  private async resolveTenantId(
    request: { user?: { tenant_id?: string } },
    userId: string,
  ): Promise<string | null> {
    if (request.user?.tenant_id) return request.user.tenant_id;
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    return profile?.tenant_id ?? null;
  }
}
