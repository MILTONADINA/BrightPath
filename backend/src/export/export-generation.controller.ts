import {
  Body,
  Controller,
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
  ExportGenerationService,
  type PagedReadView,
} from './export-generation.service';
import { RecordPagedReadDto } from './dto/record-paged-read.dto';

/**
 * FR-007: snapshot verdict for the pages of one generation. Shipped disabled in
 * FIRST_SCHOOL_PORTAL_V1 by ExportLifecycleDisabledGuard.
 */
@ApiTags('Export')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('exports')
@UseGuards(ExportLifecycleDisabledGuard, SupabaseGuard)
export class ExportGenerationController {
  constructor(private readonly generation: ExportGenerationService) {}

  @Post(':id/paged-read-verdict')
  @ApiOperation({
    summary:
      'Check generation pages against the frozen snapshot: CONFLICT, PARTIAL or COMPLETE (FR-007)',
  })
  verdict(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: RecordPagedReadDto,
    @Req() req: AuthenticatedRequest,
  ): Promise<PagedReadView> {
    return this.generation.recordPagedRead(
      requireRequestUserId(req),
      requireRequestTenantId(req),
      id,
      body.pages.map((page) => ({
        snapshotDigest: page.snapshot_digest,
        readDigest: page.read_digest,
        rowCount: page.row_count,
      })),
    );
  }
}
