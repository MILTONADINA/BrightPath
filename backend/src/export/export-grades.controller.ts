import { Throttle } from '@nestjs/throttler';
import {
  Controller,
  Get,
  Query,
  Res,
  Param,
  Req,
  UseGuards,
  BadRequestException,
  Logger,
  InternalServerErrorException,
} from '@nestjs/common';
import { isUUID } from 'class-validator';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiProduces,
  ApiQuery,
} from '@nestjs/swagger';
import { Response } from 'express';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { DataExportService } from './export.service';
import { SupabaseService } from '../supabase/supabase.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { requireTenantId } from '../common/require-tenant-id';
import {
  ExportLifecycleDataset,
  ExportLifecycleGuard,
} from './export-lifecycle-guard';
import {
  ExportLifecycleCarrier,
  applyCompletenessHeaders,
  requireExportLifecycle,
} from './export-lifecycle.helper';
import { loadGradeExportRows } from './export-grades-query.helper';
import { setDownloadHeaders } from '../common/security-content/download-headers.helper';
import { LegacyGradesExportQueryDto } from './dto/legacy-grades-export-query.dto';

@ApiTags('Export')
@ApiBearerAuth('supabase-jwt')
// Exports are heavy (full-table reads + file generation) — tighter than the
// global tier so a single client cannot monopolize the worker (audit BDB).
@Throttle({ medium: { limit: 10, ttl: 60_000 } })
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({
  description:
    'EXPORT_CAPABILITY_REQUIRED, EXPORT_PURPOSE_NOT_AUTHORIZED or RECIPIENT_NOT_VERIFIED (BP-EXPORT-001, disabled in release 1; denial audited)',
})
@Controller('export')
@UseGuards(SupabaseGuard, RolesGuard, ExportLifecycleGuard)
@Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
export class ExportGradesController {
  private readonly logger = new Logger(ExportGradesController.name);
  constructor(
    private readonly exportService: DataExportService,
    private readonly supabase: SupabaseService,
  ) {}

  @Get('grades/:format')
  @ExportLifecycleDataset('grades')
  @ApiOperation({
    summary: 'Export grades in CSV, Excel, or PDF format',
    description:
      'Needs export.generate plus ?purpose and a verified ?recipient_id. A result stopped at the ceiling carries X-Export-Completeness: PARTIAL.',
  })
  @ApiQuery({ name: 'purpose', required: true })
  @ApiQuery({ name: 'recipient_id', required: true, format: 'uuid' })
  @ApiQuery({ name: 'studentId', required: false, format: 'uuid' })
  @ApiQuery({ name: 'termId', required: false, format: 'uuid' })
  @ApiProduces('text/csv', 'application/pdf')
  @ApiOkResponse({
    description: 'File of allowlisted grade columns from one school',
  })
  async exportGrades(
    @Param('format') format: 'csv' | 'excel' | 'pdf',
    @Query() query: LegacyGradesExportQueryDto,
    @Req() req: AuthenticatedRequest & ExportLifecycleCarrier,
    @Res() res: Response,
  ) {
    // Fail closed: the service-role key bypasses RLS, so tenant and school
    // isolation are enforced in the query itself.
    const tenantId = requireTenantId(req.user.tenant_id);
    const grant = requireExportLifecycle(req, 'grades');
    const { studentId, termId } = query;
    // uuid columns: reject a malformed token with a 400 instead of a 22P02 500.
    if (studentId && !isUUID(studentId)) {
      throw new BadRequestException('Invalid studentId');
    }
    if (termId && !isUUID(termId)) {
      throw new BadRequestException('Invalid termId');
    }
    const { data, error, completeness } = await loadGradeExportRows(
      this.supabase.getClient(),
      tenantId,
      grant.organizationId,
      { studentId, termId },
    );
    if (error || !data) {
      // Log server-side only; raw messages bypass the production error scrubber.
      this.logger.error(
        `Failed to export grades for tenant ${tenantId}: ${error?.message ?? 'no data'}`,
      );
      throw new InternalServerErrorException('Failed to export grades');
    }

    const file = await this.exportService.exportGrades(
      data,
      format,
      undefined,
      grant.columns,
    );

    applyCompletenessHeaders(res, completeness);
    setDownloadHeaders(res, {
      contentType: file.mimeType,
      filename: `grades-${Date.now()}.${file.extension}`,
    });
    res.send(file.data);
  }
}
