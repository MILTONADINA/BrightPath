import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Request,
  UseGuards,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import {
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiHeader,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiServiceUnavailableResponse,
  ApiTags,
} from '@nestjs/swagger';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { SupabaseGuard } from '../auth/supabase.guard';
import { AdmitsAnySchoolGrant } from '../auth/role-grants/school-grant-door.helper';
import {
  COHORT_EXPORT_ROUTE_ROLES,
  cohortExportDoorCapabilities,
} from '../common/capabilities/api-cohort-export.capabilities';
import { CohortExportService } from './cohort-export.service';
import { CohortExportRetrievalService } from './cohort-export-retrieval.service';
import {
  cohortExportActor,
  type CohortExportHttpRequest,
} from './api-cohort-export-request.helper';
import {
  CohortExportJobDto,
  CohortExportListDto,
  CohortExportListQueryDto,
  CohortExportRequestDto,
  CohortExportRetrievalDto,
  CohortExportRetrievalRequestDto,
} from './dto/api-cohort-export.dto';

/**
 * BPB-API-COHORT-EXPORT routes (feature 52), relative to /api/v1. Thin: DTO binding,
 * route roles, Idempotency-Key and Swagger. Capabilities are deny-by-default
 * (OWNER-GRANT-001) and no purpose has decided limits, so every route refuses until a
 * profile admits it. Denials share one not-found body so existence never leaks.
 * Cancel, revoke and the proxy read live in ApiCohortExportLifecycleController.
 */
@ApiTags('Cohort Exports')
@ApiBearerAuth('supabase-jwt')
@ApiForbiddenResponse({ description: 'Export capability not granted' })
@ApiNotFoundResponse({
  description: 'EXPORT.NOT_FOUND (absent, foreign or denied)',
})
@Throttle({ medium: { limit: 10, ttl: 60_000 } })
@Controller('exports')
@UseGuards(SupabaseGuard, RolesGuard)
@Roles(...COHORT_EXPORT_ROUTE_ROLES)
export class ApiCohortExportController {
  constructor(
    private readonly exports: CohortExportService,
    private readonly retrievals: CohortExportRetrievalService,
  ) {}

  @Post()
  @AdmitsAnySchoolGrant(cohortExportDoorCapabilities('REQUEST'))
  @ApiHeader({ name: 'Idempotency-Key', required: true })
  @ApiOperation({
    summary: 'Request a purpose-specific export (FR-004, FR-005)',
  })
  @ApiCreatedResponse({ type: CohortExportJobDto })
  @ApiConflictResponse({
    description: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
  })
  request(
    @Request() req: CohortExportHttpRequest,
    @Body() dto: CohortExportRequestDto,
  ): Promise<CohortExportJobDto> {
    return this.exports.request(cohortExportActor(req), dto);
  }

  @Get()
  @AdmitsAnySchoolGrant(cohortExportDoorCapabilities('READ'))
  @ApiOperation({
    summary: 'List my and my confirmed-recipient exports (keyset, max 100)',
  })
  @ApiOkResponse({ type: CohortExportListDto })
  list(
    @Request() req: CohortExportHttpRequest,
    @Query() query: CohortExportListQueryDto,
  ): Promise<CohortExportListDto> {
    return this.exports.list(cohortExportActor(req), query.limit, query.cursor);
  }

  @Get(':id')
  @AdmitsAnySchoolGrant(cohortExportDoorCapabilities('READ'))
  @ApiOperation({
    summary: 'Export state, completeness and truncation evidence',
  })
  @ApiOkResponse({ type: CohortExportJobDto })
  get(
    @Request() req: CohortExportHttpRequest,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<CohortExportJobDto> {
    return this.exports.get(cohortExportActor(req), id);
  }

  @Post(':id/retrievals')
  @AdmitsAnySchoolGrant(cohortExportDoorCapabilities('RETRIEVE'))
  @ApiHeader({ name: 'Idempotency-Key', required: true })
  @ApiOperation({
    summary: 'Obtain a one-purpose proxy retrieval grant (FR-011, FR-014)',
  })
  @ApiCreatedResponse({ type: CohortExportRetrievalDto })
  @ApiServiceUnavailableResponse({
    description: 'EXPORT.DISCLOSURE.RECEIPT_UNAVAILABLE',
  })
  retrieve(
    @Request() req: CohortExportHttpRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CohortExportRetrievalRequestDto,
  ): Promise<CohortExportRetrievalDto> {
    return this.retrievals.grant(cohortExportActor(req), id, dto);
  }
}
