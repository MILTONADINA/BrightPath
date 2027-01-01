import { Throttle } from '@nestjs/throttler';
import {
  Controller,
  Get,
  Res,
  Param,
  UseGuards,
  Req,
  Logger,
  InternalServerErrorException,
  Query,
} from '@nestjs/common';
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
import {
  STUDENT_FILE_EXPORT_SELECT,
  flattenStudentExportRow,
} from './export-students-row.helper';
import {
  ExportLifecycleDataset,
  ExportLifecycleGuard,
} from './export-lifecycle-guard';
import {
  ExportLifecycleCarrier,
  applyCompletenessHeaders,
  fetchPagesWithCompleteness,
  requireExportLifecycle,
} from './export-lifecycle.helper';
import {
  FeatureEntitlementGuard,
  RequireEntitlement,
} from '../entitlements/feature-entitlement.guard';
import { requireTenantId } from '../common/require-tenant-id';
import { setDownloadHeaders } from '../common/security-content/download-headers.helper';
import { LegacyExportQueryDto } from './dto/legacy-export-query.dto';
import { SchoolDataExport } from '../common/decorators/school-data-export.decorator';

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
@UseGuards(
  SupabaseGuard,
  RolesGuard,
  FeatureEntitlementGuard,
  ExportLifecycleGuard,
)
@RequireEntitlement('bulk_operations')
@Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
export class ExportStudentsController {
  private readonly logger = new Logger(ExportStudentsController.name);

  constructor(
    private readonly exportService: DataExportService,
    private readonly supabase: SupabaseService,
  ) {}

  @Get('students/:format')
  @SchoolDataExport()
  @ExportLifecycleDataset('students')
  @ApiOperation({
    summary: 'Export students in CSV, Excel, or PDF format',
    description:
      'Needs export.generate plus ?purpose and a verified ?recipient_id. A result stopped at the ceiling carries X-Export-Completeness: PARTIAL.',
  })
  @ApiQuery({ name: 'purpose', required: true })
  @ApiQuery({ name: 'recipient_id', required: true, format: 'uuid' })
  @ApiProduces('text/csv', 'application/pdf')
  @ApiOkResponse({ description: 'File of allowlisted columns from one school' })
  async exportStudents(
    @Param('format') format: 'csv' | 'excel' | 'pdf',
    @Req() req: AuthenticatedRequest & ExportLifecycleCarrier,
    @Res() res: Response,
    @Query() _query: LegacyExportQueryDto,
  ) {
    const tenantId = requireTenantId(req.user.tenant_id);
    const grant = requireExportLifecycle(req, 'students');
    // Paged to completeness inside tenant + school; the ceiling yields partial
    // metadata instead of an official-looking short file or an error.
    const {
      data: students,
      error,
      completeness,
    } = await fetchPagesWithCompleteness<Record<string, unknown>>((from, to) =>
      this.supabase
        .getClient()
        .from('students')
        .select(STUDENT_FILE_EXPORT_SELECT)
        .eq('tenant_id', tenantId)
        .eq('organization_id', grant.organizationId)
        .is('deleted_at', null)
        // Deterministic order is required for range paging to be stable.
        .order('id', { ascending: true })
        .range(from, to),
    );

    if (error) {
      // Log the full Supabase error server-side; never leak it to the client
      // (raw messages bypass the production error scrubber).
      this.logger.error(
        `Failed to export students for tenant ${tenantId}: ${error.message}`,
      );
      throw new InternalServerErrorException('Failed to export students');
    }

    const flattenedStudents = (students || []).map((student) =>
      flattenStudentExportRow(student, tenantId),
    );

    const { data, mimeType, extension } =
      await this.exportService.exportStudents(
        flattenedStudents,
        format,
        grant.columns,
      );

    applyCompletenessHeaders(res, completeness);
    setDownloadHeaders(res, {
      contentType: mimeType,
      filename: `students-${Date.now()}.${extension}`,
    });

    res.send(data);
  }
}
