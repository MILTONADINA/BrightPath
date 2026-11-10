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
import { ALLOW_DURING_TENANT_RESTRICTION_KEY } from './allow-during-tenant-restriction.decorator';
import { isTenantRestrictedAt } from './tenant-restriction-state';
import { PrismaService } from '../prisma/prisma.service';
import {
  resolveAuthenticatedPrincipal,
  unverifiable,
} from '../common/guards/subscription-tenant-resolver';
import { ErrorCode } from '../common/errors/error-codes';

/**
 * TenantRestrictionGuard — feature-36 FR-023 (BP-TENANT-RESTRICT-001).
 *
 * An operator restriction stops NEW dependent operations of the tenant at the
 * request boundary, while the tenant's users can still authenticate. Routes
 * marked @AllowDuringTenantRestriction() (sign-out, forced-password
 * acknowledgement, 2FA and MFA verification) and @Public() routes stay open.
 * Nothing is deleted, and a lift at its effective time re-admits every route.
 *
 * Registered as a GLOBAL APP_GUARD (like MustChangePasswordGuard), so it runs
 * before controller-scoped guards. It resolves the caller's tenant from the
 * verified identity and the profile row, never from a client-chosen value.
 * Restriction is read on every request; an unreadable tenant or restriction
 * state fails closed with 503, never open.
 */
@Injectable()
export class TenantRestrictionGuard implements CanActivate {
  private readonly logger = new Logger(TenantRestrictionGuard.name);

  constructor(
    private readonly reflector: Reflector,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const allowed = this.reflector.getAllAndOverride<boolean>(
      ALLOW_DURING_TENANT_RESTRICTION_KEY,
      [context.getHandler(), context.getClass()],
    );
    if (allowed) return true;

    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const request = context
      .switchToHttp()
      .getRequest<Request & { user?: { sub?: string } }>();

    const bearer = await resolveAuthenticatedPrincipal(request);
    if (bearer.status === 'unverifiable') throw unverifiable();
    const userId =
      request.user?.sub ??
      (bearer.status === 'verified' ? bearer.userId : undefined);
    // No principal: the controller-scoped auth guard refuses the request.
    if (!userId) return true;

    let tenantId: string | null | undefined;
    try {
      const profile = await this.prisma.profiles.findUnique({
        where: { id: userId },
        select: { tenant_id: true },
      });
      tenantId = profile?.tenant_id ?? null;
    } catch {
      throw this.unavailable('tenant lookup failed');
    }
    // A platform admin carries no tenant and is not restricted by a tenant.
    if (!tenantId) return true;

    let restricted: boolean;
    try {
      restricted = await isTenantRestrictedAt(
        this.prisma,
        tenantId,
        new Date(),
      );
    } catch {
      throw this.unavailable('restriction read failed');
    }
    if (restricted) {
      this.logger.warn('Blocked dependent operation: tenant restricted');
      throw new ForbiddenException({
        statusCode: 403,
        error: 'Forbidden',
        code: ErrorCode.TENANT_RESTRICTED,
        message:
          'Your organisation is restricted. You can still sign out and secure your account.',
      });
    }
    return true;
  }

  private unavailable(reason: string): ServiceUnavailableException {
    this.logger.error(`Tenant restriction check unavailable: ${reason}`);
    return new ServiceUnavailableException({
      statusCode: 503,
      error: 'Service Unavailable',
      code: ErrorCode.TENANT_RESTRICTION_UNAVAILABLE,
      message: 'Unable to verify tenant status. Please try again.',
    });
  }
}
