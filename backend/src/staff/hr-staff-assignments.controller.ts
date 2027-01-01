import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiOperation, ApiParam, ApiResponse } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { AdmitsStaffByGrant } from '../auth/role-grants/staff-grant-route';
import { pathSchool } from '../auth/role-grants/staff-route-schools';
import { schoolNotFound } from '../auth/authorization-snapshot.helper';
import { ProjectedResponse } from '../common/validation/response-projection';
import { BoardingApiController } from '../boarding/boarding-api-controller.decorator';
import { type BoardingRequest } from '../boarding/boarding-request-scope.helper';
import {
  assignmentHttpContext,
  assignmentHttpDecision,
  ASSIGNMENT_ROUTE_ROLES,
} from '../boarding/assignment-http.helper';
import { AssignmentHistoryService } from '../boarding/assignment-history.service';
import { DutyAssignmentListQueryDto } from '../boarding/dto/assignment-decision.dto';
import {
  AssignmentPageDto,
  HrAssignmentReceiptDto,
} from '../boarding/dto/assignment-response.dto';
import { HrAssignmentDecisionDto } from './dto/hr-assignment-decision.dto';
import { HrStaffAssignmentsService } from './hr-staff-assignments.service';
import { ReplayedThrough } from '../common/interceptors/idempotency.interceptor';
import { assignmentReplayView } from '../boarding/assignment-write-checks.helper';

/** A2: roles resolve scope only; current school nomination decides authority. */
@BoardingApiController()
@Controller('staff/schools/:schoolId/hr-assignments')
@UseGuards(SupabaseGuard, RolesGuard)
@Roles(...ASSIGNMENT_ROUTE_ROLES)
@ApiParam({ name: 'schoolId', format: 'uuid' })
@ApiResponse({
  status: 403,
  description:
    'ASSIGNMENT_NAMED_APPROVER_REQUIRED (details.next_action=INVITE_AND_NAME_APPROVER), ASSIGNMENT_SELF_APPROVAL_REFUSED',
})
@ApiResponse({
  status: 404,
  description:
    'Scoped target not found or RELEASE.OPERATION.DISABLED until catalogued',
})
@ApiResponse({ status: 429, description: 'Rate limit exceeded' })
export class HrStaffAssignmentsController {
  constructor(
    private readonly assignments: HrStaffAssignmentsService,
    private readonly history: AssignmentHistoryService,
  ) {}

  @Post('decisions')
  @ReplayedThrough(assignmentReplayView('employment.assignments'))
  @AdmitsStaffByGrant(pathSchool('schoolId'), schoolNotFound)
  @Throttle({ long: { ttl: 60000, limit: 10 } })
  @ApiOperation({
    summary:
      'Append a hr assignment issue, correction or revocation; ZERO_OR_ONE by intent_id',
  })
  @ProjectedResponse(HrAssignmentReceiptDto, { created: true })
  @ApiResponse({
    status: 400,
    description: 'Invalid DTO or ASSIGNMENT_DECISION_INVALID',
  })
  @ApiResponse({ status: 409, description: 'ASSIGNMENT_VERSION_CONFLICT' })
  async decide(
    @Param('schoolId', ParseUUIDPipe) schoolId: string,
    @Body() dto: HrAssignmentDecisionDto,
    @Req() req: BoardingRequest,
  ) {
    const row = await this.assignments.append(
      assignmentHttpContext(req, schoolId),
      {
        ...assignmentHttpDecision(dto),
        employment_id: dto.employment_id,
        kind: dto.kind,
        target_id: dto.target_id,
      },
    );
    // A revocation's row is the ending: its receipt says when the end is.
    return {
      id: row.id,
      ...('effective_at' in row ? { effective_at: row.effective_at } : {}),
    };
  }

  @Get()
  @AdmitsStaffByGrant(pathSchool('schoolId'), schoolNotFound)
  @Throttle({ long: { ttl: 60000, limit: 60 } })
  @ApiOperation({
    summary:
      'List minimized hr assignment history; named approver only; LIVE_KEYSET, at most 100',
  })
  @ProjectedResponse(AssignmentPageDto)
  @ApiResponse({ status: 400, description: 'Invalid limit or cursor' })
  list(
    @Param('schoolId', ParseUUIDPipe) schoolId: string,
    @Query() query: DutyAssignmentListQueryDto,
    @Req() req: BoardingRequest,
  ) {
    return this.history.list(
      assignmentHttpContext(req, schoolId),
      'employment.assignments',
      query,
    );
  }
}
