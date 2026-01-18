import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Query,
  UseGuards,
  Request,
} from '@nestjs/common';
import { SupabaseGuard } from './supabase.guard';
import { RolesGuard } from './roles.guard';
import { Roles, UserRole } from './roles.decorator';
import { PrismaService } from '../prisma/prisma.service';

interface AuthenticatedRequest extends Request {
  user: { sub: string; tenant_id?: string };
}

/**
 * Auth Controller
 * Handles authentication-related operations: identity, username, impersonation, permissions
 */
@Controller('auth')
@UseGuards(SupabaseGuard)
export class AuthController {
  constructor(private readonly prisma: PrismaService) {}

  // ============ PERMISSIONS ============

  @Post('permissions/check')
  async checkPermission(
    @Request() req: AuthenticatedRequest,
    @Body()
    data: {
      userId?: string;
      action: string;
      entityType?: string;
      entityId?: string;
    },
  ) {
    const userId = data.userId || req.user.sub;

    try {
      const roles = await this.prisma.$queryRaw<Array<{ role: string }>>`
        SELECT role FROM user_roles WHERE user_id = ${userId}
      `;

      const userRoles = roles.map((r) => r.role);
      const adminRoles = [
        'platform_admin',
        'super_admin',
        'admin',
        'owner',
        'principal',
      ];
      const teacherRoles = ['teacher', 'hod'];

      const isAdmin = userRoles.some((r) => adminRoles.includes(r || ''));
      const isTeacher = userRoles.some((r) => teacherRoles.includes(r || ''));

      let allowed = false;
      if (isAdmin) {
        allowed = true;
      } else if (isTeacher) {
        const teacherActions = ['read', 'create', 'update'];
        const teacherResources = ['grades', 'attendance', 'assessments'];
        allowed =
          teacherActions.some((a) => data.action.includes(a)) &&
          teacherResources.some((r) => data.action.includes(r));
      }

      return { allowed, roles: userRoles };
    } catch {
      return { allowed: false, roles: [] };
    }
  }

  // ============ IDENTITY ============

  @Get('identity/:userId')
  async getIdentityById(@Param('userId') userId: string) {
    try {
      const result = await this.prisma.$queryRaw<
        Array<{ id: string; username: string }>
      >`
        SELECT id, username FROM user_identity WHERE user_id = ${userId} LIMIT 1
      `;
      return result?.[0] || null;
    } catch {
      return null;
    }
  }

  @Get('identity/by-username')
  async getIdentityByUsername(@Query('username') username: string) {
    try {
      const result = await this.prisma.$queryRaw<
        Array<{ id: string; user_id: string; username: string }>
      >`
        SELECT id, user_id, username FROM user_identity WHERE username = ${username} LIMIT 1
      `;
      return result?.[0] || null;
    } catch {
      return null;
    }
  }

  @Post('identity/set-username')
  async setUsername(
    @Request() req: AuthenticatedRequest,
    @Body() data: { userId?: string; username: string },
  ) {
    const userId = data.userId || req.user.sub;
    const tenantId = req.user.tenant_id || '';
    const canonicalUsername = data.username.toLowerCase();

    try {
      await this.prisma.$executeRaw`
        INSERT INTO user_identity (user_id, username, canonical_username, tenant_id, created_at)
        VALUES (${userId}, ${data.username}, ${canonicalUsername}, ${tenantId}, NOW())
        ON CONFLICT (user_id) DO UPDATE SET username = ${data.username}, canonical_username = ${canonicalUsername}
      `;
      return { success: true };
    } catch {
      return { success: false };
    }
  }

  @Post('identity/:userId/reauth')
  triggerReauth(@Param('_userId') _userId: string) {
    return { success: true, message: 'Re-authentication required' };
  }

  // ============ USERNAME ============

  @Get('username/exists')
  async checkUsernameExists(@Query('username') username: string) {
    try {
      const result = await this.prisma.$queryRaw<Array<{ id: string }>>`
        SELECT id FROM user_identity WHERE username = ${username} LIMIT 1
      `;
      return { exists: (result?.length || 0) > 0 };
    } catch {
      return { exists: false };
    }
  }

  @Post('username/validate')
  async validateUsername(@Body() data: { username: string }) {
    const username = data.username;
    const isValidFormat = /^[a-zA-Z0-9_]{3,20}$/.test(username);

    if (!isValidFormat) {
      return {
        valid: false,
        available: false,
        error: 'Username must be 3-20 characters, alphanumeric or underscore',
      };
    }

    try {
      const result = await this.prisma.$queryRaw<Array<{ id: string }>>`
        SELECT id FROM user_identity WHERE username = ${username} LIMIT 1
      `;
      return {
        valid: true,
        available: (result?.length || 0) === 0,
        error: (result?.length || 0) > 0 ? 'Username already taken' : null,
      };
    } catch {
      return { valid: true, available: true, error: null };
    }
  }

  @Post('username/lookup-email')
  async lookupEmailByUsername(@Body() data: { username: string }) {
    try {
      const result = await this.prisma.$queryRaw<Array<{ email: string }>>`
        SELECT u.email FROM user_identity ui
        JOIN auth.users u ON ui.user_id = u.id::text
        WHERE ui.username = ${data.username}
        LIMIT 1
      `;
      if (result?.[0]?.email) {
        return { email: result[0].email };
      }
      return { error: 'Username not found' };
    } catch {
      return { error: 'Lookup failed' };
    }
  }

  // ============ IMPERSONATION ============

  @Post('impersonation/start')
  @UseGuards(RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.OWNER)
  async startImpersonation(
    @Request() req: AuthenticatedRequest,
    @Body() data: { targetUserId: string; reason: string },
  ) {
    const adminId = req.user.sub;
    const tenantId = req.user.tenant_id || '';

    try {
      const result = await this.prisma.$queryRaw<Array<{ id: string }>>`
        INSERT INTO impersonation_logs (admin_id, target_user_id, reason, started_at, tenant_id, created_at)
        VALUES (${adminId}, ${data.targetUserId}, ${data.reason}, NOW(), ${tenantId}, NOW())
        RETURNING id
      `;

      const sessionId = result?.[0]?.id;
      return {
        session: {
          id: sessionId,
          admin_id: adminId,
          target_user_id: data.targetUserId,
          started_at: new Date(),
        },
        token: `impersonation_${sessionId}`,
      };
    } catch {
      return { error: 'Failed to start impersonation' };
    }
  }

  @Post('impersonation/:sessionId/end')
  @UseGuards(RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.OWNER)
  async endImpersonation(
    @Param('sessionId') sessionId: string,
    @Body() _data: { notes?: string },
  ) {
    try {
      await this.prisma.$executeRaw`
        UPDATE impersonation_logs SET ended_at = NOW() WHERE id = ${sessionId}
      `;
      return { success: true };
    } catch {
      return { success: false };
    }
  }

  @Post('impersonation/:sessionId/log-action')
  @UseGuards(RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.OWNER)
  async logImpersonationAction(
    @Param('sessionId') sessionId: string,
    @Body() data: { action: string; details?: string },
  ) {
    try {
      await this.prisma.$executeRaw`
        INSERT INTO audit_logs (user_id, action, details, tenant_id, created_at)
        VALUES (${sessionId}, ${'impersonation.' + data.action}, ${JSON.stringify({ details: data.details })}::jsonb, '', NOW())
      `;
      return { success: true };
    } catch {
      return { success: true };
    }
  }
}
