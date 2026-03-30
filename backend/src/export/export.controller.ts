import { Controller, Get, Query, Res, Param, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { Response } from 'express';
import { DataExportService } from './export.service';
import { SupabaseService } from '../supabase/supabase.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';

/**
 * Type-safe string extraction from unknown types.
 * Returns fallback if value is null, undefined, or not a string.
 */
function asString(value: unknown, fallback = ''): string {
  if (value === null || value === undefined) return fallback;
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean')
    return String(value);
  return fallback;
}

@ApiTags('Export')
@ApiBearerAuth('supabase-jwt')
@Controller('export')
@UseGuards(SupabaseGuard, RolesGuard)
@Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
export class ExportController {
  constructor(
    private readonly exportService: DataExportService,
    private readonly supabase: SupabaseService,
  ) {}

  /**
   * Get students data as JSON (for frontend data fetching)
   */
  @ApiOperation({ summary: 'Export students as JSON' })
  @ApiResponse({ status: 200, description: 'Export students as JSON' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @Get('students/json')
  @ApiOperation({ summary: 'Get students data as JSON' })
  async getStudentsJson(@Query('tenantId') tenantId: string) {
    const { data: students, error } = await this.supabase
      .getClient()
      .from('students')
      .select(
        `
        admission_number,
        first_name,
        last_name,
        current_status,
        profiles:profiles!students_profile_id_fkey(full_name, email, phone, date_of_birth, gender),
        student_enrollments(
          status,
          enrollment_date,
          grade_levels:grade_levels!student_enrollments_grade_level_id_fkey(name)
        )
      `,
      )
      .eq('tenant_id', tenantId)
      .is('deleted_at', null);

    if (error) {
      throw error;
    }

    return (students || []).map((s: Record<string, unknown>) => {
      const profiles = s.profiles as Record<string, unknown> | undefined;
      const enrollments = s.student_enrollments as
        | Array<Record<string, unknown>>
        | undefined;
      const enrollment = enrollments?.find((e) => e.status === 'enrolled');
      const gradeLevels = enrollment?.grade_levels as
        | Record<string, unknown>
        | undefined;

      return {
        admission_number: s.admission_number,
        full_name:
          profiles?.full_name ||
          `${asString(s.first_name)} ${asString(s.last_name)}`.trim(),
        email: profiles?.email || null,
        phone: profiles?.phone || null,
        date_of_birth: profiles?.date_of_birth || null,
        gender: profiles?.gender || null,
        status: s.current_status,
        grade_level: gradeLevels?.name || 'N/A',
        enrollment_date: enrollment?.enrollment_date || null,
      };
    });
  }

  @ApiOperation({ summary: 'Export staff as JSON' })
  @ApiResponse({ status: 200, description: 'Export staff as JSON' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  /**
   * Get staff data as JSON (for frontend data fetching)
   */
  @Get('staff/json')
  @ApiOperation({ summary: 'Get staff data as JSON' })
  async getStaffJson(@Query('tenantId') tenantId: string) {
    const { data: staff, error } = await this.supabase
      .getClient()
      .from('staff')
      .select(
        `
        employee_number,
        hire_date,
        profiles:profiles!staff_profile_id_fkey(full_name, email, phone),
        user_roles(role)
      `,
      )
      .eq('tenant_id', tenantId);

    if (error) {
      throw error;
    }

    return (staff || []).map((s: Record<string, unknown>) => {
      const profiles = s.profiles as Record<string, unknown> | undefined;
      const roles = s.user_roles as Array<Record<string, unknown>> | undefined;

      return {
        full_name: profiles?.full_name || null,
        email: profiles?.email || null,
        phone: profiles?.phone || null,
        employee_number: s.employee_number,
        hire_date: s.hire_date || null,
        role: roles?.[0]?.role || 'N/A',
      };
    });
  }

  @Get('students/:format')
  @ApiOperation({ summary: 'Export students in CSV, Excel, or PDF format' })
  async exportStudents(
    @Param('format') format: 'csv' | 'excel' | 'pdf',
    @Query('tenantId') tenantId: string,
    @Res() res: Response,
  ) {
    // Fetch students with their profiles and enrollments
    const { data: students, error } = await this.supabase
      .getClient()
      .from('students')
      .select(
        `
        *,
        profiles:profiles!students_profile_id_fkey(full_name),
        student_enrollments(
          id,
          status,
          enrollment_date,
          class_sections:class_sections!student_enrollments_class_section_id_fkey(name),
          grade_levels:grade_levels!student_enrollments_grade_level_id_fkey(name)
        )
      `,
      )
      .eq('tenant_id', tenantId)
      .is('deleted_at', null);

    if (error) {
      res.status(500).json({ error: error.message });
      return;
    }

    const flattenedStudents = (students || []).map(
      (s: Record<string, unknown>) => {
        const enrollments = s.student_enrollments as
          | Array<Record<string, unknown>>
          | undefined;
        const enrollment = enrollments?.find(
          (e: Record<string, unknown>) => e.status === 'enrolled',
        );
        const profiles = s.profiles as Record<string, unknown> | undefined;
        const gradeLevels = enrollment?.grade_levels as
          | Record<string, unknown>
          | undefined;
        return {
          admission_number: s.admission_number,
          first_name:
            asString(s.first_name) ||
            asString(profiles?.full_name).split(' ')[0] ||
            '',
          last_name:
            asString(s.last_name) ||
            asString(profiles?.full_name).split(' ').slice(1).join(' ') ||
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
      @ApiOperation({ summary: 'Export grades in specified format' })
      @ApiResponse({ status: 200, description: 'Export grades in specified format' })
      @ApiResponse({ status: 401, description: 'Unauthorized' })
      `attachment; filename=students-${Date.now()}.${extension}`,
    );

    res.send(data);
  }

  @Get('grades/:format')
  @ApiOperation({ summary: 'Export grades in CSV, Excel, or PDF format' })
  async exportGrades(
    @Param('format') format: 'csv' | 'excel' | 'pdf',
    @Query('studentId') studentId: string,
    @Query('termId') termId: string,
    @Res() res: Response,
  ) {
    let query = this.supabase
      .getClient()
      .from('grades')
      .select(
        `
        *,
        assessments:assessments!grades_assessment_id_fkey(name),
        subjects:subjects!grades_subject_id_fkey(name)
      `,
      );

    if (studentId) {
      query = query.eq('student_id', studentId);
    }
    if (termId) {
      query = query.eq('term_id', termId);
    }

    const { data: grades, error } = await query;

    if (error) {
      res.status(500).json({ error: error.message });
      return;
    }

    const flattenedGrades = (grades || []).map((g: Record<string, unknown>) => {
      const subjects = g.subjects as Record<string, unknown> | undefined;
      return {
        subject_name: asString(subjects?.name, 'N/A'),
        score: Number(g.marks_obtained) || 0,
        grade: (g.grade as string) || 'N/A',
        teacher_name: (g.teacher_name as string) || 'N/A',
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
