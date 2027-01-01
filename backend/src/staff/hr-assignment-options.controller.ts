import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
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
  ASSIGNMENT_ROUTE_ROLES,
} from '../boarding/assignment-http.helper';
import { AssignmentHistoryService } from '../boarding/assignment-history.service';
import {
  AssignmentOptionPageDto,
  AssignmentOptionsQueryDto,
} from '../boarding/dto/assignment-options.dto';

/** The pickers of a decision; the service asks the school-named approver. */
@BoardingApiController()
@Controller('staff/schools/:schoolId/hr-assignments')
@UseGuards(SupabaseGuard, RolesGuard)
@Roles(...ASSIGNMENT_ROUTE_ROLES)
export class HrAssignmentOptionsController {
  constructor(private readonly history: AssignmentHistoryService) {}

  @Get('options')
  @AdmitsStaffByGrant(pathSchool('schoolId'), schoolNotFound)
  @Throttle({ long: { ttl: 60000, limit: 60 } })
  @ApiOperation({
    summary:
      'What a staff assignment decision may name; named approver only; LIVE_KEYSET, at most 100',
  })
  @ApiParam({ name: 'schoolId', format: 'uuid' })
  @ProjectedResponse(AssignmentOptionPageDto)
  @ApiResponse({ status: 400, description: 'Invalid kind, limit or cursor' })
  options(
    @Param('schoolId', ParseUUIDPipe) schoolId: string,
    @Query() query: AssignmentOptionsQueryDto,
    @Req() req: BoardingRequest,
  ) {
    return this.history.options(
      assignmentHttpContext(req, schoolId),
      'employment.assignments',
      query,
    );
  }
}
