import { ExecutionContext, Injectable, Logger, Optional } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AuthGuard } from '@nestjs/passport';
import type { Request } from 'express';
import { IS_PUBLIC_KEY } from './public.decorator';
import { AuthenticatedRequest } from './authenticated-request.interface';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { hasValidatedBffPrincipal } from './bff-request-intake.guard';
import { stampCredentialChannel } from './web-credentials/credential-channel';
import { PrismaService } from '../prisma/prisma.service';
import { admitTenantSession } from '../domain-persistence/tenant-archive-admission.helper';
import { adoptCarriedSnapshot } from './request-authorization-snapshot.helper';

@Injectable()
export class SupabaseGuard extends AuthGuard('jwt') {
  private readonly logger = new Logger(SupabaseGuard.name);

  constructor(
    private reflector: Reflector,
    // FR-011: archive admission reads the lifecycle store; absent => fail closed.
    @Optional() private readonly prisma?: PrismaService,
  ) {
    super();
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<Request>();
    // Not a caller-controlled flag or merely request.user. Only the preceding
    // BFF intake can register this exact request/principal pair.
    if (hasValidatedBffPrincipal(request)) {
      stampCredentialChannel(request); // Feature 42 FR-004: 'BFF_SESSION'.
      this.assertSyncReplayIdentity(context);
      await admitTenantSession(
        this.prisma,
        context.switchToHttp().getRequest(),
      );
      return true;
    }
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    // For @Public routes, authentication is optional: a request with no
    // credentials is allowed through as anonymous (request.user stays
    // undefined). However, if a caller DOES supply an Authorization header we
    // must validate it — a present-but-invalid/expired token is a real auth
    // failure and the rejection is allowed to propagate. We never silently
    // accept a bad token as "anonymous".
    if (isPublic) {
      const req = context.switchToHttp().getRequest<Request>();
      if (!this.hasAuthorizationHeader(req)) {
        // No credentials supplied — allow anonymous access.
        return true;
      }
      // Credentials supplied — validate them; let failures propagate.
    }

    // For non-public routes authentication is required. Public routes that
    // supplied a token also arrive here so the token is validated instead of
    // silently being treated as anonymous.
    const authenticated = (await super.canActivate(context)) as boolean;
    if (authenticated) {
      stampCredentialChannel(context.switchToHttp().getRequest()); // FR-004: 'BEARER'.
      this.assertSyncReplayIdentity(context);
      await admitTenantSession(
        this.prisma,
        context.switchToHttp().getRequest(),
      );
    }
    return authenticated;
  }

  /**
   * FR-014: runs right after authentication. A BFF principal's snapshot is
   * attached to this request (the strategy took it during token validation);
   * a bearer request already carries the one the strategy attached. The
   * queued-tenant check then compares against the snapshot's live profile
   * tenant, never a header or a token claim.
   */
  private assertSyncReplayIdentity(context: ExecutionContext): void {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const snapshot = adoptCarriedSnapshot(request);
    const queuedUserId = request.headers?.['x-sync-user-id'];
    if (queuedUserId !== undefined) {
      const authenticatedUserId = request.user?.sub ?? request.user?.userId;
      if (
        typeof queuedUserId !== 'string' ||
        queuedUserId.length === 0 ||
        queuedUserId !== authenticatedUserId
      ) {
        this.logger.warn(
          `Sync user context mismatch: JWT=${authenticatedUserId ?? 'null'}, queued=${String(queuedUserId)}`,
        );
        throw new DomainException(
          ErrorCode.SYNC_USER_CONTEXT_MISMATCH,
          'Sync user context mismatch',
        );
      }
    }

    const queuedTenantId = request.headers?.['x-tenant-id'];
    if (queuedTenantId !== undefined) {
      const authenticatedTenantId = snapshot
        ? (snapshot.principalTenantId ?? undefined)
        : request.user?.tenant_id;
      if (
        typeof queuedTenantId !== 'string' ||
        queuedTenantId.length === 0 ||
        queuedTenantId !== authenticatedTenantId
      ) {
        this.logger.warn(
          `Sync tenant context mismatch: JWT=${authenticatedTenantId ?? 'null'}, queued=${String(queuedTenantId)}`,
        );
        throw new DomainException(
          ErrorCode.SYNC_TENANT_CONTEXT_MISMATCH,
          'Sync tenant context mismatch',
        );
      }
    }
  }

  private hasAuthorizationHeader(req: Request | undefined): boolean {
    const header = req?.headers?.authorization;
    return typeof header === 'string' && header.trim().length > 0;
  }
}
