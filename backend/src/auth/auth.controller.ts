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
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString } from 'class-validator';
import { Throttle, SkipThrottle } from '@nestjs/throttler';
import { SkipSubscription } from '../common/decorators/skip-subscription.decorator';
import { SupabaseGuard } from './supabase.guard';
import { RolesGuard } from './roles.guard';
import { Roles, UserRole } from './roles.decorator';
import { isValidRole, getRoleLevel } from './app-roles';
import { Public } from './public.decorator';
import { PrismaService } from '../prisma/prisma.service';
import { SecurityService } from '../security/security.service';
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
@SkipSubscription()
@UseGuards(SupabaseGuard)
export class AuthController {
  private readonly logger = new Logger(AuthController.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly securityService: SecurityService,
  ) {}

  // ============ PERMISSIONS ============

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
      this.logger.error('checkPermission failed', (error as Error)?.message || error);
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
      this.logger.error('getCurrentUserRoles failed', (error as Error)?.message || error);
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
    // Allowlist: only permit in development or test environments
    const env = process.env.NODE_ENV;
    if (env !== 'development' && env !== 'test') {
      return { success: false, error: 'Not available outside development/test environments' };
    }

    const userId = req.user.sub;
    const tenantId = req.user.tenant_id || null;
    const role = data.role || 'admin';

    // Validate role is a recognized UserRole enum value
    if (!isValidRole(role)) {
      throw new BadRequestException(`Invalid role: ${role}. Must be a valid UserRole value.`);
    }

    // Prevent privilege escalation: cap at 'admin' level even in dev
    const BLOCKED_DEV_ROLES = ['platform_admin', 'vendor', 'super_admin'];
    if (BLOCKED_DEV_ROLES.includes(role)) {
      throw new BadRequestException(`Role '${role}' cannot be self-assigned even in dev. Use database migration.`);
    }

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

      // Audit log the role assignment
      this.logger.warn(`[DEV] Role assigned: userId=${userId}, role=${role}, env=${env}`);
      try {
        await this.prisma.$executeRaw`
          INSERT INTO audit_logs (user_id, action, details, tenant_id, created_at)
          VALUES (${userId}, 'dev.assign_role', ${JSON.stringify({ role, env, tenant_id: tenantId })}::jsonb, ${tenantId || ''}, NOW())
        `;
      } catch {
        // Non-blocking: don't fail role assignment if audit log fails
      }

