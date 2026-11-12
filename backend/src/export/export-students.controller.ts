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
  ForbiddenException,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { Response } from 'express';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { DataExportService } from './export.service';
import { SupabaseService } from '../supabase/supabase.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { fetchAllPages } from './export-students-paging.helper';
import { flattenStudentExportRow } from './export-students-row.helper';
import {
  FeatureEntitlementGuard,
  RequireEntitlement,
} from '../entitlements/feature-entitlement.guard';
import { requireTenantId } from '../common/require-tenant-id';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { supabaseLeafFilter } from './cohort-totals.helper';

@ApiTags('Export')
@ApiBearerAuth('supabase-jwt')
// Exports are heavy (full-table reads + file generation) — tighter than the
// global tier so a single client cannot monopolize the worker (audit BDB).
@Throttle({ medium: { limit: 10, ttl: 60_000 } })
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('export')
@UseGuards(SupabaseGuard, RolesGuard, FeatureEntitlementGuard)
@RequireEntitlement('bulk_operations')
@Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
export class ExportStudentsController {
  private readonly logger = new Logger(ExportStudentsController.name);

  constructor(
    private readonly exportService: DataExportService,
    private readonly supabase: SupabaseService,
  ) {}

  @Get('students/:format')
  @ApiOperation({ summary: 'Export students in CSV, Excel, or PDF format' })
  async exportStudents(
    @Param('format') format: 'csv' | 'excel' | 'pdf',
    @Req()
    req: AuthenticatedRequest & { organizationScope?: ActorOrganizationScope },
    @Res() res: Response,
  ) {
    const tenantId = requireTenantId(req.user.tenant_id);
    // Feature 52 FR-001: the school/leaf predicate is part of the query, before paging.
    // A caller scoped to no school reads nothing; a missing scope fails closed.
    const leaf = supabaseLeafFilter(req.organizationScope);
    if (leaf.kind === 'NONE') {
      throw new ForbiddenException('Your role is not scoped to any school');
    }
    // Paged: a single unbounded select is capped at PostgREST max_rows (1000)
    // and comes back with error === null, so a 1,400-student register would
    // download as an official-looking file missing 400 students.
    const { data: students, error } = await fetchAllPages<
      Record<string, unknown>
    >((from, to) => {
      const tenantQuery = this.supabase
        .getClient()
        .from('students')
        .select(
          // Explicit allowlist — only the columns consumed by the flattened
          // export output below. Avoid SELECT '*' to prevent over-fetching
          // (and leaking) unrelated student PII columns.
          `
        admission_number,
        first_name,
        last_name,
        current_status,
        profiles:profiles!students_profile_id_fkey(full_name, tenant_id),
        student_enrollments(
          id,
          tenant_id,
          status,
          deleted_at,
          enrollment_date,
          class_sections:class_sections!student_enrollments_class_section_id_fkey(name, tenant_id),
          grade_levels:grade_levels!student_enrollments_grade_level_id_fkey(name, tenant_id)
        )
      `,
        )
        .eq('tenant_id', tenantId);
      const scopedQuery =
        leaf.kind === 'IN'
          ? tenantQuery.in('organization_id', leaf.ids)
          : tenantQuery;
      return (
        scopedQuery
          .is('deleted_at', null)
          // Deterministic order is required for range paging to be stable.
          .order('id', { ascending: true })
          .range(from, to)
      );
    });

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
      await this.exportService.exportStudents(flattenedStudents, format);

    res.setHeader('Content-Type', mimeType);
    res.setHeader(
      'Content-Disposition',
      `attachment; filename=students-${Date.now()}.${extension}`,
    );

    res.send(data);
  }
}
