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
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { Response } from 'express';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { DataExportService } from './export.service';
import { SupabaseService } from '../supabase/supabase.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { ENROLLED_STATUSES } from '../students/enrollment-status';
import { fetchAllPages } from './export-students-paging.helper';
import {
  FeatureEntitlementGuard,
  RequireEntitlement,
} from '../entitlements/feature-entitlement.guard';

function asString(value: unknown, fallback = ''): string {
  if (value === null || value === undefined) return fallback;
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean')
    return String(value);
  return fallback;
}

@ApiTags('Export')
@ApiBearerAuth('supabase-jwt')
// Exports are heavy (full-table reads + file generation) — tighter than the
// global tier so a single client cannot monopolize the worker (audit BDB).
@Throttle({ medium: { limit: 10, ttl: 60_000 } })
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
    @Req() req: AuthenticatedRequest,
    @Res() res: Response,
  ) {
    const tenantId = req.user.tenant_id || '';
    // Paged: a single unbounded select is capped at PostgREST max_rows (1000)
    // and comes back with error === null, so a 1,400-student register would
    // download as an official-looking file missing 400 students.
    const { data: students, error } = await fetchAllPages<
      Record<string, unknown>
    >((from, to) =>
      this.supabase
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
        .eq('tenant_id', tenantId)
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

    const flattenedStudents = (students || []).map(
      (s: Record<string, unknown>) => {
        const enrollments = s.student_enrollments as
          | Array<Record<string, unknown>>
          | undefined;
        const tenantEnrollments = enrollments?.filter((e) => {
          const classSection = e.class_sections as Record<string, unknown> | undefined;
          const gradeLevel = e.grade_levels as Record<string, unknown> | undefined;
          return (
            (!e.tenant_id || e.tenant_id === tenantId) &&
            (!classSection?.tenant_id || classSection.tenant_id === tenantId) &&
            (!gradeLevel?.tenant_id || gradeLevel.tenant_id === tenantId)
          );
        });
        // Skip soft-deleted enrollments: DELETE /enrollments/:id sets deleted_at
        // but leaves status unchanged, so a tombstoned row still matches
        // ENROLLED_STATUSES — without this the export would take grade_level /
        // enrollment_date from an un-enrolled (deleted) enrollment.
        const enrollment = tenantEnrollments?.find(
          (e: Record<string, unknown>) =>
            !e.deleted_at && ENROLLED_STATUSES.includes(e.status as string),
        );
        const profiles = s.profiles as Record<string, unknown> | undefined;
        const profileName =
          !profiles?.tenant_id || profiles.tenant_id === tenantId
            ? asString(profiles?.full_name)
            : '';
        const gradeLevels = enrollment?.grade_levels as
          Record<string, unknown> | undefined;
        return {
          admission_number: s.admission_number,
          first_name:
            asString(s.first_name) ||
            profileName.split(' ')[0] ||
            '',
          last_name:
            asString(s.last_name) ||
            profileName.split(' ').slice(1).join(' ') ||
            '',
          grade_level: asString(gradeLevels?.name, 'N/A'),
          current_status: s.current_status,
          enrollment_date: enrollment?.enrollment_date || null,
        };
      },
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
