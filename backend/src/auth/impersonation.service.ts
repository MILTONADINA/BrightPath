import {
  Injectable,
  Logger,
  ForbiddenException,
  NotFoundException,
  BadRequestException,
  InternalServerErrorException,
} from '@nestjs/common';
import { getRoleLevel } from './app-roles';
import { PrismaService } from '../prisma/prisma.service';
import {
  StartImpersonationDto,
  LogImpersonationActionDto,
} from './dto/auth.dto';
import { resolveImpersonationAuthority } from './impersonation-authority.helper';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { endImpersonationSession } from './impersonation-lifecycle.helper';
import { DomainException } from '../common/errors/domain.exception';
import {
  assertSupportElevationNotExpired,
  computeSupportElevationExpiry,
  emitSupportElevationStartedAlert,
} from './security-principal-threat.helper';

/** Shared native/browser ceiling, applied only after scoped capability checks. */
export function assertImpersonationRoleCeiling(
  impersonatorRoles: readonly { role: string }[],
  targetRoles: readonly { role: string }[],
  logger: Pick<Logger, 'warn'>,
): void {
  const impersonatorLevel = Math.min(
    ...impersonatorRoles.map((r) => getRoleLevel(r.role)),
    Infinity,
  );
  const targetLevel = Math.min(
    ...targetRoles.map((r) => getRoleLevel(r.role)),
    Infinity,
  );
  if (targetLevel <= impersonatorLevel) {
    logger.warn('Impersonation blocked: target has equal or higher authority');
    throw new ForbiddenException(
      'Cannot impersonate a user with equal or higher authority than your own role',
    );
  }
}

@Injectable()
export class ImpersonationService {
  private readonly logger = new Logger(ImpersonationService.name);
  constructor(private readonly prisma: PrismaService) {}

  async startImpersonation(
    adminId: string,
    tenantId: string | undefined,
    data: StartImpersonationDto,
    allowGlobalPlatformAdmin = false,
  ) {
    try {
      const {
        impersonatorRoles,
        targetRoles,
        tenantId: effectiveTenantId,
      } = await resolveImpersonationAuthority(
        this.prisma,
        adminId,
        data.targetUserId,
        tenantId,
        allowGlobalPlatformAdmin,
      );
      assertImpersonationRoleCeiling(
        impersonatorRoles,
        targetRoles,
        this.logger,
      );
      // Feature 82 FR-011: expiry is mandatory, server-clocked and capped.
      const startedAt = new Date();
      const expiresAt = computeSupportElevationExpiry(startedAt);
      const result = await this.prisma.$queryRaw<Array<{ id: string }>>`
        INSERT INTO impersonation_logs (admin_id, target_user_id, reason, started_at, expires_at, tenant_id, created_at)
        VALUES (${adminId}, ${data.targetUserId}, ${data.reason}, ${startedAt}, ${expiresAt}, ${effectiveTenantId}, NOW())
        RETURNING id
      `;
      const sessionId = result?.[0]?.id;
      // The start signal is emitted before the session is handed out; with a bound
      // delivery seam a failed delivery fails the request (FR-011), never silently.
      await emitSupportElevationStartedAlert(this.logger, sessionId, expiresAt);
      return {
        session: {
          id: sessionId,
          admin_id: adminId,
          target_user_id: data.targetUserId,
          target_tenant_id: effectiveTenantId,
          started_at: startedAt,
          expires_at: expiresAt,
        },
        token: `impersonation_${sessionId}`,
      };
    } catch (error) {
      if (error instanceof ForbiddenException) throw error;
      if (error instanceof DomainException) throw error;
      // SG-29/BDB-12/F-035: a failed impersonation_logs audit write is a genuine
      // 500 — surface it like the sibling methods instead of a 200 soft-error.
      this.logger.error(
        'startImpersonation failed',
        (error as Error)?.message || error,
      );
      throw new InternalServerErrorException('Failed to start impersonation');
    }
  }

  async endImpersonation(
    sessionId: string,
    adminId: string,
    tenantId: string | undefined,
    scope?: ActorOrganizationScope,
    allowGlobalPlatformAdmin = false,
  ) {
    try {
      return await endImpersonationSession(
        this.prisma,
        sessionId,
        adminId,
        tenantId,
        scope,
        allowGlobalPlatformAdmin,
      );
    } catch (error) {
      // Preserve the 4xx guards above; only unexpected failures become 500.
      if (
        error instanceof NotFoundException ||
        error instanceof BadRequestException ||
        error instanceof ForbiddenException ||
        error instanceof DomainException
      )
        throw error;
      this.logger.error(
        'endImpersonation failed',
        (error as Error)?.message || error,
      );
      throw new InternalServerErrorException(
        'Failed to end impersonation session',
      );
    }
  }

  async logImpersonationAction(
    sessionId: string,
    adminId: string,
    tenantId: string,
    data: LogImpersonationActionDto,
  ) {
    try {
      const session = await this.prisma.$queryRaw<
        Array<{
          started_at: Date | null;
          expires_at: Date | null;
          ended_at: Date | null;
        }>
      >`
        SELECT started_at, expires_at, ended_at FROM impersonation_logs WHERE id = ${sessionId} AND admin_id = ${adminId} AND tenant_id = ${tenantId} LIMIT 1
      `;
      if (!session?.[0])
        throw new ForbiddenException('Impersonation session not found');
      if (session[0].ended_at)
        throw new ForbiddenException('Impersonation session has already ended');
      // FR-011: null expiry is no longer "non-expiring"; both fail closed.
      assertSupportElevationNotExpired(session[0], new Date());
      await this.prisma.$executeRaw`
        INSERT INTO audit_logs (user_id, action, resource_type, resource_id, changes, status, tenant_id, created_at)
        VALUES (
          ${adminId}::uuid,
          ${'impersonation.' + data.action},
          'impersonation',
          ${sessionId}::uuid,
          ${JSON.stringify({ details: data.details ?? null })}::jsonb,
          'success',
          ${tenantId}::uuid,
          NOW()
        )
      `;
      return { success: true };
    } catch (error) {
      if (error instanceof ForbiddenException) throw error;
      if (error instanceof DomainException) throw error;
      // SG-29/BDB-12/F-035: a failed audit write is a genuine 500.
      this.logger.error(
        'logImpersonationAction failed',
        (error as Error)?.message || error,
      );
      throw new InternalServerErrorException(
        'Failed to log impersonation action',
      );
    }
  }
}
