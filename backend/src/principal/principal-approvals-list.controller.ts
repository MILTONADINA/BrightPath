import { Controller, Get, Query, Req, UseGuards } from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiBadRequestResponse,
  ApiForbiddenResponse,
  ApiOkResponse,
} from '@nestjs/swagger';
import { PrincipalApprovalsListService } from './principal-approvals-list.service';
import { PrincipalLeaveQueueQueryDto } from './dto/principal-query.dto';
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
  pendingAssessments(@Req() req: AuthenticatedRequest) {
    return this.service.pendingAssessments(req.user.sub);
  }

  @Get('approvals/leave-requests')
  @Roles(...PRINCIPAL_ROLES)
  @ApiOperation({ summary: 'Staff leave requests awaiting approval' })
  @ApiOkResponse({ description: 'One page of pending leave requests' })
  @ApiForbiddenResponse({
    description: 'WORK_LEAVE.CAPABILITY.NOT_GRANTED: no named leave reader',
  })
  @ApiBadRequestResponse({
    description: 'Invalid query or PAGE.CURSOR.INVALID',
  })
  pendingLeaveRequests(
    @Req() req: AuthenticatedRequest,
    @Query() query: PrincipalLeaveQueueQueryDto,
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
