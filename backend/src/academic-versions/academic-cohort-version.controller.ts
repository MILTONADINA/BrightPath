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
import { AcademicCohortVersionService } from './academic-cohort-version.service';
import {
  ACADEMIC_VERSION_PUBLISH_ROLES,
  ACADEMIC_VERSION_READ_ROLES,
} from './academic-version-common.helper';
import {
  RecordBoundaryCohortListQueryDto,
  RecordBoundaryCohortPublishDto,
  RecordBoundaryCohortSupersedeDto,
  RecordBoundaryCohortViewDto,
} from './dto/record-boundary-cohort.dto';

const WRITE_CONFLICTS =
  'ACADEMIC_VERSION_STALE, ACADEMIC_VERSION_INTENT_REUSED, ACADEMIC_PERIOD_NOT_PUBLISHED or ACADEMIC_INSTITUTION_MODEL_UNAVAILABLE';

/** Class/cohort versions (BP-ACADEMIC-COHORT-001, FR-005). */
@ApiTags('Academic versions')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('academic/cohorts')
@UseGuards(SupabaseGuard, RolesGuard)
export class AcademicCohortVersionController {
  constructor(private readonly cohorts: AcademicCohortVersionService) {}

  @Post()
  @Roles(...ACADEMIC_VERSION_PUBLISH_ROLES)
  @ApiOperation({ summary: 'Publish a new cohort in one published period (idempotent by intent_id)' })
  @ApiResponse({ status: 201, type: RecordBoundaryCohortViewDto })
  @ApiResponse({ status: 409, description: WRITE_CONFLICTS })
  @ApiResponse({ status: 422, description: 'ACADEMIC_COHORT_LEVEL_INVALID' })
  publish(@Req() req: RoleScopedRequest, @Body() dto: RecordBoundaryCohortPublishDto) {
    return this.cohorts.publish(requestActorId(req), requestTenantId(req), requestRoleScope(req), dto);
  }

  @Post(':cohortKey/supersede')
  @Roles(...ACADEMIC_VERSION_PUBLISH_ROLES)
  @ApiOperation({ summary: 'Supersede the reviewed version of one cohort (idempotent by intent_id)' })
  @ApiResponse({ status: 201, type: RecordBoundaryCohortViewDto })
  @ApiResponse({ status: 409, description: WRITE_CONFLICTS })
  @ApiResponse({
    status: 422,
    description: 'ACADEMIC_COHORT_LEVEL_INVALID or ACADEMIC_COHORT_CAPACITY_BELOW_MEMBERS',
  })
  supersede(
    @Req() req: RoleScopedRequest,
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
  @Roles(...ACADEMIC_VERSION_READ_ROLES)
  @ApiOperation({ summary: 'Current cohorts of this school (max 100 per page)' })
  @ApiOkResponse({ description: 'Cursor page of published cohort versions' })
  list(@Req() req: RoleScopedRequest, @Query() query: RecordBoundaryCohortListQueryDto) {
    return this.cohorts.list(requestActorId(req), requestTenantId(req), requestRoleScope(req), query);
  }

  @Get(':cohortKey/versions')
  @Roles(...ACADEMIC_VERSION_READ_ROLES)
  @ApiOperation({ summary: 'Every version of one cohort, newest first' })
  @ApiOkResponse({ type: [RecordBoundaryCohortViewDto] })
  history(@Req() req: RoleScopedRequest, @Param('cohortKey', ParseUUIDPipe) cohortKey: string) {
    return this.cohorts.history(requestActorId(req), requestTenantId(req), requestRoleScope(req), cohortKey);
  }
}
