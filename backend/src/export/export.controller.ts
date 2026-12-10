import { Throttle } from '@nestjs/throttler';
import { Controller, Get, UseGuards, Req, Res, Query } from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiQuery,
} from '@nestjs/swagger';
import type { Response } from 'express';
import type { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { SupabaseService } from '../supabase/supabase.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import {
  loadStaffExportJson,
  loadStudentExportJson,
} from './export-json.helper';
import { requireTenantId } from '../common/require-tenant-id';
import { LegacyExportQueryDto } from './dto/legacy-export-query.dto';
import {
  ExportLifecycleDataset,
  ExportLifecycleGuard,
} from './export-lifecycle-guard';
import {
  ExportLifecycleCarrier,
  applyCompletenessHeaders,
  projectExportColumns,
  requireExportLifecycle,
} from './export-lifecycle.helper';

const LIFECYCLE_DOC =
  'BP-EXPORT-001: needs export.generate (deny-by-default), a stated purpose and a recipient verified for it; disabled in release 1. A result stopped at the ceiling answers 200 with X-Export-Completeness: PARTIAL and X-Export-Code: EXPORT.RESULT.PARTIAL.';

/**
 * Legacy JSON exports (FR-004 / FR-006). Role rank only admits the request;
 * ExportLifecycleGuard enforces the BP-EXPORT-001 lifecycle (capability,
 * purpose, verified recipient, column allowlist) and audits every refusal
 * without payload. Rows come from one school only and carry only the
 * purpose's allowlisted columns.
 */
@ApiTags('Export')
@ApiBearerAuth('supabase-jwt')
// Exports are heavy (full-table reads) — tighter than global so one client can't monopolize the worker (audit BDB).
@Throttle({ medium: { limit: 10, ttl: 60_000 } })
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({
  description:
    'EXPORT_CAPABILITY_REQUIRED, EXPORT_PURPOSE_NOT_AUTHORIZED or RECIPIENT_NOT_VERIFIED (denial audited)',
})
@ApiQuery({ name: 'purpose', required: true, example: 'statutory_return' })
@ApiQuery({ name: 'recipient_id', required: true, format: 'uuid' })
@Controller('export')
@UseGuards(SupabaseGuard, RolesGuard, ExportLifecycleGuard)
@Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
export class ExportController {
  constructor(private readonly supabase: SupabaseService) {}

  @Get('students/json')
  @ExportLifecycleDataset('students')
  @ApiOperation({
    summary: 'Get students data as JSON',
    description: LIFECYCLE_DOC,
  })
  @ApiOkResponse({
    description: 'Allowlisted student columns of one school',
    schema: {
      type: 'array',
      items: { type: 'object', additionalProperties: true },
    },
  })
  async getStudentsJson(
    @Req() req: AuthenticatedRequest & ExportLifecycleCarrier,
    @Res({ passthrough: true }) res: Response,
    @Query() _query: LegacyExportQueryDto,
  ) {
    const tenantId = requireTenantId(req.user.tenant_id);
    const grant = requireExportLifecycle(req, 'students');
    const { rows, completeness } = await loadStudentExportJson(
      this.supabase.getClient(),
      tenantId,
      grant.organizationId,
    );
    applyCompletenessHeaders(res, completeness);
    return projectExportColumns(rows, grant.columns);
  }

  @Get('staff/json')
  @ExportLifecycleDataset('staff')
  @ApiOperation({
    summary: 'Get staff data as JSON',
    description: LIFECYCLE_DOC,
  })
  @ApiOkResponse({
    description: 'Allowlisted staff columns of one school',
    schema: {
      type: 'array',
      items: { type: 'object', additionalProperties: true },
    },
  })
  async getStaffJson(
    @Req() req: AuthenticatedRequest & ExportLifecycleCarrier,
    @Res({ passthrough: true }) res: Response,
    @Query() _query: LegacyExportQueryDto,
  ) {
    const tenantId = requireTenantId(req.user.tenant_id);
    const grant = requireExportLifecycle(req, 'staff');
    const { rows, completeness } = await loadStaffExportJson(
      this.supabase.getClient(),
      tenantId,
      grant.organizationId,
    );
    applyCompletenessHeaders(res, completeness);
    return projectExportColumns(rows, grant.columns);
  }
}
