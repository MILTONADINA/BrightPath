import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { ReportCardsPdfService } from './report-cards-pdf.service';

@Injectable()
export class ReportCardsService {
  constructor(
    private prisma: PrismaService,
    private pdf: ReportCardsPdfService,
  ) {}

  async generateReportCard(
    studentId: string,
    termId: string,
    tenantId: string,
  ): Promise<Buffer> {
    const student = await this.prisma.students.findFirst({
      where: { id: studentId, tenant_id: tenantId },
      include: {
        student_enrollments: {
          where: { deleted_at: null },
          include: { class_sections: true },
          orderBy: { created_at: 'desc' },
          take: 1,
        },
      },
    });

    if (!student) throw new NotFoundException('Student not found');

    const term = await this.prisma.terms.findFirst({
      where: { id: termId, tenant_id: tenantId },
      include: { academic_years: true },
    });

    const grades = await this.prisma.grades.findMany({
      where: {
        deleted_at: null,
        student_id: studentId,
        tenant_id: tenantId,
        assessments: { term_id: termId },
      },
      include: { subjects: true, assessments: true },
      take: 500,
    });

    const attendanceEntries = await this.prisma.attendance_entries.findMany({
      where: {
        student_id: studentId,
        tenant_id: tenantId,
        ...(term?.start_date || term?.end_date
          ? {
              attendance_records: {
                date: {
                  ...(term.start_date
                    ? { gte: new Date(term.start_date) }
                    : {}),
                  ...(term.end_date ? { lte: new Date(term.end_date) } : {}),
                },
              },
            }
          : {}),
      },
      take: 1000,
    });

    const currentClass =
      student.student_enrollments?.[0]?.class_sections?.name || 'N/A';

    return this.pdf.createPdf({
      student: {
        name: `${student.first_name} ${student.last_name}`,
        admission_number: student.admission_number,
        class: currentClass,
      },
      term: term?.name || 'Term 1',
      academic_year:
        term?.academic_years?.name || new Date().getFullYear().toString(),
      grades: grades.map((g) => ({
        subject: g.subjects?.name || 'Unknown',
        score: Number(g.marks_obtained),
        grade:
          g.letter_grade ||
          this.pdf.calculateLetterGrade(Number(g.percentage || 0)),
        remarks: g.remarks || undefined,
      })),
      attendance: {
        present: attendanceEntries.filter((a) => a.status === 'present').length,
        absent: attendanceEntries.filter((a) => a.status === 'absent').length,
        total: attendanceEntries.length,
      },
    });
  }

  calculateLetterGrade(percentage: number): string {
    return this.pdf.calculateLetterGrade(percentage);
  }

  async generateBulkReportCards(
    classId: string,
    termId: string,
    tenantId: string,
  ): Promise<{ studentId: string; pdfBuffer: Buffer }[]> {
    const enrollments = await this.prisma.student_enrollments.findMany({
      where: {
        deleted_at: null,
        class_section_id: classId,
        tenant_id: tenantId,
        status: 'enrolled',
      },
      include: {
        students: { select: { id: true, first_name: true, last_name: true } },
      },
      take: 500,
    });

    const results: { studentId: string; pdfBuffer: Buffer }[] = [];
    for (const enrollment of enrollments) {
      const pdfBuffer = await this.generateReportCard(
        enrollment.student_id,
        termId,
        tenantId,
      );
      results.push({ studentId: enrollment.student_id, pdfBuffer });
    }
    return results;
  }
}
