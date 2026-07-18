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

@Injectable()
export class ImpersonationService {
  private readonly logger = new Logger(ImpersonationService.name);
  constructor(private readonly prisma: PrismaService) {}

  async startImpersonation(
    adminId: string,
    tenantId: string,
    data: StartImpersonationDto,
  ) {
    try {
      const targetProfile = await this.prisma.profiles.findUnique({
        where: { id: data.targetUserId },
        select: { tenant_id: true },
      });
      if (!targetProfile || targetProfile.tenant_id !== tenantId)
        throw new ForbiddenException(
          'Cannot impersonate user from different tenant',
        );
      // Authority MUST be judged within THIS tenant (+ global/null-tenant roles),
      // never across tenants: a multi-tenant caller who holds a higher-authority
      // role in a DIFFERENT tenant would otherwise get a lower (stronger) level
      // here and impersonate higher-privileged users in a tenant they only
      // lightly admin. Scoping excludes other tenants' roles but keeps platform
      // roles (tenant_id IS NULL) that legitimately apply everywhere.
      const impersonatorRoles = await this.prisma.$queryRaw<
        Array<{ role: string }>
      >`SELECT role FROM user_roles WHERE user_id = ${adminId} AND (tenant_id = ${tenantId}::uuid OR tenant_id IS NULL)`;
      const targetRoles = await this.prisma.$queryRaw<
        Array<{ role: string }>
      >`SELECT role FROM user_roles WHERE user_id = ${data.targetUserId} AND (tenant_id = ${tenantId}::uuid OR tenant_id IS NULL)`;
      const impersonatorLevel = Math.min(
        ...impersonatorRoles.map((r) => getRoleLevel(r.role)),
        Infinity,
      );
      const targetLevel = Math.min(
        ...targetRoles.map((r) => getRoleLevel(r.role)),
        Infinity,
      );
      if (targetLevel <= impersonatorLevel) {
        this.logger.warn(
          `Impersonation blocked: admin ${adminId} (level ${impersonatorLevel}) attempted to impersonate ${data.targetUserId} (level ${targetLevel})`,
        );
        throw new ForbiddenException(
          'Cannot impersonate a user with equal or higher authority than your own role',
        );
      }
      const expiresAt = new Date(Date.now() + 60 * 60 * 1000);
      const result = await this.prisma.$queryRaw<Array<{ id: string }>>`
        INSERT INTO impersonation_logs (admin_id, target_user_id, reason, started_at, expires_at, tenant_id, created_at)
        VALUES (${adminId}, ${data.targetUserId}, ${data.reason}, NOW(), ${expiresAt}, ${tenantId}, NOW())
        RETURNING id
      `;
      const sessionId = result?.[0]?.id;
      return {
        session: {
          id: sessionId,
          admin_id: adminId,
          target_user_id: data.targetUserId,
          started_at: new Date(),
          expires_at: expiresAt,
        },
        token: `impersonation_${sessionId}`,
      };
    } catch (error) {
      if (error instanceof ForbiddenException) throw error;
      // SG-29/BDB-12/F-035: a failed impersonation_logs audit write is a genuine
      // 500 — surface it like the sibling methods instead of a 200 soft-error.
      this.logger.error(
        'startImpersonation failed',
        (error as Error)?.message || error,
      );
      throw new InternalServerErrorException('Failed to start impersonation');
    }
  }

  async endImpersonation(sessionId: string, adminId: string, tenantId: string) {
    try {
      const session = await this.prisma.$queryRaw<
        Array<{ expires_at: Date | null; ended_at: Date | null }>
      >`
        SELECT expires_at, ended_at FROM impersonation_logs WHERE id = ${sessionId} AND admin_id = ${adminId} AND tenant_id = ${tenantId} LIMIT 1
      `;
      // SG-29/BDB-12/F-035: surface these as proper 4xx, not 200+success:false.
      if (!session?.[0])
        throw new NotFoundException('Impersonation session not found');
      if (session[0].expires_at && new Date(session[0].expires_at) < new Date())
        throw new BadRequestException(
          'Impersonation session has already expired',
        );
      if (session[0].ended_at)
        throw new BadRequestException(
          'Impersonation session has already ended',
        );
      await this.prisma
        .$executeRaw`UPDATE impersonation_logs SET ended_at = NOW() WHERE id = ${sessionId} AND admin_id = ${adminId} AND tenant_id = ${tenantId}`;
      return { success: true };
    } catch (error) {
      // Preserve the 4xx guards above; only unexpected failures become 500.
      if (
        error instanceof NotFoundException ||
        error instanceof BadRequestException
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
        Array<{ expires_at: Date | null; ended_at: Date | null }>
      >`
        SELECT expires_at, ended_at FROM impersonation_logs WHERE id = ${sessionId} AND admin_id = ${adminId} AND tenant_id = ${tenantId} LIMIT 1
      `;
      if (!session?.[0])
        throw new ForbiddenException('Impersonation session not found');
      if (session[0].ended_at)
        throw new ForbiddenException('Impersonation session has already ended');
      if (session[0].expires_at && new Date(session[0].expires_at) < new Date())
        throw new ForbiddenException('Impersonation session has expired');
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
