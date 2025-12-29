import { Controller, Get, Query, Res, Param, UseGuards } from '@nestjs/common';
import { Response } from 'express';
import { DataExportService } from './export.service';
import { SupabaseService } from '../supabase/supabase.service';
import { SupabaseGuard } from '../auth/supabase.guard';

@Controller('export')
@UseGuards(SupabaseGuard)
export class ExportController {
  constructor(
    private readonly exportService: DataExportService,
    private readonly supabase: SupabaseService,
  ) {}

  @Get('students/:format')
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

    const flattenedStudents = (students || []).map((s: any) => {
      const enrollment = s.student_enrollments?.find(
        (e: any) => e.status === 'enrolled',
      );
      return {
        admission_number: s.admission_number,
        first_name: s.first_name || s.profiles?.full_name?.split(' ')[0] || '',
        last_name:
          s.last_name ||
          s.profiles?.full_name?.split(' ').slice(1).join(' ') ||
          '',
        grade_level: enrollment?.grade_levels?.name || 'N/A',
        current_status: s.current_status,
        enrollment_date: enrollment?.enrollment_date || null,
      };
    });

    const { data, mimeType, extension } =
      await this.exportService.exportStudents(flattenedStudents, format);

    res.setHeader('Content-Type', mimeType);
    res.setHeader(
      'Content-Disposition',
      `attachment; filename=students-${Date.now()}.${extension}`,
    );

    res.send(data);
  }

  @Get('grades/:format')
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

    const flattenedGrades = (grades || []).map((g: any) => ({
      subject_name: g.subjects?.name || 'N/A',
      score: Number(g.marks_obtained) || 0,
      grade: g.grade || 'N/A',
      teacher_name: g.teacher_name || 'N/A',
      comments: g.remarks || '',
    }));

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
