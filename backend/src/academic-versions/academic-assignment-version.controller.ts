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
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiOperation,
  ApiResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import {
  SchoolCapability,
  SchoolCapabilityGuard,
  type SchoolCapabilityRequest,
} from '../auth/role-grants/school-capability.guard';
import {
  requestGrantPrincipalId,
  requestRoleScope,
  requestTenantId,
} from '../common/request-identity';
import { AcademicAssignmentVersionService } from './academic-assignment-version.service';
import {
  RecordBoundaryAssignmentEndDto,
  RecordBoundaryAssignmentListQueryDto,
  RecordBoundaryAssignmentPublishDto,
  RecordBoundaryAssignmentSupersedeDto,
  RecordBoundaryAssignmentViewDto,
} from './dto/record-boundary-assignment.dto';

const CONFLICTS =
  'ACADEMIC_VERSION_STALE, ACADEMIC_VERSION_INTENT_REUSED, ACADEMIC_ASSIGNMENT_OVERLAP or ACADEMIC_ASSIGNMENT_EMPLOYMENT_STALE';

/**
 * Staff subject/cohort/period assignments (BP-ACADEMIC-ASSIGNMENT-001, FR-001,
 * FR-002). Grant-rewire review F4: an assignment widens the teacher-assigned
 * cohort, so every route is admitted by the role-grant store (OWNER-GRANT-001;
 * school administrator) and scoped to the granted leaf schools; no user_roles
 * label is read. Reads follow the same capability (deny by default).
 */
@ApiTags('Academic versions')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('academic/assignments')
@UseGuards(SupabaseGuard, SchoolCapabilityGuard)
@SchoolCapability('BP-ACADEMIC-ASSIGNMENT-001')
export class AcademicAssignmentVersionController {
  constructor(private readonly assignments: AcademicAssignmentVersionService) {}

  @Post()
  @ApiOperation({ summary: 'Assign a staff member to a subject and cohort (idempotent by intent_id)' })
  @ApiResponse({ status: 201, type: RecordBoundaryAssignmentViewDto })
  @ApiResponse({ status: 409, description: CONFLICTS })
  @ApiResponse({ status: 404, description: 'Staff member or cohort version not found at this school' })
  publish(@Req() req: SchoolCapabilityRequest, @Body() dto: RecordBoundaryAssignmentPublishDto) {
    return this.assignments.publish(requestGrantPrincipalId(req), requestTenantId(req), requestRoleScope(req), dto);
  }

  @Post(':assignmentKey/supersede')
  @ApiOperation({ summary: 'Supersede the reviewed version of one assignment' })
  @ApiResponse({ status: 201, type: RecordBoundaryAssignmentViewDto })
  @ApiResponse({ status: 409, description: CONFLICTS })
  supersede(
    @Req() req: SchoolCapabilityRequest,
    @Param('assignmentKey', ParseUUIDPipe) assignmentKey: string,
    @Body() dto: RecordBoundaryAssignmentSupersedeDto,
  ) {
    return this.assignments.supersede(
      requestGrantPrincipalId(req),
      requestTenantId(req),
      requestRoleScope(req),
      assignmentKey,
      dto,
    );
  }

  @Post(':assignmentKey/end')
  @ApiOperation({ summary: 'End an assignment from a day on (appends a version)' })
  @ApiResponse({ status: 201, type: RecordBoundaryAssignmentViewDto })
  @ApiResponse({ status: 409, description: CONFLICTS })
  @ApiResponse({ status: 422, description: 'ACADEMIC_ASSIGNMENT_RANGE_INVALID' })
  end(
    @Req() req: SchoolCapabilityRequest,
    @Param('assignmentKey', ParseUUIDPipe) assignmentKey: string,
    @Body() dto: RecordBoundaryAssignmentEndDto,
  ) {
    return this.assignments.end(
      requestGrantPrincipalId(req),
      requestTenantId(req),
      requestRoleScope(req),
      assignmentKey,
      dto,
    );
  }

  @Get()
  @ApiOperation({ summary: 'Current assignments of this school (max 100 per page)' })
  @ApiOkResponse({ description: 'Cursor page of published assignment versions' })
  list(@Req() req: SchoolCapabilityRequest, @Query() query: RecordBoundaryAssignmentListQueryDto) {
    return this.assignments.list(requestGrantPrincipalId(req), requestTenantId(req), requestRoleScope(req), query);
  }

  @Get(':assignmentKey/versions')
  @ApiOperation({ summary: 'Every version of one assignment, newest first' })
  @ApiOkResponse({ type: [RecordBoundaryAssignmentViewDto] })
  history(@Req() req: SchoolCapabilityRequest, @Param('assignmentKey', ParseUUIDPipe) assignmentKey: string) {
    return this.assignments.history(requestGrantPrincipalId(req), requestTenantId(req), requestRoleScope(req), assignmentKey);
  }
}
