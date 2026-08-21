import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { Prisma } from '@prisma/client';
import { CreateGradeDto } from './dto/create-grade.dto';
import { SetupGradingSystemsDto } from './dto/setup-grading-systems.dto';
import { GradeScaleItemDto } from './dto/save-scale-settings.dto';
import { GradesCrudService } from './grades-crud.service';
import { AuditService } from '../audit/audit.service';
import { logGradePublish } from './grade-audit.helper';
import { scopeGradesToCaller } from './grades-tenant-guard';
import { applyGradingSystems } from './grades-grading-systems.helper';
import { calculateWeightedAverage } from './grades-average.helper';
import { learnerGradeVisibilityWhere } from './grades-learner-visibility.helper';
import { assertAssessmentPublishBatch } from './grades-assessment-publish-authz.helper';
import { exhaustIdCursorPages } from './grades-complete-read.helper';

@Injectable()
export class GradesGradingService {
  constructor(
    private prisma: PrismaService,
    private gradesCrud: GradesCrudService,
    private audit: AuditService,
  ) {}

  async createBulk(grades: CreateGradeDto[], userId: string, roles?: string[]) {
    // Force the caller's tenant + verify students are theirs, then read the
    // assessments scoped to that tenant (no cross-tenant max_marks leak).
    const tenantId = await scopeGradesToCaller(this.prisma, grades, userId);
    const assessmentIds = [...new Set(grades.map((g) => g.assessment_id))];
    const assessments = await this.prisma.assessments.findMany({
      // prisma-scan-allow-unbounded — INV-TRUTH-004: bounded by request ids;
      // production callers are capped at 100 rows by BulkGradesArrayPipe.
      where: { id: { in: assessmentIds }, tenant_id: tenantId },
      select: { id: true, max_marks: true },
    });
    const maxMap = new Map(assessments.map((a) => [a.id, a.max_marks]));
    for (const grade of grades) {
      const maxMarks = maxMap.get(grade.assessment_id);
      if (maxMarks !== undefined && grade.marks_obtained > maxMarks) {
        throw new DomainException(
          ErrorCode.GRADE_OUT_OF_RANGE,
          `Marks obtained (${grade.marks_obtained}) exceeds assessment max (${maxMarks}) for student ${grade.student_id}`,
          {
            marksObtained: grade.marks_obtained,
            maxMarks,
            studentId: grade.student_id,
          },
        );
      }
    }
    // R17-02: route through idempotent bulkUpsert (naive createMany 500s on
    // re-save + collides with tombstones; it revives deleted_at rows). roles
    // thread through so its ownership guard rejects an unassigned teacher.
    return this.gradesCrud.bulkUpsert(grades, userId, roles);
  }

  async setupGradingSystems(
    dto: SetupGradingSystemsDto,
    tenantId: string,
    _userId: string,
  ) {
    // R78: upsert + deactivate (never delete) — a delete+recreate dropped the
    // tenant's configured grade_ranges JSON. See grades-grading-systems.helper.
    return applyGradingSystems(this.prisma, dto, tenantId);
  }

  /**
   * Persist the tenant's letter-grade scale. The scale (grade boundaries +
   * points) is stored as JSON on the tenant's default `letter` grading_systems
   * row — upserted on the `(tenant_id, system_type)` unique key — so the same
   * ranges drive `loadGradeRanges`/`calculateLetterGrade`. tenant_id always
   * comes from the caller's JWT, never the body.
   */
  async saveScaleSettings(settings: GradeScaleItemDto[], tenantId: string) {
    const gradeRanges = settings.map((s) => ({
      grade: s.grade,
      min_score: s.min_score,
      max_score: s.max_score,
      points: s.points,
      description: s.description ?? null,
      is_active: s.is_active ?? true,
    })) as unknown as Prisma.InputJsonValue;

    await this.prisma.grading_systems.upsert({
      where: {
        tenant_id_system_type: { tenant_id: tenantId, system_type: 'letter' },
      },
      update: { grade_ranges: gradeRanges, is_active: true, is_default: true },
      create: {
        tenant_id: tenantId,
        system_type: 'letter',
        is_active: true,
        is_default: true,
        grade_ranges: gradeRanges,
      },
    });
    return { success: true };
  }

  async calculateStudentAverage(
    studentId: string,
    subjectId: string,
    termId: string,
    tenantId: string,
    learnerOnly = false,
  ) {
    // INV-TRUTH-004: the weighted average is authoritative for the whole term;
    // follow every id-keyset page instead of treating the first 100 as complete.
    const grades = await exhaustIdCursorPages((page) =>
      this.prisma.grades.findMany({
        // prisma-scan-allow-unbounded: page always supplies take:500 + id cursor.
        where: {
          deleted_at: null,
          student_id: studentId,
          subject_id: subjectId,
          term_id: termId,
          tenant_id: tenantId,
          ...learnerGradeVisibilityWhere(learnerOnly),
        },
        ...page,
      }),
    );
    if (grades.length === 0)
      return { average: 0, totalWeight: 0, letterGrade: 'N/A' };
    // Load each assessment's configured weight so the average reflects exam vs
    // quiz weighting instead of treating every grade equally.
    const assessmentIds = [
      ...new Set(
        grades
          .map((g) => g.assessment_id)
          .filter((x): x is string => x != null),
      ),
    ];
    const assessments = assessmentIds.length
      ? ((await this.prisma.assessments.findMany({
          where: { id: { in: assessmentIds }, tenant_id: tenantId },
          select: { id: true, weight: true },
          // INV-TRUTH-004: one unique row can exist per requested id, so the
          // complete weight map is bounded by the de-duplicated input itself.
          take: assessmentIds.length,
        })) ?? [])
      : [];
    const weightMap = new Map(assessments.map((a) => [a.id, a.weight ?? 1]));
    const result = calculateWeightedAverage(grades, weightMap);
    const gradeRanges = await this.gradesCrud.loadGradeRanges(tenantId);
    const letterGrade = this.gradesCrud.calculateLetterGrade(
      result.exactAverage,
      gradeRanges,
    );
    return {
      average: result.average,
      totalWeight: result.totalWeight,
      letterGrade,
    };
  }

  /** Publish (verify) every grade belonging to the given assessments. */
  async publishByAssessments(
    assessmentIds: string[],
    tenantId: string,
    userId: string,
    roles?: string[],
  ) {
    const now = new Date();
    return this.prisma.$transaction(async (tx) => {
      const authorizedIds = await assertAssessmentPublishBatch(tx, this.audit, {
        assessmentIds,
        tenantId,
        userId,
        roles,
      });
      logGradePublish(this.audit, tenantId, userId, authorizedIds);
      const graded = await tx.grades.updateMany({
        where: {
          assessment_id: { in: authorizedIds },
          tenant_id: tenantId,
          deleted_at: null,
          verified_at: null, // R65 CAS: don't re-stamp already-verified grades (keep original verifier)
        },
        data: { verified_by: userId, verified_at: now, updated_at: now },
      });
      await tx.assessments.updateMany({
        where: { id: { in: authorizedIds }, tenant_id: tenantId },
        data: {
          is_published: true,
          status: 'released',
          workflow_status: 'released',
          updated_at: now,
        },
      });
      return graded;
    });
  }
}
