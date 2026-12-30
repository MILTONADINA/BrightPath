import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Request,
  Res,
  UseGuards,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import {
  ApiBearerAuth,
  ApiConflictResponse,
  ApiForbiddenResponse,
  ApiHeader,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiProduces,
  ApiTags,
} from '@nestjs/swagger';
import type { Response } from 'express';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { SupabaseGuard } from '../auth/supabase.guard';
import { AdmitsAnySchoolGrant } from '../auth/role-grants/school-grant-door.helper';
import {
  COHORT_EXPORT_ROUTE_ROLES,
  cohortExportDoorCapabilities,
} from '../common/capabilities/api-cohort-export.capabilities';
import { CohortExportLifecycleService } from './cohort-export-lifecycle.service';
import { CohortExportRetrievalService } from './cohort-export-retrieval.service';
import {
  cohortExportActor,
  type CohortExportHttpRequest,
} from './api-cohort-export-request.helper';
import { refusePhysicalIssue } from './cohort-export-delivery.helper';
import { ReleaseOperationDisabled } from '../common/decorators/release-operation-disabled.decorator';
import {
  CohortExportContentQueryDto,
  CohortExportIntentDto,
  CohortExportJobDto,
  CohortExportPhysicalIssueDto,
  CohortExportPhysicalIssueRequestDto,
} from './dto/api-cohort-export.dto';

/**
 * BPB-API-COHORT-EXPORT cancel, revoke, proxy read and physical issue (FR-005,
 * FR-012, FR-013, FR-014, FR-016).
 * Revoke stops future access only: the response and the runbook state that delivered
 * bytes cannot be recalled. The proxy re-authorizes before every chunk.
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
export class ApiCohortExportLifecycleController {
  constructor(
    private readonly lifecycle: CohortExportLifecycleService,
    private readonly retrievals: CohortExportRetrievalService,
  ) {}

  @Post(':id/cancel')
  @AdmitsAnySchoolGrant(cohortExportDoorCapabilities('CANCEL'))
  @HttpCode(200)
  @ApiHeader({ name: 'Idempotency-Key', required: true })
  @ApiOperation({ summary: 'Cancel before READY; terminal and replay-safe' })
  @ApiOkResponse({ type: CohortExportJobDto })
  @ApiConflictResponse({ description: 'EXPORT.STATE.CONFLICT' })
  cancel(
    @Request() req: CohortExportHttpRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() _intent: CohortExportIntentDto,
  ): Promise<CohortExportJobDto> {
    return this.lifecycle.cancel(cohortExportActor(req), id);
  }

  @Post(':id/revoke')
  @AdmitsAnySchoolGrant(cohortExportDoorCapabilities('REVOKE'))
  @HttpCode(200)
  @ApiHeader({ name: 'Idempotency-Key', required: true })
  @ApiOperation({
    summary:
      'Revoke future access; already delivered bytes cannot be recalled (FR-013)',
  })
  @ApiOkResponse({ type: CohortExportJobDto })
  @ApiConflictResponse({ description: 'EXPORT.STATE.CONFLICT' })
  revoke(
    @Request() req: CohortExportHttpRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() _intent: CohortExportIntentDto,
  ): Promise<CohortExportJobDto> {
    return this.lifecycle.revoke(cohortExportActor(req), id);
  }

  /** FR-016: deny-by-default; no V1 profile enables physical issue (open question). */
  @Post(':id/physical-issues')
  @HttpCode(200)
  @ApiHeader({ name: 'Idempotency-Key', required: true })
  @ApiOperation({ summary: 'Record a physical issue with custody (disabled)' })
  @ApiOkResponse({ type: CohortExportPhysicalIssueDto })
  @ApiNotFoundResponse({ description: 'EXPORT.PURPOSE.DISABLED (not enabled)' })
  physicalIssue(
    @Request() req: CohortExportHttpRequest,
    @Param('id', ParseUUIDPipe) _id: string,
    @Body() dto: CohortExportPhysicalIssueRequestDto,
  ): CohortExportPhysicalIssueDto {
    return refusePhysicalIssue(cohortExportActor(req), dto);
  }

  @Get(':id/content')
  @AdmitsAnySchoolGrant(cohortExportDoorCapabilities('RETRIEVE'))
  @ReleaseOperationDisabled('cohort.export.content.read')
  @ApiProduces('application/octet-stream')
  @ApiOperation({
    summary: 'Proxy read of one chunk; re-authorized at every chunk boundary',
  })
  @ApiOkResponse({
    description:
      'One chunk of the export bytes; X-Export-Last-Chunk says whether it is the last',
    schema: { type: 'string', format: 'binary' },
    headers: {
      'X-Export-Last-Chunk': {
        schema: { type: 'string', enum: ['true', 'false'] },
      },
    },
  })
  async content(
    @Request() req: CohortExportHttpRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: CohortExportContentQueryDto,
    @Res() res: Response,
  ): Promise<void> {
    const { bytes, last } = await this.retrievals.readChunk(
      cohortExportActor(req),
      id,
      query.retrieval_id,
      query.chunk ?? 0,
    );
    res.setHeader('Content-Type', 'application/octet-stream');
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Export-Last-Chunk', last ? 'true' : 'false');
    res.send(bytes);
  }
}
