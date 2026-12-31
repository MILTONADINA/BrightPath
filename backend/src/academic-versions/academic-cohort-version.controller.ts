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
  requestActorId,
  requestRoleScope,
  requestTenantId,
} from '../common/request-identity';
import { AcademicCohortVersionService } from './academic-cohort-version.service';
import {
  RecordBoundaryCohortListQueryDto,
  RecordBoundaryCohortPublishDto,
  RecordBoundaryCohortSupersedeDto,
  RecordBoundaryCohortViewDto,
} from './dto/record-boundary-cohort.dto';
import { ApiCohortPageOk } from './academic-versions-docs.helper';

const WRITE_CONFLICTS =
  'ACADEMIC_VERSION_STALE, ACADEMIC_VERSION_INTENT_REUSED, ACADEMIC_PERIOD_NOT_PUBLISHED, ACADEMIC_INSTITUTION_MODEL_UNAVAILABLE or ACADEMIC.COHORT.GRADE_LEVEL_MISSING';

/** Published cohort reads: the cohort capability, or onboarding (any one suffices). */
const COHORT_READ_CAPABILITIES = [
  'BP-ACADEMIC-COHORT-001',
  'BP-LEARNER-ONBOARD-001',
] as const;
/** Feature 96 FR-013.d: the placement screen picks a cohort from the list only. */
const COHORT_LIST_CAPABILITIES = [
  ...COHORT_READ_CAPABILITIES,
  'BP-ENROLMENT-CREATE-001',
] as const;

/**
 * Class/cohort versions (BP-ACADEMIC-COHORT-001, FR-005). Admission is the
 * role-grant store (OWNER-GRANT-001), scoped to the granted leaf schools; no
 * user_roles label is read. Writes need BP-ACADEMIC-COHORT-001; the reads also
 * admit BP-LEARNER-ONBOARD-001 because onboarding picks a published cohort.
 */
@ApiTags('Academic versions')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('academic/cohorts')
@UseGuards(SupabaseGuard, SchoolCapabilityGuard)
@SchoolCapability('BP-ACADEMIC-COHORT-001')
export class AcademicCohortVersionController {
  constructor(private readonly cohorts: AcademicCohortVersionService) {}

  @Post()
  @ApiOperation({
    summary:
      'Publish a new cohort in one published period (idempotent by intent_id)',
  })
  @ApiResponse({ status: 201, type: RecordBoundaryCohortViewDto })
  @ApiResponse({ status: 409, description: WRITE_CONFLICTS })
  @ApiResponse({ status: 422, description: 'ACADEMIC_COHORT_LEVEL_INVALID' })
  publish(
    @Req() req: SchoolCapabilityRequest,
    @Body() dto: RecordBoundaryCohortPublishDto,
  ) {
    return this.cohorts.publish(
      requestActorId(req),
      requestTenantId(req),
      requestRoleScope(req),
      dto,
    );
  }

  @Post(':cohortKey/supersede')
  @ApiOperation({
    summary:
      'Supersede the reviewed version of one cohort (idempotent by intent_id)',
  })
  @ApiResponse({ status: 201, type: RecordBoundaryCohortViewDto })
  @ApiResponse({ status: 409, description: WRITE_CONFLICTS })
  @ApiResponse({
    status: 422,
    description:
      'ACADEMIC_COHORT_LEVEL_INVALID or ACADEMIC_COHORT_CAPACITY_BELOW_MEMBERS',
  })
  supersede(
    @Req() req: SchoolCapabilityRequest,
    @Param('cohortKey', ParseUUIDPipe) cohortKey: string,
    @Body() dto: RecordBoundaryCohortSupersedeDto,
  ) {
    return this.cohorts.supersede(
      requestActorId(req),
      requestTenantId(req),
      requestRoleScope(req),
      cohortKey,
      dto,
    );
  }

  @Get()
  @SchoolCapability(...COHORT_LIST_CAPABILITIES)
  @ApiOperation({
    summary: 'Current cohorts of this school (max 100 per page)',
  })
  @ApiCohortPageOk()
  list(
    @Req() req: SchoolCapabilityRequest,
    @Query() query: RecordBoundaryCohortListQueryDto,
  ) {
    return this.cohorts.list(
      requestActorId(req),
      requestTenantId(req),
      requestRoleScope(req),
      query,
    );
  }

  @Get(':cohortKey/versions')
  @SchoolCapability(...COHORT_READ_CAPABILITIES)
  @ApiOperation({ summary: 'Every version of one cohort, newest first' })
  @ApiOkResponse({ type: [RecordBoundaryCohortViewDto] })
  history(
    @Req() req: SchoolCapabilityRequest,
    @Param('cohortKey', ParseUUIDPipe) cohortKey: string,
  ) {
    return this.cohorts.history(
      requestActorId(req),
      requestTenantId(req),
      requestRoleScope(req),
      cohortKey,
    );
  }
}
