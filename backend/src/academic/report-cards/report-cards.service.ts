import { Injectable, NotFoundException } from '@nestjs/common';
import { ENROLLED_STATUSES } from '../../students/enrollment-status';
import { PrismaService } from '../../prisma/prisma.service';
import { resolveTenantTimezone } from '../../common/tenant-timezone.util';
import { ReportCardsPdfService } from './report-cards-pdf.service';
import { loadReportCardGradeResolver } from './report-card-grading.helper';
import {
  AttendanceRecord,
  GradeRecord,
  StudentRecord,
  TermRecord,
  attendanceWhere,
  buildCardData,
  groupBy,
} from './report-cards.helpers';

// Hard cap on how many students a single bulk run will batch-fetch/render,
// guarding against an unbounded roster driving memory/query blowups.
const MAX_BULK_ROSTER = 500;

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
    const student = (await this.prisma.students.findFirst({
      where: { id: studentId, tenant_id: tenantId, deleted_at: null },
      include: {
        student_enrollments: {
          // A historical card must show the class for the requested term, not
          // the student's newest class after a promotion or transfer.
          where: { deleted_at: null, term_id: termId },
          include: { class_sections: true },
          orderBy: { created_at: 'desc' },
          take: 1,
        },
      },
    })) as StudentRecord | null;

    if (!student) throw new NotFoundException('Student not found');

    // A missing/deleted/cross-tenant term must 404: buildCardData falls back to
    // `term?.name || 'Term 1'` + the current year and attendanceWhere drops its
    // date bounds, so an invalid period renders as an authoritative report card.
    const term = (await this.prisma.terms.findFirst({
      where: { id: termId, tenant_id: tenantId },
      include: { academic_years: true },
    })) as TermRecord | null;
    if (!term) throw new NotFoundException('Term not found');

    const grades = (await this.prisma.grades.findMany({
      where: {
        deleted_at: null,
        student_id: studentId,
        tenant_id: tenantId,
        assessments: { term_id: termId },
        // verified_at preserves legacy explicit grade publishes; the assessment
        // status covers the named release workflow. is_published alone is too
        // broad because it is also true during verified-but-unreleased review.
        OR: [
          { verified_at: { not: null } },
          { assessments: { status: 'released' } },
        ],
      },
      include: { subjects: true, assessments: true },
      take: 500,
    })) as unknown as GradeRecord[];

    const attendanceEntries = (await this.prisma.attendance_entries.findMany({
      where: attendanceWhere([studentId], tenantId, term),
      take: 1000,
    })) as unknown as AttendanceRecord[];

    const [letterGrade, timezone] = await Promise.all([
      loadReportCardGradeResolver(this.prisma, tenantId),
      resolveTenantTimezone(this.prisma, tenantId),
    ]);
    return this.pdf.createPdf(
      buildCardData(student, term, grades, attendanceEntries, letterGrade),
      timezone,
    );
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
        status: { in: ENROLLED_STATUSES },
      },
      include: {
        students: {
          select: {
            id: true,
            first_name: true,
            last_name: true,
            admission_number: true,
          },
        },
        class_sections: { select: { name: true } },
      },
      take: MAX_BULK_ROSTER,
    });

    const studentIds = enrollments
      .map((e) => e.student_id)
      .slice(0, MAX_BULK_ROSTER);
    if (studentIds.length === 0) return [];

    // Hoist the term lookup out of the per-student loop (it was re-fetched on
    // every iteration) and batch grades + attendance for the whole roster in
    // two queries instead of ~4 queries per student.
    // A missing/deleted/cross-tenant term must 404: buildCardData falls back to
    // `term?.name || 'Term 1'` + the current year and attendanceWhere drops its
    // date bounds, so an invalid period renders as an authoritative report card.
    const term = (await this.prisma.terms.findFirst({
      where: { id: termId, tenant_id: tenantId },
      include: { academic_years: true },
    })) as TermRecord | null;
    if (!term) throw new NotFoundException('Term not found');

    const grades = (await this.prisma.grades.findMany({
      where: {
        deleted_at: null,
        tenant_id: tenantId,
        student_id: { in: studentIds },
        assessments: { term_id: termId },
        // Bulk PDFs are persisted/emailed too. Match the single-card visibility
        // gate so a staff-started job cannot bake review-stage marks into them.
        OR: [
          { verified_at: { not: null } },
          { assessments: { status: 'released' } },
        ],
      },
      include: { subjects: true, assessments: true },
      take: 500 * studentIds.length,
    })) as unknown as GradeRecord[];

    const attendance = (await this.prisma.attendance_entries.findMany({
      where: attendanceWhere(studentIds, tenantId, term),
      take: 1000 * studentIds.length,
    })) as unknown as AttendanceRecord[];

    const gradesByStudent = groupBy(grades, (g) => g.student_id);
    const attendanceByStudent = groupBy(attendance, (a) => a.student_id);
    const [letterGrade, timezone] = await Promise.all([
      loadReportCardGradeResolver(this.prisma, tenantId),
      resolveTenantTimezone(this.prisma, tenantId),
    ]);

    const results: { studentId: string; pdfBuffer: Buffer }[] = [];
    for (const enrollment of enrollments) {
      const studentId = enrollment.student_id;
      const student = {
        ...enrollment.students,
        student_enrollments: [{ class_sections: enrollment.class_sections }],
      } as unknown as StudentRecord;
      const pdfBuffer = await this.pdf.createPdf(
        buildCardData(
          student,
          term,
          gradesByStudent.get(studentId) ?? [],
          attendanceByStudent.get(studentId) ?? [],
          letterGrade,
        ),
        timezone,
      );
      results.push({ studentId, pdfBuffer });
    }
    return results;
  }
}
