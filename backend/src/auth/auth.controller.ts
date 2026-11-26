import {
  Controller,
  Get,
  Post,
  Body,
  UseGuards,
  Request,
  Logger,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiOkResponse,
} from '@nestjs/swagger';
import { SkipSubscription } from '../common/decorators/skip-subscription.decorator';
import { SupabaseGuard } from './supabase.guard';
import { PrismaService } from '../prisma/prisma.service';
import { SecurityService } from '../security/security.service';
import { CheckPermissionDto } from './dto/auth.dto';
import { AllowWithoutMfa } from './allow-without-mfa.decorator';
import { evaluateReleaseAwarePermissionCheck } from './release-operation-permission-check.helper';
import { resolvePermissionCheckRoles } from './auth-permission-target.helper';
import { readCurrentUserAuthority } from './current-user-authority.helper';
import { CurrentUserRolesResponseDto } from './dto/current-user-roles-response.dto';
import { isImpersonatedRequest } from '../common/request-identity';
import {
  ProjectResponseOnto,
  ProjectedResponse,
} from '../common/validation/response-projection';
import { ApiDtoErrorsPermissionCheckResponseDto } from './dto/auth-common-response.dto';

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
  @ProjectedResponse(ApiDtoErrorsPermissionCheckResponseDto, { created: true }) // POST without @HttpCode answers 201 (INV-CONTRACT-032)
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
      const userRoles = await resolvePermissionCheckRoles(
        this.prisma,
        callerRows,
        { callerId, tenantId, userId: data.userId },
      );
      const allowed = evaluateReleaseAwarePermissionCheck(userRoles, {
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
  @ApiOkResponse({ type: CurrentUserRolesResponseDto })
  @ProjectResponseOnto(CurrentUserRolesResponseDto)
  async getCurrentUserRoles(@Request() req: AuthenticatedRequest) {
    try {
      const userId = req.user.sub;
      const tenantId = req.user.tenant_id || null;
      return await readCurrentUserAuthority(this.prisma, userId, tenantId, {
        readGrants: !isImpersonatedRequest(req),
      });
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
