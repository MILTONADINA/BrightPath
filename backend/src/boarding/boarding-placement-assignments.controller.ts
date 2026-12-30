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
import { BoardingApiController } from './boarding-api-controller.decorator';
import { type BoardingRequest } from './boarding-request-scope.helper';
import {
  assignmentHttpContext,
  assignmentHttpDecision,
  ASSIGNMENT_ROUTE_ROLES,
} from './assignment-http.helper';
import { AssignmentHistoryService } from './assignment-history.service';
import { DutyAssignmentListQueryDto } from './dto/assignment-decision.dto';
import {
  AssignmentPageDto,
  AssignmentReceiptDto,
  AssignmentStaffOptionPageDto,
} from './dto/assignment-response.dto';
import { PlacementAssignmentDecisionDto } from './dto/assignment-decision.dto';
import { BoardingPlacementAssignmentsService } from './boarding-placement-assignments.service';

/** A2: roles resolve scope only; current school nomination decides authority. */
@BoardingApiController()
@Controller('boarding/schools/:schoolId/placement-assignments')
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
export class BoardingPlacementAssignmentsController {
  constructor(
    private readonly assignments: BoardingPlacementAssignmentsService,
    private readonly history: AssignmentHistoryService,
  ) {}

  @Post('decisions')
  @AdmitsStaffByGrant(pathSchool('schoolId'), schoolNotFound)
  @Throttle({ long: { ttl: 60000, limit: 10 } })
  @ApiOperation({
    summary:
      'Append a placement assignment issue, correction or revocation; ZERO_OR_ONE by intent_id',
  })
  @ProjectedResponse(AssignmentReceiptDto, { created: true })
  @ApiResponse({
    status: 400,
    description: 'Invalid DTO or ASSIGNMENT_DECISION_INVALID',
  })
  @ApiResponse({ status: 409, description: 'ASSIGNMENT_VERSION_CONFLICT' })
  async decide(
    @Param('schoolId', ParseUUIDPipe) schoolId: string,
    @Body() dto: PlacementAssignmentDecisionDto,
    @Req() req: BoardingRequest,
  ) {
    const row = await this.assignments.append(
      assignmentHttpContext(req, schoolId),
      {
        ...assignmentHttpDecision(dto),
        dormitory_id: dto.dormitory_id,
        staff_user_id: dto.staff_user_id,
        capability: dto.capability,
      },
    );
    return { id: row.id };
  }

  @Get()
  @AdmitsStaffByGrant(pathSchool('schoolId'), schoolNotFound)
  @Throttle({ long: { ttl: 60000, limit: 60 } })
  @ApiOperation({
    summary:
      'List minimized placement assignment history; named approver only; LIVE_KEYSET, at most 100',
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
      'boarding.placement.assignments',
      query,
    );
  }

  @Get('staff-options')
  @AdmitsStaffByGrant(pathSchool('schoolId'), schoolNotFound)
  @Throttle({ long: { ttl: 60000, limit: 60 } })
  @ApiOperation({
    summary:
      'Live staff of the school for the placement assignment picker; named approver only; LIVE_KEYSET, at most 100',
  })
  @ProjectedResponse(AssignmentStaffOptionPageDto)
  @ApiResponse({ status: 400, description: 'Invalid limit or cursor' })
  staffOptions(
    @Param('schoolId', ParseUUIDPipe) schoolId: string,
    @Query() query: DutyAssignmentListQueryDto,
    @Req() req: BoardingRequest,
  ) {
    return this.history.staffOptions(
      assignmentHttpContext(req, schoolId),
      'boarding.placement.assignments',
      query,
    );
  }
}
