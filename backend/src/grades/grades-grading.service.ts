import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { Prisma } from '@prisma/client';
import { CreateGradeDto } from './dto/create-grade.dto';
import { SetupGradingSystemsDto } from './dto/setup-grading-systems.dto';
import { GradeScaleItemDto } from './dto/save-scale-settings.dto';
import { GradesCrudService } from './grades-crud.service';
import { scopeGradesToCaller } from './grades-tenant-guard';

@Injectable()
export class GradesGradingService {
  constructor(
    private prisma: PrismaService,
    private gradesCrud: GradesCrudService,
  ) {}

  async createBulk(grades: CreateGradeDto[], userId: string, roles?: string[]) {
    // Force the caller's tenant + verify students are theirs, then read the
    // assessments scoped to that tenant (no cross-tenant max_marks leak).
    const tenantId = await scopeGradesToCaller(this.prisma, grades, userId);
    const assessmentIds = [...new Set(grades.map((g) => g.assessment_id))];
    const assessments = await this.prisma.assessments.findMany({
      where: { id: { in: assessmentIds }, tenant_id: tenantId },
      select: { id: true, max_marks: true },
      take: 500,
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
    // R17-02: a naive grades.createMany 500s the batch on any re-save (P2002 on
    // the composite @@unique) and collides with soft-delete tombstones. Route
    // through the idempotent bulkUpsert (revives deleted_at rows); tenant is
    // already forced onto every dto by scopeGradesToCaller.
    // Pass roles through: bulkUpsert applies the per-(class,subject) ownership
    // guard (assertCanImportMany) so a teacher cannot grade a class/subject
    // they are not assigned to; privileged roles bypass.
    return this.gradesCrud.bulkUpsert(grades, userId, roles);
  }

  async setupGradingSystems(
    dto: SetupGradingSystemsDto,
    tenantId: string,
    _userId: string,
  ) {
    return this.prisma.$transaction(async (tx) => {
      await tx.grading_systems.deleteMany({ where: { tenant_id: tenantId } });
      if (dto.grading_systems.length > 0) {
        await tx.grading_systems.createMany({
          data: dto.grading_systems.map((system, index) => ({
            tenant_id: tenantId,
            system_type: system.system_type,
            is_active: system.is_active ?? true,
            is_default: system.is_default ?? index === 0,
          })),
        });
      }
      return { success: true };
    });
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
  ) {
    const grades = await this.prisma.grades.findMany({
      where: {
        deleted_at: null,
        student_id: studentId,
        subject_id: subjectId,
        term_id: termId,
        tenant_id: tenantId,
      },
      take: 100,
    });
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
          where: { id: { in: assessmentIds } },
          select: { id: true, weight: true },
          take: 500,
        })) ?? [])
      : [];
    const weightMap = new Map(
      assessments.map((a) => [a.id, a.weight != null ? Number(a.weight) : 1]),
    );
    let weightedSum = 0;
    let totalWeight = 0;
    grades.forEach((grade) => {
      const maxMarks = Number(grade.max_marks);
      if (maxMarks <= 0) return;
      const percentage = (Number(grade.marks_obtained) / maxMarks) * 100;
      const weight = grade.assessment_id
        ? (weightMap.get(grade.assessment_id) ?? 1)
        : 1;
      weightedSum += percentage * weight;
      totalWeight += weight;
    });
    const average = totalWeight > 0 ? weightedSum / totalWeight : 0;
    const gradeRanges = await this.gradesCrud.loadGradeRanges(tenantId);
    const letterGrade = this.gradesCrud.calculateLetterGrade(
      average,
      gradeRanges,
    );
    return {
      average: Math.round(average * 100) / 100,
      totalWeight,
      letterGrade,
    };
  }

  /** Publish (verify) every grade belonging to the given assessments. */
  async publishByAssessments(
    assessmentIds: string[],
    tenantId: string,
    userId: string,
  ) {
    const now = new Date();
    return this.prisma.$transaction(async (tx) => {
      const graded = await tx.grades.updateMany({
        where: {
          assessment_id: { in: assessmentIds },
          tenant_id: tenantId,
          deleted_at: null,
        },
        data: { verified_by: userId, verified_at: now, updated_at: now },
      });
      // Flip the assessments to released too — the release marked grades verified
      // but left is_published/status/workflow_status stale (badge never advanced).
      await tx.assessments.updateMany({
        where: { id: { in: assessmentIds }, tenant_id: tenantId },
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
