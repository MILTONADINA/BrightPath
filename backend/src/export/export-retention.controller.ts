import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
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
import {
  ExportRetentionService,
  type OfflineViewResult,
  type RetainedReportView,
} from './export-retention.service';

/**
 * FR-017: retained offline report. Shipped disabled in FIRST_SCHOOL_PORTAL_V1
 * by ExportLifecycleDisabledGuard; V1 approves no retention.
 */
@ApiTags('Export')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('exports')
@UseGuards(ExportLifecycleDisabledGuard, SupabaseGuard)
export class ExportRetentionController {
  constructor(private readonly retention: ExportRetentionService) {}

  @Post(':id/retained-report')
  @ApiOperation({
    summary:
      'Retain an encrypted offline report where the release profile approves it (FR-017)',
  })
  retain(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: AuthenticatedRequest,
  ): Promise<RetainedReportView> {
    return this.retention.retain(
      requireRequestUserId(req),
      requireRequestTenantId(req),
      id,
    );
  }

  @Get(':id/retained-report')
  @ApiOperation({
    summary:
      'Offline view decision: shows as-of identity, or locks/purges on expiry or revocation; never renews authority (FR-017)',
  })
  offlineView(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: AuthenticatedRequest,
  ): Promise<OfflineViewResult> {
    return this.retention.offlineView(
      requireRequestUserId(req),
      requireRequestTenantId(req),
      id,
    );
  }
}
