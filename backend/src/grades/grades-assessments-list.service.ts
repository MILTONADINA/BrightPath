import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  cohortListMeta,
  readListSnapshot,
} from '../common/list-snapshot.helper';
import { currentStudentGradeWhere } from './grades-learner-visibility.helper';
import { exhaustIdCursorPages } from './grades-complete-read.helper';
import {
  assessmentReadScopeWhere,
  type AssessmentReadCaller,
} from '../assessments/assessment-read.helper';
import { type CappedListPage } from './grades-capped-list.helper';
import { workflowAssessmentPage } from './grades-assessments-workflow-page.helper';

/** Read-only, organization-scoped assessment lists and portal aggregates. */
@Injectable()
export class GradesAssessmentsListService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * List the tenant's assessments for the grade-book grid. Optional name and
   * parent-class predicates are applied in SQL before the bounded result set.
   * Returns rows enriched with class/subject/term names.
   */
  async listForPortal(
    tenantId: string,
    search?: string,
    parentClassId?: string,
    page = 1,
    limit = 25,
    termId?: string,
    caller?: AssessmentReadCaller,
  ) {
    const where: Prisma.assessmentsWhereInput = caller
      ? await assessmentReadScopeWhere(this.prisma, tenantId, caller)
      : { tenant_id: tenantId };
    if (search && search.trim()) {
      where.name = { contains: search.trim(), mode: 'insensitive' };
    }
    if (parentClassId) where.class_section_id = parentClassId;
    if (termId) where.term_id = termId;
    // US-52.1 / FR-001 / FR-002: page rows and cohort count share one snapshot
    // under the same scope predicate.
    const { value, as_of } = await readListSnapshot(this.prisma, async (tx) => {
      const [rows, count] = await Promise.all([
        tx.assessments.findMany({
          where,
          include: {
            classes: { select: { name: true } },
            courses: { select: { course_name: true, course_code: true } },
            subjects: { select: { name: true } },
            terms: { select: { name: true } },
          },
          orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
          skip: (page - 1) * limit,
          take: limit,
        }),
        tx.assessments.count({ where }),
      ]);
      return { rows, count };
    });
    return {
      data: value.rows,
      meta: cohortListMeta({
        page,
        limit,
        cohortTotal: value.count,
        pageCount: value.rows.length,
        asOf: as_of,
        scope: { where },
      }),
    };
  }

  /**
   * Assessment-workflow / approval list: the tenant's assessments surfaced with
   * their workflow status so reviewers (HOD / exam officer / principal) can act
   * on pending items. Shaped as a flat list; empty array when none exist.
   */
  async workflowList(
    tenantId: string,
    caller?: AssessmentReadCaller,
    page?: CappedListPage,
  ) {
    const where: Prisma.assessmentsWhereInput = caller
      ? await assessmentReadScopeWhere(this.prisma, tenantId, caller)
      : { tenant_id: tenantId };
    return workflowAssessmentPage(this.prisma, where, page);
  }

  /**
   * Workflow summary counts for the portal's assessment-stats widget.
   * `completed` = released, `inReview` = verified/submitted/in_review,
   * everything else (draft/rejected/null) counts as `pending`.
   */
  async workflowStats(tenantId: string, caller?: AssessmentReadCaller) {
    const where: Prisma.assessmentsWhereInput = caller
      ? await assessmentReadScopeWhere(this.prisma, tenantId, caller)
      : { tenant_id: tenantId };
    const grouped = await this.prisma.assessments.groupBy({
      by: ['workflow_status'],
      where,
      _count: { _all: true },
    });
    let total = 0;
    let completed = 0;
    let inReview = 0;
    let pending = 0;
    for (const g of grouped) {
      const n = g._count._all;
      total += n;
      const s = (g.workflow_status ?? 'draft').toLowerCase();
      if (s === 'released' || s === 'completed' || s === 'published') {
        completed += n;
      } else if (
        s === 'verified' ||
        s === 'submitted' ||
        s === 'in_review' ||
        s === 'pending_review'
      ) {
        inReview += n;
      } else {
        pending += n;
      }
    }
    return { total, completed, pending, inReview };
  }

  /**
   * Per-assessment count of entered grades for a term. Returns
   * `[{ assessment_id, entered_count }]` for every assessment in the term that
   * has at least one grade row (assessments with zero grades are reported with
   * entered_count 0). Tenant-scoped on both the assessment set and grade rows.
   */
  async gradeStatsByTerm(
    tenantId: string,
    termId: string,
    caller?: AssessmentReadCaller,
  ) {
    const where: Prisma.assessmentsWhereInput = caller
      ? await assessmentReadScopeWhere(this.prisma, tenantId, caller)
      : { tenant_id: tenantId };
    where.term_id = termId;
    // INV-TRUTH-004: the ids feed a second aggregate and zero-fill, so exhaust
    // every stable page before treating the assessment set as complete.
    const assessments = await exhaustIdCursorPages((page) =>
      this.prisma.assessments.findMany({
        // prisma-scan-allow-unbounded: page supplies take:500 + id cursor.
        where,
        select: { id: true },
        ...page,
      }),
    );
    const assessmentIds = assessments.map((a) => a.id);
    if (assessmentIds.length === 0) return [];

    const grouped = await this.prisma.grades.groupBy({
      by: ['assessment_id'],
      where: {
        deleted_at: null,
        tenant_id: tenantId,
        assessment_id: { in: assessmentIds },
        ...currentStudentGradeWhere(),
      },
      _count: { _all: true },
    });
    const counts = new Map<string, number>(
      grouped.map((g) => [g.assessment_id, g._count._all]),
    );
    return assessmentIds.map((id) => ({
      assessment_id: id,
      entered_count: counts.get(id) ?? 0,
    }));
  }
}
