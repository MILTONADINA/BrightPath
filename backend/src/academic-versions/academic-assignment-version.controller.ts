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
import { AcademicDutyGuard } from '../auth/role-grants/academic-duty.guard';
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
import * as S from './academic-assignment-version.controller.swagger';
import { AcademicAssignmentVersionService } from './academic-assignment-version.service';
import {
  RecordBoundaryAssignmentEndDto,
  RecordBoundaryAssignmentListQueryDto,
  RecordBoundaryAssignmentPublishDto,
  RecordBoundaryAssignmentSupersedeDto,
} from './dto/record-boundary-assignment.dto';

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
  @UseGuards(AcademicDutyGuard)
  @ApiOperation(S.PUBLISH_OPERATION)
  @ApiResponse(S.PUBLISH_CREATED)
  @ApiResponse(S.PUBLISH_CONFLICT)
  @ApiResponse(S.PUBLISH_NOT_FOUND)
  publish(
    @Req() req: SchoolCapabilityRequest,
    @Body() dto: RecordBoundaryAssignmentPublishDto,
  ) {
    return this.assignments.publish(
      requestGrantPrincipalId(req),
      requestTenantId(req),
      requestRoleScope(req),
      dto,
    );
  }

  @Post(':assignmentKey/supersede')
  @UseGuards(AcademicDutyGuard)
  @ApiOperation(S.SUPERSEDE_OPERATION)
  @ApiResponse(S.SUPERSEDE_CREATED)
  @ApiResponse(S.SUPERSEDE_CONFLICT)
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
  @UseGuards(AcademicDutyGuard)
  @ApiOperation(S.END_OPERATION)
  @ApiResponse(S.END_CREATED)
  @ApiResponse(S.END_CONFLICT)
  @ApiResponse(S.END_RANGE_INVALID)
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
  @ApiOperation(S.LIST_OPERATION)
  @ApiOkResponse(S.LIST_OK)
  list(
    @Req() req: SchoolCapabilityRequest,
    @Query() query: RecordBoundaryAssignmentListQueryDto,
  ) {
    return this.assignments.list(
      requestGrantPrincipalId(req),
      requestTenantId(req),
      requestRoleScope(req),
      query,
    );
  }

  @Get(':assignmentKey/versions')
  @ApiOperation(S.HISTORY_OPERATION)
  @ApiOkResponse(S.HISTORY_OK)
  history(
    @Req() req: SchoolCapabilityRequest,
    @Param('assignmentKey', ParseUUIDPipe) assignmentKey: string,
  ) {
    return this.assignments.history(
      requestGrantPrincipalId(req),
      requestTenantId(req),
      requestRoleScope(req),
      assignmentKey,
    );
  }
}
