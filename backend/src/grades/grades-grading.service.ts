import { Injectable, NotFoundException } from '@nestjs/common';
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
import { assertAssessmentPublishBatch } from './grades-assessment-publish-authz.helper';
import type { GradeReadCaller } from './grades-read-authorization.helper';
import { calculateStudentGradeAverage } from './grades-student-average.helper';
import { assertAssessmentsReviewable } from '../hod/grade-review-target.helper';
import { GRADE_PUBLISH_CAPABILITIES } from '../hod/hod-grade-verify-capability.helper';
import { gradeAtSchools } from '../hod/grade-row-school.helper';

/** The batch lock's own missing answer, byte for byte (no existence oracle). */
const batchNotFound = () =>
  new NotFoundException('One or more assessments were not found');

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
    caller?: GradeReadCaller,
  ) {
    return calculateStudentGradeAverage(this.prisma, this.gradesCrud, {
      studentId,
      subjectId,
      termId,
      tenantId,
      learnerOnly,
      caller,
    });
  }

  /** Publish (verify) every grade belonging to the given assessments. It
   *  stamps verified_by and releases: APPROVE + PUBLISH in every assessment's
   *  school, decided before the lock (grade-review-target.helper). */
  async publishByAssessments(
    assessmentIds: string[],
    tenantId: string,
    userId: string,
    roles?: string[],
  ) {
    const schools = await assertAssessmentsReviewable(
      this.prisma,
      tenantId,
      assessmentIds,
      { userId },
      { capabilities: GRADE_PUBLISH_CAPABILITIES, notFound: batchNotFound },
    );
    const now = new Date();
    let authorizedIds: string[] = [];
    const committed = await this.prisma.$transaction(async (tx) => {
      authorizedIds = await assertAssessmentPublishBatch(tx, this.audit, {
        assessmentIds,
        tenantId,
        userId,
        roles,
      });
      const graded = await tx.grades.updateMany({
        where: {
          assessment_id: { in: authorizedIds },
          tenant_id: tenantId,
          deleted_at: null,
          verified_at: null, // R65 CAS: don't re-stamp already-verified grades (keep original verifier)
          AND: [gradeAtSchools(schools)],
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
    // INV-CONC-044: audit.log is fire-and-forget and cannot roll back, so the
    // publish is recorded only once the transaction has committed.
    logGradePublish(this.audit, tenantId, userId, authorizedIds);
    return committed;
  }
}
