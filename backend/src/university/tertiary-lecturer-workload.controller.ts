import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { AdmitsSchoolGrant } from '../auth/role-grants/school-grant-door.helper';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import {
  AssignLecturerDto,
  EndLecturerAssignmentDto,
  LecturerWorkloadQueryDto,
} from './dto/tertiary-lecturer-workload.dto';
import { UniversityLecturerAssignmentService } from './university-lecturer-assignment.service';
import { UniversityLecturerAssignmentEndService } from './university-lecturer-assignment-end.service';
import { UniversityLecturerWorkloadReadService } from './university-lecturer-workload-read.service';
import { universityAuthorizationContext } from './university-authorization-context.helper';
import {
  UniversityTertiaryLecturerAssignmentView,
  UniversityTertiaryLecturerWorkloadView,
} from './dto/university-tertiary-response.dto';

/** Route access only; the TERTIARY_WORKLOAD_* capabilities are the authority. */
const WORKLOAD_ROUTE_ROLES = [
  UserRole.ADMIN,
  UserRole.VICE_CHANCELLOR,
  UserRole.DEPUTY_VICE_CHANCELLOR,
  UserRole.REGISTRAR,
  UserRole.DEAN,
  UserRole.DEPARTMENT_CHAIR,
  UserRole.PROGRAM_COORDINATOR,
] as const;

/**
 * TertiaryLecturerWorkloadController — FR-017 / BP-BLUEPRINT-0511-001.
 * Assignment and end changes are idempotent and serialised; the projection is
 * a capability-gated read of the current school's active assignments.
 */
@ApiTags('Tertiary Offerings')
@ApiBearerAuth('supabase-jwt')
@Controller('tertiary/lecturer-workload')
@UseGuards(SupabaseGuard, RolesGuard)
@Roles(...WORKLOAD_ROUTE_ROLES)
export class TertiaryLecturerWorkloadController {
  constructor(
    private readonly assignments: UniversityLecturerAssignmentService,
    private readonly ending: UniversityLecturerAssignmentEndService,
    private readonly reads: UniversityLecturerWorkloadReadService,
  ) {}

  @AdmitsSchoolGrant('TERTIARY_WORKLOAD_ASSIGN')
  @Post('assignments')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Assign a lecturer to an offering within the effective workload rule (FR-017)',
  })
  @ApiResponse({
    status: 200,
    type: UniversityTertiaryLecturerAssignmentView,
    description: 'Assigned or replayed',
  })
  @ApiResponse({
    status: 403,
    description: 'Capability or school scope refused',
  })
  @ApiResponse({
    status: 409,
    description:
      'Workload limit, not current, already assigned or reused intent',
  })
  @ApiResponse({
    status: 422,
    description: 'Unknown lecturer or offering, or no workload rule configured',
  })
  assign(@Body() dto: AssignLecturerDto, @Req() req: RoleScopedRequest) {
    return this.assignments.assign(universityAuthorizationContext(req), dto);
  }

  @AdmitsSchoolGrant('TERTIARY_WORKLOAD_ASSIGN')
  @Post('assignments/end')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'End a lecturer assignment; the row and its historical workload are kept (FR-017)',
  })
  @ApiResponse({
    status: 200,
    type: UniversityTertiaryLecturerAssignmentView,
    description: 'Ended or already ended',
  })
  @ApiResponse({
    status: 403,
    description: 'Capability or school scope refused',
  })
  @ApiResponse({ status: 422, description: 'Unknown assignment' })
  end(@Body() dto: EndLecturerAssignmentDto, @Req() req: RoleScopedRequest) {
    return this.ending.end(universityAuthorizationContext(req), dto);
  }

  @AdmitsSchoolGrant('TERTIARY_WORKLOAD_VIEW')
  @Get()
  @ApiOperation({
    summary:
      'Current workload projection of one lecturer with rule and source versions (FR-017)',
  })
  @ApiResponse({
    status: 200,
    type: UniversityTertiaryLecturerWorkloadView,
    description: 'Projection',
  })
  @ApiResponse({
    status: 403,
    description: 'Another school or no view capability: no rows and no totals',
  })
  @ApiResponse({ status: 422, description: 'No workload rule configured' })
  project(
    @Query() query: LecturerWorkloadQueryDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.reads.project(universityAuthorizationContext(req), query);
  }
}
