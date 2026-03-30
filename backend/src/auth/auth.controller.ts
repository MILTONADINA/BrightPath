import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  Param,
  Query,
  UseGuards,
  Request,
  Logger,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString } from 'class-validator';
import { Throttle, SkipThrottle } from '@nestjs/throttler';
import { SupabaseGuard } from './supabase.guard';
import { RolesGuard } from './roles.guard';
import { Roles, UserRole } from './roles.decorator';
import { Public } from './public.decorator';
import { PrismaService } from '../prisma/prisma.service';
import {
  CheckPermissionDto,
  DevAssignRoleDto,
  SetUsernameDto,
  ValidateUsernameDto,
  LookupEmailByUsernameDto,
  UpdateSessionSettingsDto,
  StartImpersonationDto,
  LogImpersonationActionDto,
} from './dto/auth.dto';

class EndImpersonationDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  notes?: string;
}

interface AuthenticatedRequest extends Request {
  user: { sub: string; tenant_id?: string };
}

/**
 * Auth Controller
 * Handles authentication-related operations: identity, username, impersonation, permissions
 */
@ApiTags('Auth')
@ApiBearerAuth('supabase-jwt')
@Controller('auth')
@UseGuards(SupabaseGuard)
export class AuthController {
  private readonly logger = new Logger(AuthController.name);

  constructor(private readonly prisma: PrismaService) {}

  // ============ PERMISSIONS ============

  @ApiOperation({ summary: 'Check user permissions' })
  @ApiResponse({ status: 201, description: 'Check user permissions' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  @Post('permissions/check')
  @ApiOperation({ summary: 'Check user permission' })
  async checkPermission(
    @Request() req: AuthenticatedRequest,
    @Body() data: CheckPermissionDto,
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
    } catch (error) {
      this.logger.error('checkPermission failed', error?.message || error);
      return { allowed: false, roles: [] };
    }
  }

  // ============ ROLES ============

  /**
   * Get current user's roles
   * Used by frontend to determine routing and permissions
   */
  @Get('roles')
  @ApiOperation({ summary: 'Get current user roles' })
  async getCurrentUserRoles(@Request() req: AuthenticatedRequest) {
    try {
      const userId = req.user.sub;
      const roles = await this.prisma.$queryRaw<Array<{ role: string }>>`
        SELECT role FROM user_roles WHERE user_id = ${userId}
      `;

      return { roles: roles.map((r) => r.role) };
    } catch (error) {
      this.logger.error('getCurrentUserRoles failed', error?.message || error);
      return { roles: [] };
    }
  }

  /**
   * [DEV ONLY] Self-assign a role to the current user
   * This endpoint is for local development and E2E testing only
   */
  @Post('dev/assign-role')
  @ApiOperation({ summary: '[DEV] Self-assign a role' })
  async devAssignRole(
    @Request() req: AuthenticatedRequest,
    @Body() data: DevAssignRoleDto,
  ) {
    // Block in production
    if (process.env.NODE_ENV === 'production') {
      return { success: false, error: 'Not available in production' };
    }

    const userId = req.user.sub;
    const tenantId = req.user.tenant_id || null;
    const role = data.role || 'admin';

    try {
      // Check if user already has a role
      const existing = await this.prisma.$queryRaw<Array<{ role: string }>>`
        SELECT role FROM user_roles WHERE user_id = ${userId}
      `;

      if (existing.length > 0) {
        return {
          success: true,
          roles: existing.map((r) => r.role),
          message: 'Role already assigned',
        };
      }

      // Assign the role
      await this.prisma.$executeRaw`
        INSERT INTO user_roles (user_id, role, tenant_id)
        VALUES (${userId}, ${role}, ${tenantId})
        ON CONFLICT (user_id, role) DO NOTHING
      `;

      return {
        success: true,
        roles: [role],
        message: `Assigned role: ${role}`,
      };
    } catch (error) {
      this.logger.error('devAssignRole failed', error?.message || error);
      return { success: false, error: String(error) };
    }
  }

  // ============ IDENTITY ============

  @Get('identity/:userId')
  @ApiOperation({ summary: 'Get identity by user ID' })
  async getIdentityById(@Param('userId') userId: string) {
    try {
      const result = await this.prisma.$queryRaw<
        Array<{ id: string; username: string }>
      >`
        SELECT id, username FROM user_identity WHERE user_id = ${userId} LIMIT 1
      `;
      return result?.[0] || null;
    } catch (error) {
      this.logger.error('getIdentityById failed', error?.message || error);
      return null;
    }
  }

  @Get('identity/by-username')
  @ApiOperation({ summary: 'Get identity by username' })
  async getIdentityByUsername(@Query('username') username: string) {
    try {
      const result = await this.prisma.$queryRaw<
        Array<{ id: string; user_id: string; username: string }>
      >`
        SELECT id, user_id, username FROM user_identity WHERE username = ${username} LIMIT 1
      `;
      return result?.[0] || null;
    } catch (error) {
      this.logger.error('getIdentityByUsername failed', error?.message || error);
      return null;
    }
  }

  @Post('identity/set-username')
  @ApiOperation({ summary: 'Set username for a user' })
  async setUsername(
    @Request() req: AuthenticatedRequest,
    @Body() data: SetUsernameDto,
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
    } catch (error) {
      this.logger.error('setUsername failed', error?.message || error);
      return { success: false };
    }
  }

