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
import { COHORT_EXPORT_ROUTE_ROLES } from '../common/capabilities/api-cohort-export.capabilities';
import { CohortExportLifecycleService } from './cohort-export-lifecycle.service';
import { CohortExportRetrievalService } from './cohort-export-retrieval.service';
import {
  cohortExportActor,
  type CohortExportHttpRequest,
} from './api-cohort-export-request.helper';
import {
  CohortExportContentQueryDto,
  CohortExportIntentDto,
  CohortExportJobDto,
} from './dto/api-cohort-export.dto';

/**
 * BPB-API-COHORT-EXPORT cancel, revoke and proxy read (FR-005, FR-012, FR-013, FR-014).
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

  @Get(':id/content')
  @ApiProduces('application/octet-stream')
  @ApiOperation({
    summary: 'Proxy read of one chunk; re-authorized at every chunk boundary',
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
