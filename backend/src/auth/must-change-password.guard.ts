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
  type RequestAuthorizationSnapshot,
  requestAuthorizationSnapshot,
  SnapshotUnavailableError,
} from './request-authorization-snapshot.helper';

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
 * undefined. FR-014: it reads the flag from the request's immutable
 * authorization snapshot (request-authorization-snapshot.helper.ts), which it
 * builds lazily from the verified bearer or BFF principal when it is the first
 * guard to need it; the strategy and RolesGuard then read the same object.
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

    const request = context.switchToHttp().getRequest<Request>();

    // FR-014: the flag comes from the request's single immutable snapshot of
    // live state (built lazily from the authenticated subject), never from a
    // separately cached request.user field or a second profile read. A bearer
    // that cannot be verified is refused inside the resolver, never skipped.
    let snapshot: RequestAuthorizationSnapshot | null;
    try {
      snapshot = await requestAuthorizationSnapshot(this.prisma, request);
    } catch (error) {
      if (!(error instanceof SnapshotUnavailableError)) throw error;
      // The snapshot is an authorization input. SupabaseGuard can prove who
      // the caller is, but it cannot prove that a valid caller is permitted
      // past a forced-password boundary when the live read fails.
      this.logger.error(
        `Forced-password policy lookup failed: ${error.reason}`,
      );
      throw new ServiceUnavailableException({
        statusCode: 503,
        error: 'Service Unavailable',
        code: 'PASSWORD_POLICY_UNAVAILABLE',
        message: 'Unable to verify password policy. Please try again.',
      });
    }
    // No credential at all → SupabaseGuard fails closed.
    if (!snapshot) return true;

    if (snapshot.profile.mustChangePassword) this.reject(snapshot.subjectId);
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
