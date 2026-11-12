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
import { Roles } from '../auth/roles.decorator';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import {
  requestActorId,
  requestRoleScope,
  requestTenantId,
} from '../common/request-identity';
import { AcademicAssignmentVersionService } from './academic-assignment-version.service';
import {
  ACADEMIC_VERSION_PUBLISH_ROLES,
  ACADEMIC_VERSION_READ_ROLES,
} from './academic-version-common.helper';
import {
  RecordBoundaryAssignmentEndDto,
  RecordBoundaryAssignmentListQueryDto,
  RecordBoundaryAssignmentPublishDto,
  RecordBoundaryAssignmentSupersedeDto,
  RecordBoundaryAssignmentViewDto,
} from './dto/record-boundary-assignment.dto';

const CONFLICTS =
  'ACADEMIC_VERSION_STALE, ACADEMIC_VERSION_INTENT_REUSED, ACADEMIC_ASSIGNMENT_OVERLAP or ACADEMIC_ASSIGNMENT_EMPLOYMENT_STALE';

/** Staff subject/cohort/period assignments (BP-ACADEMIC-ASSIGNMENT-001, FR-001, FR-002). */
@ApiTags('Academic versions')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('academic/assignments')
@UseGuards(SupabaseGuard, RolesGuard)
export class AcademicAssignmentVersionController {
  constructor(private readonly assignments: AcademicAssignmentVersionService) {}

  @Post()
  @Roles(...ACADEMIC_VERSION_PUBLISH_ROLES)
  @ApiOperation({ summary: 'Assign a staff member to a subject and cohort (idempotent by intent_id)' })
  @ApiResponse({ status: 201, type: RecordBoundaryAssignmentViewDto })
  @ApiResponse({ status: 409, description: CONFLICTS })
  @ApiResponse({ status: 404, description: 'Staff member or cohort version not found at this school' })
  publish(@Req() req: RoleScopedRequest, @Body() dto: RecordBoundaryAssignmentPublishDto) {
    return this.assignments.publish(requestActorId(req), requestTenantId(req), requestRoleScope(req), dto);
  }

  @Post(':assignmentKey/supersede')
  @Roles(...ACADEMIC_VERSION_PUBLISH_ROLES)
  @ApiOperation({ summary: 'Supersede the reviewed version of one assignment' })
  @ApiResponse({ status: 201, type: RecordBoundaryAssignmentViewDto })
  @ApiResponse({ status: 409, description: CONFLICTS })
  supersede(
    @Req() req: RoleScopedRequest,
    @Param('assignmentKey', ParseUUIDPipe) assignmentKey: string,
    @Body() dto: RecordBoundaryAssignmentSupersedeDto,
  ) {
    return this.assignments.supersede(
      requestActorId(req),
      requestTenantId(req),
      requestRoleScope(req),
      assignmentKey,
      dto,
    );
  }

  @Post(':assignmentKey/end')
  @Roles(...ACADEMIC_VERSION_PUBLISH_ROLES)
  @ApiOperation({ summary: 'End an assignment from a day on (appends a version)' })
  @ApiResponse({ status: 201, type: RecordBoundaryAssignmentViewDto })
  @ApiResponse({ status: 409, description: CONFLICTS })
  @ApiResponse({ status: 422, description: 'ACADEMIC_ASSIGNMENT_RANGE_INVALID' })
  end(
    @Req() req: RoleScopedRequest,
    @Param('assignmentKey', ParseUUIDPipe) assignmentKey: string,
    @Body() dto: RecordBoundaryAssignmentEndDto,
  ) {
    return this.assignments.end(
      requestActorId(req),
      requestTenantId(req),
      requestRoleScope(req),
      assignmentKey,
      dto,
    );
  }

  @Get()
  @Roles(...ACADEMIC_VERSION_READ_ROLES)
  @ApiOperation({ summary: 'Current assignments of this school (max 100 per page)' })
  @ApiOkResponse({ description: 'Cursor page of published assignment versions' })
  list(@Req() req: RoleScopedRequest, @Query() query: RecordBoundaryAssignmentListQueryDto) {
    return this.assignments.list(requestActorId(req), requestTenantId(req), requestRoleScope(req), query);
  }

  @Get(':assignmentKey/versions')
  @Roles(...ACADEMIC_VERSION_READ_ROLES)
  @ApiOperation({ summary: 'Every version of one assignment, newest first' })
  @ApiOkResponse({ type: [RecordBoundaryAssignmentViewDto] })
  history(@Req() req: RoleScopedRequest, @Param('assignmentKey', ParseUUIDPipe) assignmentKey: string) {
    return this.assignments.history(requestActorId(req), requestTenantId(req), requestRoleScope(req), assignmentKey);
  }
}
