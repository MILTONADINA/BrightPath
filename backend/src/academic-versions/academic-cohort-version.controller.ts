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
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { AcademicCohortVersionService } from './academic-cohort-version.service';
import {
  CohortVersionBodyDto,
  ListCohortHistoryQueryDto,
  PublishCohortDto,
} from './dto/cohort-version.dto';
import { ACADEMIC_VERSION_WRITE_ROLES } from './academic-version-intent.helper';

/** Cohort (class) versions: create, supersede, history (BP-ACADEMIC-COHORT-001). */
@ApiTags('Academic Versions')
@ApiBearerAuth('supabase-jwt')
@Controller('academic-versions/cohorts')
@UseGuards(SupabaseGuard, RolesGuard)
export class AcademicCohortVersionController {
  constructor(private readonly service: AcademicCohortVersionService) {}

  @Post()
  @Roles(...ACADEMIC_VERSION_WRITE_ROLES)
  @ApiOperation({ summary: 'Create a cohort in one published academic period' })
  @ApiCreatedResponse({ description: 'Published cohort version' })
  @ApiConflictResponse({
    description: 'Period not published, or intent conflict',
  })
  @ApiNotFoundResponse({ description: 'Period not found in this school' })
  create(@Body() dto: CohortVersionBodyDto, @Req() req: AuthenticatedRequest) {
    return this.service.createCohort(req.user.sub, dto);
  }

  @Post(':cohort_key/versions')
  @Roles(...ACADEMIC_VERSION_WRITE_ROLES)
  @ApiOperation({
    summary: 'Supersede the current cohort version with a new one',
  })
  @ApiOkResponse({ description: 'New published cohort version' })
  @ApiNotFoundResponse({ description: 'No current cohort version' })
  @ApiConflictResponse({
    description: 'Concurrent supersession or intent conflict',
  })
  supersede(
    @Param('cohort_key', ParseUUIDPipe) cohortKey: string,
    @Body() dto: CohortVersionBodyDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.service.supersedeCohort(req.user.sub, cohortKey, dto);
  }

  @Post(':cohort_key/versions/:version_id/publish')
  @Roles(...ACADEMIC_VERSION_WRITE_ROLES)
  @ApiOperation({
    summary: 'Publish a draft cohort version, superseding the current one',
  })
  @ApiOkResponse({ description: 'Published cohort version' })
  @ApiNotFoundResponse({
    description: 'Cohort version not found in this school',
  })
  @ApiConflictResponse({
    description: 'Version is not a draft, or its period is not published',
  })
  publish(
    @Param('cohort_key', ParseUUIDPipe) cohortKey: string,
    @Param('version_id', ParseUUIDPipe) versionId: string,
    @Body() dto: PublishCohortDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.service.publishCohort(req.user.sub, cohortKey, versionId, dto);
  }

  @Get(':cohort_key/history')
  @Roles(...ACADEMIC_VERSION_WRITE_ROLES)
  @ApiOperation({
    summary: 'List every version of one cohort (max 100 per page)',
  })
  @ApiOkResponse({ description: 'Paginated cohort version history' })
  history(
    @Param('cohort_key', ParseUUIDPipe) cohortKey: string,
    @Query() query: ListCohortHistoryQueryDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.service.history(req.user.sub, cohortKey, query);
  }
}
