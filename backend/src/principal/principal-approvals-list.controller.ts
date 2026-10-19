import { Controller, Get, Query, Req, UseGuards } from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiOkResponse,
  ApiBadRequestResponse,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiServiceUnavailableResponse,
} from '@nestjs/swagger';
import {
  PendingAssessmentPageDto,
  PendingLeaveRequestPageDto,
  PrincipalApprovalsPageQueryDto,
} from './dto/principal-approvals-page.dto';
import { PrincipalApprovalsListService } from './principal-approvals-list.service';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { ApiAssessmentUnavailable } from '../assessments/assessment-delete-responses.decorator';

const PRINCIPAL_ROLES = [
  UserRole.PRINCIPAL,
  UserRole.DEPUTY_PRINCIPAL,
  UserRole.TVET_PRINCIPAL,
  UserRole.ADMIN,
  UserRole.ORG_ADMIN,
  UserRole.PLATFORM_ADMIN,
] as const;

/** Principal approvals-page lists and recent dashboard communications. */
@ApiTags('Principal')
@ApiBearerAuth('supabase-jwt')
@ApiAssessmentUnavailable()
@Controller('principal')
@UseGuards(SupabaseGuard, RolesGuard)
export class PrincipalApprovalsListController {
  constructor(private readonly service: PrincipalApprovalsListService) {}

  @Get('approvals/assessments')
  @Roles(...PRINCIPAL_ROLES)
  @ApiOperation({ summary: 'Assessments awaiting principal sign-off' })
  @ApiOkResponse({ type: PendingAssessmentPageDto })
  @ApiBadRequestResponse({ description: 'Invalid page query' })
  @ApiUnauthorizedResponse({ description: 'Not signed in' })
  @ApiForbiddenResponse({ description: 'Not a principal role' })
  pendingAssessments(
    @Req() req: AuthenticatedRequest,
    @Query() query: PrincipalApprovalsPageQueryDto,
  ) {
    return this.service.pendingAssessments(req.user.sub, query);
  }

  @Get('approvals/leave-requests')
  @Roles(...PRINCIPAL_ROLES)
  @ApiOperation({ summary: 'Staff leave requests awaiting approval' })
  @ApiOkResponse({ type: PendingLeaveRequestPageDto })
  @ApiBadRequestResponse({ description: 'Invalid page query' })
  @ApiUnauthorizedResponse({ description: 'Not signed in' })
  @ApiForbiddenResponse({ description: 'Not a principal role' })
  @ApiNotFoundResponse({ description: 'Leave management is not enabled' })
  @ApiServiceUnavailableResponse({
    description: 'Feature authority unavailable',
  })
  pendingLeaveRequests(
    @Req() req: AuthenticatedRequest,
    @Query() query: PrincipalApprovalsPageQueryDto,
  ) {
    return this.service.pendingLeaveRequests(req.user.sub, query);
  }

  @Get('recent-communications')
  @Roles(...PRINCIPAL_ROLES)
  @ApiOperation({ summary: 'Recent tenant communications' })
  recentCommunications(@Req() req: AuthenticatedRequest) {
    return this.service.recentCommunications(req.user.sub);
  }
}
