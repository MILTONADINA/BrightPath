import { Controller, Get, UseGuards, Req, Query } from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { PrincipalService } from './principal.service';
import { PrincipalApprovalsService } from './principal-approvals.service';
import { PrincipalHodService } from './principal-hod.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import {
  PrincipalTenantQueryDto,
  PrincipalApprovalCountQueryDto,
  PrincipalOrphanedHodQueryDto,
} from './dto/principal-query.dto';
import { requireActorId } from '../common/require-actor-id';
import { ProjectedResponse } from '../common/validation/response-projection';
import { PrincipalApprovalCountsDto } from './dto/principal-approval-counts.dto';
type AuthedReq = RoleScopedRequest;
const PRINCIPAL_ROLES = [
  UserRole.PRINCIPAL,
  UserRole.DEPUTY_PRINCIPAL,
  UserRole.TVET_PRINCIPAL,
  UserRole.ADMIN,
  UserRole.ORG_ADMIN,
] as const;
@ApiTags('Principal')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('principal')
@UseGuards(SupabaseGuard, RolesGuard)
export class PrincipalController {
  constructor(
    private readonly principal: PrincipalService,
    private readonly approvals: PrincipalApprovalsService,
    private readonly hod: PrincipalHodService,
  ) {}
  private tenant(req: AuthedReq): Promise<string> {
    return this.principal.resolveTenantId(req.user?.tenant_id, req.user?.sub);
  }

  @Get('recipient-counts')
  @Roles(...PRINCIPAL_ROLES)
  @ApiOperation({
    summary: 'Broadcast recipient counts (staff/students/parents)',
  })
  @ApiResponse({ status: 200, description: 'Recipient counts returned' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async recipientCounts(
    @Req() req: AuthedReq,
    @Query() _query: PrincipalTenantQueryDto,
  ) {
    return this.principal.recipientCounts(await this.tenant(req));
  }

  @Get('approvals/counts')
  @Roles(...PRINCIPAL_ROLES)
  @ApiOperation({ summary: 'Aggregated pending-approval counts' })
  @ProjectedResponse(PrincipalApprovalCountsDto)
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async approvalCounts(
    @Req() req: AuthedReq,
    @Query() _query: PrincipalTenantQueryDto,
  ) {
    return this.approvals.countsForUser(requireActorId(req.user?.sub));
  }

  @Get('approvals/assessments/count')
  @Roles(...PRINCIPAL_ROLES)
  @ApiOperation({ summary: 'Count assessments awaiting sign-off' })
  @ApiResponse({
    status: 200,
    description: 'Assessment approval count returned',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async assessmentsCount(
    @Req() req: AuthedReq,
    @Query() _query: PrincipalApprovalCountQueryDto,
  ) {
    return this.approvals.assessmentsCountForUser(
      requireActorId(req.user?.sub),
    );
  }

  @Get('approvals/expenses/count')
  @Roles(...PRINCIPAL_ROLES)
  @ApiOperation({ summary: 'Count pending expense claims' })
  @ApiResponse({ status: 200, description: 'Expense approval count returned' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async expensesCount(
    @Req() req: AuthedReq,
    @Query() _query: PrincipalApprovalCountQueryDto,
  ) {
    return this.approvals.expensesCountForUser(requireActorId(req.user?.sub));
  }

  @Get('approvals/leave-requests/count')
  @Roles(...PRINCIPAL_ROLES)
  @ApiOperation({ summary: 'Count pending staff leave requests' })
  @ApiResponse({
    status: 200,
    description: 'Leave-request approval count returned',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async leaveRequestsCount(
    @Req() req: AuthedReq,
    @Query() _query: PrincipalApprovalCountQueryDto,
  ) {
    return this.approvals.leaveRequestsCountForUser(
      requireActorId(req.user?.sub),
    );
  }

  @Get('system-alerts')
  @Roles(...PRINCIPAL_ROLES)
  @ApiOperation({ summary: 'Principal dashboard system alerts' })
  @ApiResponse({ status: 200, description: 'System alerts returned' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async systemAlerts(
    @Req() req: AuthedReq,
    @Query() _query: PrincipalTenantQueryDto,
  ) {
    return this.principal.systemAlerts(
      await this.tenant(req),
      requireActorId(req.user?.sub),
    );
  }

  @Get('orphaned-hods')
  @Roles(...PRINCIPAL_ROLES)
  @ApiOperation({ summary: 'HOD-role users with no active department' })
  @ApiResponse({ status: 200, description: 'Orphaned HODs returned' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async orphanedHods(
    @Req() req: AuthedReq,
    @Query() query: PrincipalOrphanedHodQueryDto,
  ) {
    return this.hod.orphanedHods(
      await this.tenant(req),
      req.organizationScope,
      { cursor: query.cursor, limit: query.limit },
    );
  }
}
