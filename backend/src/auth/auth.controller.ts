import {
  Controller,
  Get,
  Post,
  Body,
  UseGuards,
  Request,
  Logger,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { SkipSubscription } from '../common/decorators/skip-subscription.decorator';
import { SupabaseGuard } from './supabase.guard';
import { PrismaService } from '../prisma/prisma.service';
import { SecurityService } from '../security/security.service';
import { CheckPermissionDto } from './dto/auth.dto';
import { AllowWithoutMfa } from './allow-without-mfa.decorator';

interface AuthenticatedRequest extends Request {
  user: { sub: string; tenant_id?: string };
}

/**
 * AuthController — permissions, roles list, session settings. Dev role
 * assignment, identity/username ops and impersonation live in the sibling
 * auth-*.controller.ts files.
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

  // MFA-exempt: the portal calls requirePermission() before rendering the MFA
  // enrolment screen, so a MFA_REQUIRED 403 here makes the enrol button dead for
  // exactly the users who are blocked and need it.
  @AllowWithoutMfa()
  @Post('permissions/check')
  @ApiOperation({ summary: 'Check user permission' })
  async checkPermission(
    @Request() req: AuthenticatedRequest,
    @Body() data: CheckPermissionDto,
  ) {
    const callerId = req.user.sub;
    const tenantId = req.user.tenant_id || null;
    // prettier-ignore
    const adminRoles = ['platform_admin', 'super_admin', 'admin', 'owner', 'principal'];
    const teacherRoles = ['teacher', 'hod'];
    // Hostel-management roles: wardens/matrons run the boarding-allocation
    // workflow (allocate + approve/reject) from the Warden/Matron dashboard.
    // The online controllers grant them POST/PATCH /boarding/allocations, so the
    // client-side requirePermission('create'|'update','boarding_allocation') gate
    // must pass for them too — otherwise the dashboard's Allocate action throws
    // "Permission denied" before the request is ever sent.
    const hostelRoles = ['warden', 'matron'];
    try {
      // Resolve the caller's own tenant-scoped roles first.
      const callerRows = await this.prisma.$queryRaw<Array<{ role: string }>>`
        SELECT role FROM user_roles WHERE user_id = ${callerId}::uuid
          AND (tenant_id = ${tenantId}::uuid OR tenant_id IS NULL)
      `;
      const callerIsAdmin = callerRows.some((r) => adminRoles.includes(r.role));
      // Only an admin may evaluate another user (no cross-tenant disclosure).
      const target =
        data.userId !== callerId && callerIsAdmin ? data.userId : '';
      let userRoles = callerRows.map((r) => r.role);
      if (target && tenantId) {
        const targetRows = await this.prisma.$queryRaw<Array<{ role: string }>>`
          SELECT role FROM user_roles
          WHERE user_id = ${target}::uuid AND tenant_id = ${tenantId}::uuid
        `;
        userRoles = targetRows.map((r) => r.role);
      }
      const isAdmin = userRoles.some((r) => adminRoles.includes(r || ''));
      const isTeacher = userRoles.some((r) => teacherRoles.includes(r || ''));
      const isHostel = userRoles.some((r) => hostelRoles.includes(r || ''));
      const teacherActions = ['read', 'create', 'update'];
      const teacherResources = ['grades', 'attendance', 'assessments'];
      // entityType is sent as a separate field by the portal; fall back to the
      // action string for callers that fold the resource into the action.
      const resourceHint = `${data.action} ${data.entityType ?? ''}`;
      const hostelActions = ['read', 'create', 'update'];
      const allowed =
        isAdmin ||
        (isTeacher &&
          teacherActions.some((a) => resourceHint.includes(a)) &&
          teacherResources.some((r) => resourceHint.includes(r))) ||
        (isHostel &&
          hostelActions.some((a) => data.action.includes(a)) &&
          resourceHint.includes('boarding_allocation'));
      return { allowed, roles: userRoles };
    } catch (error) {
      this.logger.error(
        'checkPermission failed',
        (error as Error)?.message || error,
      );
      return { allowed: false, roles: [] };
    }
  }
  @Get('roles')
  @ApiOperation({ summary: 'Get the current user roles' })
  async getCurrentUserRoles(@Request() req: AuthenticatedRequest) {
    try {
      const userId = req.user.sub;
      const tenantId = req.user.tenant_id || null;
      // Tenant-scoped (plus tenant-global) rows only — no cross-tenant roles.
      const roles = await this.prisma.$queryRaw<Array<{ role: string }>>`
        SELECT role FROM user_roles
        WHERE user_id = ${userId}
          AND (tenant_id = ${tenantId}::uuid OR tenant_id IS NULL)
      `;
      return { roles: roles.map((r) => r.role) };
    } catch (error) {
      this.logger.error(
        'getCurrentUserRoles failed',
        (error as Error)?.message || error,
      );
      return { roles: [] };
    }
  }
}
