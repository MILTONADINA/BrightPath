import { Injectable, NotFoundException } from '@nestjs/common';
import { ENROLLED_STATUSES } from '../../students/enrollment-status';
import { PrismaService } from '../../prisma/prisma.service';
import { resolveTenantTimezone } from '../../common/tenant-timezone.util';
import { ReportCardsPdfService } from './report-cards-pdf.service';
import {
  loadReportCardGradeResolver,
  loadReportCardGradeResolvers,
} from './report-card-grading.helper';
import { loadTermYearEnrollment } from './report-card-term-class.helper';
import {
  AttendanceRecord,
  GradeRecord,
  StudentRecord,
  TermRecord,
  attendanceWhere,
  buildCardData,
  groupBy,
} from './report-cards.helpers';
import {
  loadCompleteReportCardAttendance,
  loadCompleteReportCardGrades,
  loadCompleteReportCardRoster,
  REPORT_CARD_ROSTER_BATCH_SIZE,
} from './report-card-complete-read.helper';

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

    // TRUTH-038: no term-keyed row (writers leave term_id NULL) falls back to the
    // enrollment governing the requested term's academic year.
    if (!student.student_enrollments?.length) {
      const yearEnrollment = await loadTermYearEnrollment(
        this.prisma,
        studentId,
        termId,
        tenantId,
      );
      if (yearEnrollment) student.student_enrollments = [yearEnrollment];
    }

    // A missing/deleted/cross-tenant term must 404: buildCardData falls back to
    // `term?.name || 'Term 1'` + the current year and attendanceWhere drops its
    // date bounds, so an invalid period renders as an authoritative report card.
    const term = (await this.prisma.terms.findFirst({
      where: { id: termId, tenant_id: tenantId },
      include: { academic_years: true },
    })) as TermRecord | null;
    if (!term) throw new NotFoundException('Term not found');

    const grades = (await loadCompleteReportCardGrades(this.prisma, {
      deleted_at: null,
      student_id: studentId,
      tenant_id: tenantId,
      assessments: { term_id: termId, deleted_at: null },
      // verified_at preserves legacy explicit grade publishes; the assessment
      // status covers the named release workflow. is_published alone is too
      // broad because it is also true during verified-but-unreleased review.
      OR: [
        { verified_at: { not: null } },
        { assessments: { status: 'released', deleted_at: null } },
      ],
    })) as unknown as GradeRecord[];

    const attendanceEntries = (await loadCompleteReportCardAttendance(
      this.prisma,
      attendanceWhere([studentId], tenantId, term),
    )) as unknown as AttendanceRecord[];

    const [letterGrade, timezone] = await Promise.all([
      loadReportCardGradeResolver(
        this.prisma,
        tenantId,
        student.organization_id ?? null,
      ),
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
    const enrollments = await loadCompleteReportCardRoster(this.prisma, {
      deleted_at: null,
      class_section_id: classId,
      tenant_id: tenantId,
      status: { in: ENROLLED_STATUSES },
    });

    if (enrollments.length === 0) return [];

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

    const [letterFor, timezone] = await Promise.all([
      loadReportCardGradeResolvers(this.prisma, tenantId, enrollments),
      resolveTenantTimezone(this.prisma, tenantId),
    ]);

    const results: { studentId: string; pdfBuffer: Buffer }[] = [];
    for (
      let start = 0;
      start < enrollments.length;
      start += REPORT_CARD_ROSTER_BATCH_SIZE
    ) {
      const roster = enrollments.slice(
        start,
        start + REPORT_CARD_ROSTER_BATCH_SIZE,
      );
      const studentIds = roster.map((enrollment) => enrollment.student_id);
      const [grades, attendance] = await Promise.all([
        loadCompleteReportCardGrades(this.prisma, {
          deleted_at: null,
          tenant_id: tenantId,
          student_id: { in: studentIds },
          assessments: { term_id: termId, deleted_at: null },
          // Bulk PDFs are persisted/emailed too. Match the single-card visibility
          // gate so a staff-started job cannot bake review-stage marks into them.
          OR: [
            { verified_at: { not: null } },
            { assessments: { status: 'released', deleted_at: null } },
          ],
        }) as unknown as Promise<GradeRecord[]>,
        loadCompleteReportCardAttendance(
          this.prisma,
          attendanceWhere(studentIds, tenantId, term),
        ) as unknown as Promise<AttendanceRecord[]>,
      ]);
      const gradesByStudent = groupBy(grades, (grade) => grade.student_id);
      const attendanceByStudent = groupBy(
        attendance,
        (entry) => entry.student_id,
      );

      for (const enrollment of roster) {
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
            letterFor(enrollment.students?.organization_id ?? null),
          ),
          timezone,
        );
        results.push({ studentId, pdfBuffer });
      }
    }
    return results;
  }
}