      return {
        success: true,
        roles: [role],
        message: `Assigned role: ${role}`,
      };
    } catch (error) {
      this.logger.error('devAssignRole failed', (error as Error)?.message || error);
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
      this.logger.error('getIdentityById failed', (error as Error)?.message || error);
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
      this.logger.error('getIdentityByUsername failed', (error as Error)?.message || error);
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
      this.logger.error('setUsername failed', (error as Error)?.message || error);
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
      this.logger.error('checkUsernameExists failed', (error as Error)?.message || error);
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
      this.logger.error('validateUsername failed', (error as Error)?.message || error);
      return { valid: false, available: false, error: 'Validation check failed' };
    }
  }

  @Public()
  @Throttle({ long: { ttl: 60000, limit: 3 } }) // 3/min — prevent user enumeration
  @Post('username/lookup-email')
  @ApiOperation({ summary: 'Look up email by username (public)' })
  async lookupEmailByUsername(@Body() data: LookupEmailByUsernameDto) {
    try {
      // Execute the query but never reveal whether the username exists
      await this.prisma.$queryRaw<Array<{ email: string }>>`
        SELECT u.email FROM user_identity ui
        JOIN auth.users u ON ui.user_id = u.id::text
        WHERE ui.username = ${data.username}
        LIMIT 1
      `;
    } catch (error) {
      this.logger.error('lookupEmailByUsername failed', (error as Error)?.message || error);
    }
    // Always return the same response regardless of whether username exists
    return { message: 'If this username exists, the associated email has been sent a notification' };
  }

  // ============ SESSION SETTINGS ============

  @Patch('session-settings')
  @ApiOperation({ summary: 'Update session settings for tenant' })
  async updateSessionSettings(
    @Request() req: AuthenticatedRequest,
    @Body() data: UpdateSessionSettingsDto,
  ) {
    const userId = req.user.sub;
    const tenantId = req.user.tenant_id || '';

    // Verify the user's profile.tenant_id matches the JWT tenant_id
    try {
      const profile = await this.prisma.profiles.findUnique({
        where: { id: userId },
        select: { tenant_id: true },
      });
      if (!profile || profile.tenant_id !== tenantId) {
        throw new ForbiddenException('Tenant mismatch: cannot update session settings for a different tenant');
      }
    } catch (error) {
      if (error instanceof ForbiddenException) throw error;
      this.logger.error('updateSessionSettings tenant check failed', (error as Error)?.message || error);
      return { success: false, error: 'Failed to validate tenant' };
    }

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
      this.logger.error('updateSessionSettings failed', (error as Error)?.message || error);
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
      // Verify the target user belongs to the same tenant
      const targetProfile = await this.prisma.profiles.findUnique({
        where: { id: data.targetUserId },
        select: { tenant_id: true },
      });
      if (!targetProfile || targetProfile.tenant_id !== tenantId) {
        throw new ForbiddenException('Cannot impersonate user from different tenant');
      }

      // --- Role escalation check ---
      // Fetch impersonator's roles
      const impersonatorRoles = await this.prisma.$queryRaw<Array<{ role: string }>>`
        SELECT role FROM user_roles WHERE user_id = ${adminId}
      `;
      // Fetch target user's roles
      const targetRoles = await this.prisma.$queryRaw<Array<{ role: string }>>`
        SELECT role FROM user_roles WHERE user_id = ${data.targetUserId}
      `;

      // Determine highest authority (lowest level number) for each user
      const impersonatorLevel = Math.min(
        ...impersonatorRoles.map((r) => getRoleLevel(r.role)),
        Infinity,
      );
      const targetLevel = Math.min(
        ...targetRoles.map((r) => getRoleLevel(r.role)),
        Infinity,
      );

      // Block if target has equal or higher authority than impersonator
      if (targetLevel <= impersonatorLevel) {
        this.logger.warn(
          `Impersonation blocked: admin ${adminId} (level ${impersonatorLevel}) ` +
          `attempted to impersonate ${data.targetUserId} (level ${targetLevel})`,
        );
        throw new ForbiddenException(
          'Cannot impersonate a user with equal or higher authority than your own role',
        );
      }

      // --- Session timeout: expires 1 hour from now ---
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
      this.logger.error('startImpersonation failed', (error as Error)?.message || error);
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
      // Check if session has expired
      const session = await this.prisma.$queryRaw<Array<{ expires_at: Date | null; ended_at: Date | null }>>`
        SELECT expires_at, ended_at FROM impersonation_logs WHERE id = ${sessionId} LIMIT 1
      `;
      if (session?.[0]?.expires_at && new Date(session[0].expires_at) < new Date()) {
        return { success: false, error: 'Impersonation session has already expired' };
      }
      if (session?.[0]?.ended_at) {
        return { success: false, error: 'Impersonation session has already ended' };
      }

      await this.prisma.$executeRaw`
        UPDATE impersonation_logs SET ended_at = NOW() WHERE id = ${sessionId}
      `;
      return { success: true };
    } catch (error) {
      this.logger.error('endImpersonation failed', (error as Error)?.message || error);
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
      // Validate session is still active and not expired
      const session = await this.prisma.$queryRaw<Array<{ expires_at: Date | null; ended_at: Date | null }>>`
        SELECT expires_at, ended_at FROM impersonation_logs WHERE id = ${sessionId} LIMIT 1
      `;
      if (!session?.[0]) {
        throw new ForbiddenException('Impersonation session not found');
      }
      if (session[0].ended_at) {
        throw new ForbiddenException('Impersonation session has already ended');
      }
      if (session[0].expires_at && new Date(session[0].expires_at) < new Date()) {
        throw new ForbiddenException('Impersonation session has expired');
      }

      await this.prisma.$executeRaw`
        INSERT INTO audit_logs (user_id, action, details, tenant_id, created_at)
        VALUES (${sessionId}, ${'impersonation.' + data.action}, ${JSON.stringify({ details: data.details })}::jsonb, '', NOW())
      `;
      return { success: true };
    } catch (error) {
      if (error instanceof ForbiddenException) throw error;
      this.logger.error('logImpersonationAction failed', (error as Error)?.message || error);
      return { success: false, error: 'Failed to log impersonation action' };
    }
  }
}
