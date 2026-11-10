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
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import type { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import {
  requireRequestTenantId,
  requireRequestUserId,
} from '../common/guards/request-user-id';
import { ExportLifecycleDisabledGuard } from './export-lifecycle-disabled.guard';
import { type ExportListPage } from './export-lifecycle-list.helper';
import {
  ExportLifecycleService,
  type ExportJobView,
} from './export-lifecycle.service';
import { CreateExportDto } from './dto/create-export.dto';
import { CreateRetrievalDto } from './dto/create-retrieval.dto';
import { CursorListQueryDto } from '../common/dto/cursor-list-query.dto';
import {
  ExportRetrievalService,
  type RetrievalGrantView,
} from './export-retrieval.service';

/**
 * FR-004 / FR-005 / US-52.2 lifecycle routes. Shipped disabled in
 * FIRST_SCHOOL_PORTAL_V1: ExportLifecycleDisabledGuard refuses before auth.
 */
@ApiTags('Export')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('exports')
@UseGuards(ExportLifecycleDisabledGuard, SupabaseGuard)
export class ExportLifecycleController {
  constructor(
    private readonly exports: ExportLifecycleService,
    private readonly retrievals: ExportRetrievalService,
  ) {}

  @Post()
  @ApiOperation({ summary: 'Request one purpose-specific export (REQUESTED)' })
  create(
    @Body() body: CreateExportDto,
    @Req() req: AuthenticatedRequest,
  ): Promise<ExportJobView> {
    return this.exports.requestExport(requireRequestUserId(req), {
      organizationId: body.organization_id,
      purpose: body.purpose,
      intentId: body.intent_id,
      filters: body.filters ?? {},
    });
  }

  @Get()
  @ApiOperation({
    summary: 'List my export jobs (keyset, at most 100 per page)',
  })
  list(
    @Query() query: CursorListQueryDto,
    @Req() req: AuthenticatedRequest,
  ): Promise<ExportListPage> {
    return this.exports.listExports(requireRequestUserId(req), {
      limit: query.limit ?? 25,
      after: query.after,
    });
  }

  @Get(':id')
  @ApiOperation({ summary: 'Export job state, completeness and expiry' })
  get(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: AuthenticatedRequest,
  ): Promise<ExportJobView> {
    return this.exports.getExport(requireRequestUserId(req), id);
  }

  @Post(':id/cancel')
  @ApiOperation({
    summary: 'Cancel before READY (terminal FAILED, never READY)',
  })
  cancel(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: AuthenticatedRequest,
  ): Promise<ExportJobView> {
    return this.exports.cancelExport(requireRequestUserId(req), id);
  }

  @Post(':id/retrievals')
  @ApiOperation({
    summary:
      'Obtain a one-purpose retrieval grant after re-authorization (receipt first)',
  })
  retrieve(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: CreateRetrievalDto,
    @Req() req: AuthenticatedRequest,
  ): Promise<RetrievalGrantView> {
    return this.retrievals.requestRetrieval(
      requireRequestUserId(req),
      requireRequestTenantId(req),
      id,
      body.recipient_id,
    );
  }

  @Post(':id/revoke')
  @ApiOperation({
    summary:
      'Revoke future access; never claims delivered bytes can be recalled',
  })
  revoke(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.retrievals.revokeExport(
      requireRequestUserId(req),
      requireRequestTenantId(req),
      id,
    );
  }
}
