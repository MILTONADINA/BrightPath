import {
  Controller,
  Post,
  Body,
  Param,
  UseGuards,
  Request,
  Logger,
  ForbiddenException,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { IsOptional, IsString } from 'class-validator';
import { Throttle } from '@nestjs/throttler';
import { SkipSubscription } from '../common/decorators/skip-subscription.decorator';
import { SupabaseGuard } from './supabase.guard';
import { RolesGuard } from './roles.guard';
import { Roles, UserRole } from './roles.decorator';
import { getRoleLevel } from './app-roles';
import { PrismaService } from '../prisma/prisma.service';
import {
  StartImpersonationDto,
  LogImpersonationActionDto,
} from './dto/auth.dto';

class EndImpersonationDto {
  @IsOptional() @IsString() notes?: string;
}

interface AuthenticatedRequest extends Request {
  user: { sub: string; tenant_id?: string };
}

@ApiTags('Auth')
@ApiBearerAuth('supabase-jwt')
@Controller('auth')
@SkipSubscription()
@UseGuards(SupabaseGuard)
export class AuthImpersonationController {
  private readonly logger = new Logger(AuthImpersonationController.name);
  constructor(private readonly prisma: PrismaService) {}

  @Throttle({ long: { ttl: 60000, limit: 3 } })
  @Post('impersonation/start')
  @ApiOperation({ summary: 'Start impersonation session' })
  @UseGuards(RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.OWNER)
  async startImpersonation(
    @Request() req: AuthenticatedRequest,
    @Body() data: StartImpersonationDto,
  ) {
    const adminId = req.user.sub;
    const tenantId = req.user.tenant_id || '';
    try {
      const targetProfile = await this.prisma.profiles.findUnique({
        where: { id: data.targetUserId },
        select: { tenant_id: true },
      });
      if (!targetProfile || targetProfile.tenant_id !== tenantId)
        throw new ForbiddenException(
          'Cannot impersonate user from different tenant',
        );
      const impersonatorRoles = await this.prisma.$queryRaw<
        Array<{ role: string }>
      >`SELECT role FROM user_roles WHERE user_id = ${adminId}`;
      const targetRoles = await this.prisma.$queryRaw<
        Array<{ role: string }>
      >`SELECT role FROM user_roles WHERE user_id = ${data.targetUserId}`;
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
      this.logger.error(
        'startImpersonation failed',
        (error as Error)?.message || error,
      );
      return { error: 'Failed to start impersonation' };
    }
  }

  @Post('impersonation/:sessionId/end')
  @ApiOperation({ summary: 'End impersonation session' })
  @UseGuards(RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.OWNER)
  async endImpersonation(
    @Param('sessionId') sessionId: string,
    @Body() _data: EndImpersonationDto,
  ) {
    try {
      const session = await this.prisma.$queryRaw<
        Array<{ expires_at: Date | null; ended_at: Date | null }>
      >`
        SELECT expires_at, ended_at FROM impersonation_logs WHERE id = ${sessionId} LIMIT 1
      `;
      if (
        session?.[0]?.expires_at &&
        new Date(session[0].expires_at) < new Date()
      )
        return {
          success: false,
          error: 'Impersonation session has already expired',
        };
      if (session?.[0]?.ended_at)
        return {
          success: false,
          error: 'Impersonation session has already ended',
        };
      await this.prisma
        .$executeRaw`UPDATE impersonation_logs SET ended_at = NOW() WHERE id = ${sessionId}`;
      return { success: true };
    } catch (error) {
      this.logger.error(
        'endImpersonation failed',
        (error as Error)?.message || error,
      );
      return { success: false };
    }
  }

  @Post('impersonation/:sessionId/log-action')
  @ApiOperation({ summary: 'Log an action during impersonation' })
  @UseGuards(RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.OWNER)
  async logImpersonationAction(
    @Param('sessionId') sessionId: string,
    @Body() data: LogImpersonationActionDto,
  ) {
    try {
      const session = await this.prisma.$queryRaw<
        Array<{ expires_at: Date | null; ended_at: Date | null }>
      >`
        SELECT expires_at, ended_at FROM impersonation_logs WHERE id = ${sessionId} LIMIT 1
      `;
      if (!session?.[0])
        throw new ForbiddenException('Impersonation session not found');
      if (session[0].ended_at)
        throw new ForbiddenException('Impersonation session has already ended');
      if (session[0].expires_at && new Date(session[0].expires_at) < new Date())
        throw new ForbiddenException('Impersonation session has expired');
      await this.prisma.$executeRaw`
        INSERT INTO audit_logs (user_id, action, details, tenant_id, created_at)
        VALUES (${sessionId}, ${'impersonation.' + data.action}, ${JSON.stringify({ details: data.details })}::jsonb, '', NOW())
      `;
      return { success: true };
    } catch (error) {
      if (error instanceof ForbiddenException) throw error;
      this.logger.error(
        'logImpersonationAction failed',
        (error as Error)?.message || error,
      );
      return { success: false, error: 'Failed to log impersonation action' };
    }
  }
}
