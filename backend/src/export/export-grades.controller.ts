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
} from '@nestjs/swagger';
import { Response } from 'express';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { DataExportService } from './export.service';
import { SupabaseService } from '../supabase/supabase.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { requireTenantId } from '../common/require-tenant-id';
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
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('export')
@UseGuards(SupabaseGuard, RolesGuard)
@Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
export class ExportGradesController {
  private readonly logger = new Logger(ExportGradesController.name);
  constructor(
    private readonly exportService: DataExportService,
    private readonly supabase: SupabaseService,
  ) {}
  @Get('grades/:format')
  @ApiOperation({ summary: 'Export grades in CSV, Excel, or PDF format' })
  async exportGrades(
    @Param('format') format: 'csv' | 'excel' | 'pdf',
    @Query('studentId') studentId: string,
    @Query('termId') termId: string,
    @Req() req: AuthenticatedRequest,
    @Res() res: Response,
  ) {
    // Fail closed: never run an unscoped query. The backend uses the
    // service-role key (RLS is bypassed), so tenant isolation MUST be
    // enforced in the query itself — see export-students.controller.ts.
    const tenantId = requireTenantId(req.user.tenant_id);
    // grades.student_id / term_id are uuid columns; a malformed token 22P02s
    // deep in the PostgREST filter and surfaces as an opaque 500. Reject up
    // front with a 400 (matches grades-assessment-reads.controller.ts).
    if (studentId && !isUUID(studentId)) {
      throw new BadRequestException('Invalid studentId');
    }
    if (termId && !isUUID(termId)) {
      throw new BadRequestException('Invalid termId');
    }
    let query = this.supabase
      .getClient()
      .from('grades')
      .select(
        `
        *,
        assessments:assessments!grades_assessment_id_fkey(name, tenant_id),
        subjects:subjects!grades_subject_id_fkey(name, tenant_id)
      `,
      )
      .eq('tenant_id', tenantId)
      // Honor the soft-delete invariant: tombstoned (corrected/removed) grades
      // must never appear in an official export. The service-role key bypasses
      // RLS, so this filter is the only correctness guard — without it the
      // teacher revise-and-reinsert flow leaks BOTH the stale tombstoned row
      // and its live replacement into the CSV/Excel/PDF (mirrors
      // export-students.controller.ts).
      .is('deleted_at', null)
      // FR-009: an unpublished grade (draft, submitted, returned) never leaves the
      // export. Publication and release both stamp verified_at.
      .not('verified_at', 'is', null);

    if (studentId) {
      query = query.eq('student_id', studentId);
    }
    if (termId) {
      query = query.eq('term_id', termId);
    }

    const { data: grades, error } = await query;

    if (error) {
      // Log the full Supabase error server-side; never leak it to the client
      // (raw messages bypass the production error scrubber).
      this.logger.error(
        `Failed to export grades for tenant ${tenantId}: ${error.message}`,
      );
      throw new InternalServerErrorException('Failed to export grades');
    }

    const tenantGrades = (grades || []).filter((g: Record<string, unknown>) => {
      const assessment = g.assessments as Record<string, unknown> | undefined;
      const subject = g.subjects as Record<string, unknown> | undefined;
      return (
        (!assessment?.tenant_id || assessment.tenant_id === tenantId) &&
        (!subject?.tenant_id || subject.tenant_id === tenantId)
      );
    });
    const flattenedGrades = tenantGrades.map((g: Record<string, unknown>) => {
      const subjects = g.subjects as Record<string, unknown> | undefined;
      return {
        subject_name: asString(subjects?.name, 'N/A'),
        score: Number(g.marks_obtained) || 0,
        // Real column is letter_grade; `grade`/`teacher_name` don't exist on the
        // grades row, so both were permanently 'N/A'. Teacher column dropped
        // (below + export.service) rather than emit a dead column.
        grade: (g.letter_grade as string) || 'N/A',
        comments: (g.remarks as string) || '',
      };
    });

    const { data, mimeType, extension } = await this.exportService.exportGrades(
      flattenedGrades,
      format,
    );

    res.setHeader('Content-Type', mimeType);
    res.setHeader(
      'Content-Disposition',
      `attachment; filename=grades-${Date.now()}.${extension}`,
    );

    res.send(data);
  }
}
