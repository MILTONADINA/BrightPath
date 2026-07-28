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
import { resolveAuthenticatedUserId } from '../common/guards/subscription-tenant-resolver';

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
 * factor (`user_mfa.is_enabled = true AND verified_at IS NOT NULL`) — enabling
 * without completing the verification challenge is not compliance, because the
 * secret has never been proven to reach the user's device.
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
    const exempt = this.reflector.getAllAndOverride<boolean>(
      ALLOW_WITHOUT_MFA_KEY,
      [context.getHandler(), context.getClass()],
    );
    if (exempt) return true;

    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const request = context
      .switchToHttp()
      .getRequest<Request & { user?: { sub?: string; tenant_id?: string } }>();

    const userId =
      request.user?.sub ??
      resolveAuthenticatedUserId(
        typeof request.headers?.authorization === 'string'
          ? request.headers.authorization
          : undefined,
      );
    // No / invalid token → fall through to SupabaseGuard, which fails closed on
    // unauthenticated access. Answering 403 MFA_REQUIRED here would leak that
    // the tenant enforces MFA to an unauthenticated caller.
    if (!userId) return true;

    try {
      const tenantId = await this.resolveTenantId(request, userId);
      if (!tenantId) return true;

      const settings = await this.prisma.tenant_security_settings.findUnique({
        where: { tenant_id: tenantId },
        select: { require_mfa: true },
      });
      if (settings?.require_mfa !== true) return true;

      const factor = await this.prisma.user_mfa.findFirst({
        where: {
          user_id: userId,
          is_enabled: true,
          verified_at: { not: null },
        },
        select: { id: true },
      });
      if (factor) return true;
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
      `Blocked API access for user ${userId}: tenant requires MFA and no ` +
        `verified second factor is enrolled`,
    );
    throw new ForbiddenException({
      statusCode: 403,
      error: 'Forbidden',
      code: 'MFA_REQUIRED',
      message:
        'Your school requires two-factor authentication. Set it up in ' +
        'Security settings to continue.',
    });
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