  @Post('identity/:userId/reauth')
  @ApiOperation({ summary: 'Trigger re-authentication for a user' })
  triggerReauth(@Param('userId') userId: string) {
    return { success: true, message: 'Re-authentication required' };
  }

  // ============ USERNAME ============

  @Get('username/exists')
  @ApiOperation({ summary: 'Check if a username exists' })
  async checkUsernameExists(@Query('username') username: string) {
    try {
      const result = await this.prisma.$queryRaw<Array<{ id: string }>>`
        SELECT id FROM user_identity WHERE username = ${username} LIMIT 1
      `;
      return { exists: (result?.length || 0) > 0 };
    } catch (error) {
      this.logger.error('checkUsernameExists failed', error?.message || error);
      return { exists: false };
    }
  }

  @Throttle({ long: { ttl: 60000, limit: 10 } }) // 10/min — user enumeration risk
  @Post('username/validate')
  @ApiOperation({ summary: 'Validate a username format and availability' })
  async validateUsername(@Body() data: ValidateUsernameDto) {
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
    } catch (error) {
      this.logger.error('validateUsername failed', error?.message || error);
      return { valid: false, available: false, error: 'Validation check failed' };
    }
  }

  @Public()
  @Throttle({ long: { ttl: 60000, limit: 5 } }) // 5/min — public endpoint, strict
  @Post('username/lookup-email')
  @ApiOperation({ summary: 'Look up email by username (public)' })
  async lookupEmailByUsername(@Body() data: LookupEmailByUsernameDto) {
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
    } catch (error) {
      this.logger.error('lookupEmailByUsername failed', error?.message || error);
      return { error: 'Lookup failed' };
    }
  }

  // ============ SESSION SETTINGS ============

  @Patch('session-settings')
  @ApiOperation({ summary: 'Update session settings for tenant' })
  async updateSessionSettings(
    @Request() req: AuthenticatedRequest,
    @Body() data: UpdateSessionSettingsDto,
  ) {
    const tenantId = req.user.tenant_id || '';
    try {
      // Upsert tenant session settings
      await this.prisma.$executeRaw`
        INSERT INTO tenant_settings (tenant_id, key, value, updated_at)
        VALUES (${tenantId}, 'session_settings', ${JSON.stringify(data)}::jsonb, NOW())
        ON CONFLICT (tenant_id, key)
        DO UPDATE SET value = ${JSON.stringify(data)}::jsonb, updated_at = NOW()
      `;
      return { success: true, settings: data };
    } catch (error) {
      this.logger.error('updateSessionSettings failed', error?.message || error);
      return { success: false, error: 'Failed to update session settings' };
    }
  }

  // ============ IMPERSONATION ============

  @Throttle({ long: { ttl: 60000, limit: 3 } }) // 3/min — highly sensitive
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
    } catch (error) {
      this.logger.error('startImpersonation failed', error?.message || error);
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
      await this.prisma.$executeRaw`
        UPDATE impersonation_logs SET ended_at = NOW() WHERE id = ${sessionId}
      `;
      return { success: true };
    } catch (error) {
      this.logger.error('endImpersonation failed', error?.message || error);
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
      await this.prisma.$executeRaw`
        INSERT INTO audit_logs (user_id, action, details, tenant_id, created_at)
        VALUES (${sessionId}, ${'impersonation.' + data.action}, ${JSON.stringify({ details: data.details })}::jsonb, '', NOW())
      `;
      return { success: true };
    } catch (error) {
      this.logger.error('logImpersonationAction failed', error?.message || error);
      return { success: false, error: 'Failed to log impersonation action' };
    }
  }
}
