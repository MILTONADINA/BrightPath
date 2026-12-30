import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { ActorOrganizationScope } from '../common/organization-scope.helper';
import {
  examAssessmentScopeWhere,
  examClassScopeWhere,
  examPersonScopeWhere,
} from './exams-scope.helper';
import { PrismaService } from '../prisma/prisma.service';
import { resolveTenantTimezone } from '../common/tenant-timezone.util';
import { ExamsPdfService } from './exams-pdf.service';
import { aggregateExamStats, ExamReportStats } from './exams-report-stats.util';
import { requireExamFilters } from './exams-filter-scope.helper';

// Bound on grade rows physically printed in the PDF body. Stats are ALWAYS
// aggregated over the FULL data set in SQL (aggregateExamStats); this cap only
// limits the per-student rows so a huge term cannot produce an unbounded PDF.
const PDF_GRADE_ROW_CAP = 1000;

@Injectable()
export class ExamsReportsService {
  constructor(
    private prisma: PrismaService,
    private pdfService: ExamsPdfService,
  ) {}

  async getTerms(tenantId: string) {
    return this.prisma.terms.findMany({
      where: { tenant_id: tenantId, retired_at: null },
      take: 100,
      select: { id: true, name: true, is_current: true, number: true },
      orderBy: { number: 'asc' },
    });
  }

  async getClasses(tenantId: string, scope: ActorOrganizationScope) {
    return this.prisma.classes.findMany({
      where: {
        tenant_id: tenantId,
        is_active: true,
        ...examClassScopeWhere(scope),
      },
      take: 100,
      select: { id: true, name: true },
      orderBy: { name: 'asc' },
    });
  }

  async getSubjects(tenantId: string) {
    return this.prisma.subjects.findMany({
      where: { tenant_id: tenantId },
      take: 100,
      select: { id: true, name: true },
      orderBy: { name: 'asc' },
    });
  }

  async getClassSections(tenantId: string, scope: ActorOrganizationScope) {
    return this.prisma.class_sections.findMany({
      // is_active:true — sections of soft-deleted classes must not appear in the
      // exam-completeness class filter (else phantom "ungraded" students).
      where: {
        tenant_id: tenantId,
        is_active: true,
        classes: examClassScopeWhere(scope),
      },
      take: 100,
      select: { id: true, name: true },
      orderBy: { name: 'asc' },
    });
  }

  async getExamReportStats(
    tenantId: string,
    scope: ActorOrganizationScope,
    termId: string,
    classId?: string,
    subjectId?: string,
  ): Promise<ExamReportStats | null> {
    await requireExamFilters(this.prisma, tenantId, scope, {
      termId,
      classId,
      subjectId,
    });
    return aggregateExamStats(
      this.prisma,
      tenantId,
      scope,
      termId,
      classId,
      subjectId,
    );
  }

  async generatePdfReport(
    tenantId: string,
    scope: ActorOrganizationScope,
    termId: string,
    classId?: string,
    courseId?: string,
  ) {
    await requireExamFilters(this.prisma, tenantId, scope, {
      termId,
      classId,
      subjectId: courseId,
    });
    // Scope the term lookup by tenant_id so a caller passing a foreign termId
    // cannot leak another tenant's term label into the report header/filename.
    const term = await this.prisma.terms.findFirst({
      where: { id: termId, tenant_id: tenantId },
      select: { id: true, name: true },
    });
    const whereClause: Prisma.assessmentsWhereInput = {
      term_id: termId,
      tenant_id: tenantId,
      ...examAssessmentScopeWhere(scope),
    };
    if (classId) whereClause.class_section_id = classId;
    // Assessments store the subject in subject_id (there is no course_id column);
    // filtering course_id matched nothing → "No assessments found" whenever a
    // subject was selected. Mirrors aggregateExamStats' subject_id filter.
    if (courseId) whereClause.subject_id = courseId;
    const assessments = await this.prisma.assessments.findMany({
      // prisma-scan-allow-unbounded: bounded by term_id+tenant_id (a single
      // term's assessments); the report must aggregate over the FULL set — a
      // take cap is exactly the truncation bug this fix removed.
      where: whereClause,
      select: { id: true, name: true, type: true, max_marks: true },
    });
    if (assessments.length === 0)
      return {
        data: null,
        message: 'No assessments found for the given filters',
      };
    // Stats come from the SQL aggregate over the FULL grade set (not the capped
    // row slice below), so PDF analytics stay correct at any scale.
    const stats = await aggregateExamStats(
      this.prisma,
      tenantId,
      scope,
      termId,
      classId,
      courseId,
    );
    // Bounded preview of grade rows for the printed table only.
    const grades = await this.prisma.grades.findMany({
      where: {
        deleted_at: null,
        assessment_id: { in: assessments.map((a) => a.id) },
        tenant_id: tenantId,
        students: { tenant_id: tenantId, ...examPersonScopeWhere(scope) },
      },
      take: PDF_GRADE_ROW_CAP,
      include: {
        students: {
          select: {
            id: true,
            admission_number: true,
            profiles: { select: { full_name: true } },
          },
        },
        subjects: { select: { id: true, name: true } },
        assessments: { select: { id: true, name: true, max_marks: true } },
      },
    });
    const timezone = await resolveTenantTimezone(this.prisma, tenantId);
    const reportDay = new Intl.DateTimeFormat('en-CA', {
      timeZone: timezone,
    }).format(new Date());
    const pdfBuffer = await this.pdfService.createExamPdf(
      {
        term: term ? { id: term.id, name: term.name } : null,
        filters: { classId: classId ?? null, courseId: courseId ?? null },
        assessments,
        grades,
        stats: stats
          ? {
              totalStudents: stats.totalStudents,
              averageScore: stats.averageScore,
              highestScore: stats.highestScore,
              lowestScore: stats.lowestScore,
              passRate: stats.passRate,
            }
          : null,
      },
      timezone,
    );
    return {
      pdf: pdfBuffer.toString('base64'),
      contentType: 'application/pdf',
      filename: `exam-report-${term?.name ?? 'unknown'}-${reportDay}.pdf`,
      statistics: stats,
      generatedAt: new Date().toISOString(),
    };
  }
}
