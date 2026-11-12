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
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { fetchAllPages } from './export-students-paging.helper';
import { gradeExportPage, requireExportLeaf } from './export-leaf-scope.helper';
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
    @Req()
    req: AuthenticatedRequest & { organizationScope?: ActorOrganizationScope },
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
    // Feature 52 FR-001: the ADR-006 school/leaf predicate is part of the query,
    // before paging. A caller scoped to no school reads nothing (fail closed).
    const leaf = requireExportLeaf(req.organizationScope);
    // Paged: an unbounded select is silently capped at PostgREST max_rows.
    const { data: grades, error } = await fetchAllPages<
      Record<string, unknown>
    >(
      gradeExportPage(this.supabase.getClient(), tenantId, leaf, {
        studentId,
        termId,
      }),
    );

    if (error) {
      // Log the full Supabase error server-side; never leak it to the client
      // (raw messages bypass the production error scrubber).
      this.logger.error(
        `Failed to export grades for tenant ${tenantId}: ${error.message}`,
      );
      throw new InternalServerErrorException('Failed to export grades');
    }

    // No post-fetch filtering (FR-001): every row here already passed the tenant,
    // assessment/subject tenant and learner-school predicates inside the query.
    const flattenedGrades = (grades || []).map((g) => {
      const subjects = g.subjects as Record<string, unknown> | undefined;
      return {
        subject_name: asString(subjects?.name, 'N/A'),
        score: Number(g.marks_obtained) || 0,
        // Real column is letter_grade; `grade`/`teacher_name` don't exist on the
        // grades row. Teacher column dropped rather than emit a dead column.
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
