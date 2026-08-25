import {
  Controller,
  Get,
  Post,
  Body,
  UseGuards,
  Request,
  Logger,
  ForbiddenException,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { SkipSubscription } from '../common/decorators/skip-subscription.decorator';
import { SupabaseGuard } from './supabase.guard';
import { PrismaService } from '../prisma/prisma.service';
import { SecurityService } from '../security/security.service';
import { CheckPermissionDto } from './dto/auth.dto';
import { AllowWithoutMfa } from './allow-without-mfa.decorator';
import {
  callerMayEvaluateOthers,
  evaluatePermissionCheck,
  PERMISSION_ADMIN_ROLES,
} from './permission-check.policy';
import {
  roleRowsAuthorizingCapabilities,
  scopeCoversOrganization,
  scopeFromRoleRows,
} from '../common/organization-scope.helper';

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
    try {
      // Resolve the caller's own tenant-scoped roles first.
      const callerRows = await this.prisma.$queryRaw<
        Array<{ role: string; organization_id: string | null }>
      >`
        SELECT role, organization_id FROM user_roles WHERE user_id = ${callerId}::uuid
          AND (tenant_id = ${tenantId}::uuid OR tenant_id IS NULL)
      `;
      const callerRoles = callerRows.map((r) => r.role);
      // Only an admin may evaluate another user (no cross-tenant disclosure).
      const target =
        data.userId !== callerId && callerMayEvaluateOthers(callerRoles)
          ? data.userId
          : '';
      let userRoles = callerRoles;
      if (target && tenantId) {
        const evaluatorRows = roleRowsAuthorizingCapabilities(
          callerRows,
          PERMISSION_ADMIN_ROLES,
        );
        const evaluatorScope = scopeFromRoleRows(evaluatorRows);
        const targetRows = await this.prisma.$queryRaw<
          Array<{ role: string; organization_id: string | null }>
        >`
          SELECT role, organization_id FROM user_roles
          WHERE user_id = ${target}::uuid AND tenant_id = ${tenantId}::uuid
        `;
        if (
          targetRows.length === 0 ||
          targetRows.some(
            (row) =>
              !scopeCoversOrganization(evaluatorScope, row.organization_id),
          )
        ) {
          throw new ForbiddenException(
            'Cannot inspect permissions outside your school scope',
          );
        }
        const targetOrganizations = new Set(
          targetRows.map((row) => row.organization_id ?? null),
        );
        if (!evaluatorScope.tenantWide && targetOrganizations.size !== 1) {
          throw new ForbiddenException(
            'Cannot inspect an ambiguous multi-school identity',
          );
        }
        userRoles = targetRows.map((r) => r.role);
      }
      const allowed = evaluatePermissionCheck(userRoles, {
        action: data.action,
        entityType: data.entityType,
      });
      return { allowed, roles: userRoles };
    } catch (error) {
      this.logger.error(
        'checkPermission failed',
        (error as Error)?.message || error,
      );
      // INV-TRUTH-001: an authorization-store outage is not a legitimate
      // denied decision with no roles; propagate it as an error response.
      throw error;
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
      // INV-TRUTH-001: a failed role read is not a user with no assigned roles.
      throw error;
    }
  }
}
