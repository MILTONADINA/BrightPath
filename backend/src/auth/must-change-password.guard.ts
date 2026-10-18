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
import { ALLOW_PASSWORD_CHANGE_KEY } from './allow-password-change.decorator';
import { PrismaService } from '../prisma/prisma.service';
import {
  resolveAuthenticatedPrincipal,
  unverifiable,
} from '../common/guards/subscription-tenant-resolver';

/**
 * MustChangePasswordGuard — enforces the forced-password-change flag
 * (profiles.must_change_password) SERVER-SIDE for every surface.
 *
 * Admins set must_change_password when issuing a temporary password. Until now
 * the flag was honoured ONLY by the portal SPA (ProtectedRoute), so the Flutter
 * app and any direct Bearer-token caller reached every endpoint while still
 * holding the temp credential. This guard closes that hole: a flagged principal
 * is 403'd (code FORCE_PASSWORD_CHANGE) on every route EXCEPT the allowlist —
 * @Public() routes and routes marked @AllowPasswordChange() (profile/password
 * read, logout, and the password-changed acknowledgement). The allowlist is why
 * a flagged user is never locked out of clearing the flag.
 *
 * Registered as a GLOBAL APP_GUARD, so it runs BEFORE the controller-scoped
 * SupabaseGuard/RolesGuard — at guard time `request.user` is usually still
 * undefined. It therefore resolves the flag straight from the verified bearer
 * JWT + profile (mirroring SubscriptionGuard), while still preferring a
 * populated `request.user.mustChangePassword` fast path when one exists.
 */
@Injectable()
export class MustChangePasswordGuard implements CanActivate {
  private readonly logger = new Logger(MustChangePasswordGuard.name);

  constructor(
    private readonly reflector: Reflector,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    // Allowlist: routes the user needs to clear the flag or that require no
    // auth at all always pass. Fail OPEN only here.
    const allowed = this.reflector.getAllAndOverride<boolean>(
      ALLOW_PASSWORD_CHANGE_KEY,
      [context.getHandler(), context.getClass()],
    );
    if (allowed) return true;

    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const request = context.switchToHttp().getRequest<
      Request & {
        user?: { sub?: string; mustChangePassword?: boolean };
      }
    >();

    // Fast path: an upstream auth guard already populated request.user.
    const principal = request.user;
    if (principal?.sub) {
      if (principal.mustChangePassword) this.reject(principal.sub);
      return true;
    }

    // Global-guard path: verify the bearer JWT ourselves and read the flag.
    const bearer = await resolveAuthenticatedPrincipal(request);
    // No bearer → SupabaseGuard fails closed. A bearer that cannot be verified
    // (bad token or JWKS outage) is refused here, never skipped.
    if (bearer.status === 'absent') return true;
    if (bearer.status === 'unverifiable') throw unverifiable();
    const userId = bearer.userId;

    let profile: { must_change_password: boolean | null } | null;
    try {
      profile = await this.prisma.profiles.findUnique({
        where: { id: userId },
        select: { must_change_password: true },
      });
    } catch (error) {
      // This lookup is an authorization input. SupabaseGuard can prove who the
      // caller is, but it cannot prove that a valid caller is permitted past a
      // forced-password boundary when this query fails.
      this.logger.error(
        `Forced-password policy lookup failed for user ${userId}: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
      throw new ServiceUnavailableException({
        statusCode: 503,
        error: 'Service Unavailable',
        code: 'PASSWORD_POLICY_UNAVAILABLE',
        message: 'Unable to verify password policy. Please try again.',
      });
    }

    if (profile?.must_change_password) this.reject(userId);
    return true;
  }

  private reject(userId: string): never {
    this.logger.warn(
      `Blocked API access for user ${userId}: password change required`,
    );
    throw new ForbiddenException({
      statusCode: 403,
      error: 'Forbidden',
      code: 'FORCE_PASSWORD_CHANGE',
      message: 'You must change your temporary password before continuing.',
    });
  }
}
