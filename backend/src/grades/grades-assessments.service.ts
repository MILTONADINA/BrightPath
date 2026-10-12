import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { GradesCreateAssessmentDto } from './dto/create-assessment.dto';
import { GradesUpdateAssessmentDto } from './dto/update-assessment.dto';
import { Prisma } from '@prisma/client';
import { GradesCrudService } from './grades-crud.service';
import { GradesOwnershipService } from './grades-ownership.service';
import { assertAssessmentHasNoGrades } from '../assessments/assessment-delete-guard';
import {
  assertCallerCanMutateAssessment,
  type AssessmentCaller,
} from '../assessments/assessment-ownership';
import {
  scopeAssessmentToCaller,
  dedupeOrCreateAssessment,
} from '../assessments/assessment-tenant-guard';
import { assertAssessmentUpdatable } from './grades-assessment-update.guard';
import { aggregateAssessmentStatistics } from './assessment-stats.util';
import { currentAssessmentGradeWhere } from './grades-learner-visibility.helper';
import { buildImportResult, upsertImportedGrade } from './grades-import.helper';

@Injectable()
export class GradesAssessmentsService {
  constructor(
    private prisma: PrismaService,
    private gradesCrud: GradesCrudService,
    private ownership: GradesOwnershipService,
  ) {}

  async createAssessment(data: GradesCreateAssessmentDto, userId: string) {
    // R8-12: ignore body tenant_id (mass-assignment); resolve + FK-validate.
    const { tenantId, classSectionId } = await scopeAssessmentToCaller(
      this.prisma,
      userId,
      data,
    );
    // Idempotency: dedup on the natural key before insert (returns existing row).
    return dedupeOrCreateAssessment(
      this.prisma,
      tenantId,
      classSectionId,
      data,
    );
  }

  async findAllAssessments(
    tenantId: string,
    filters?: { termId?: string; classId?: string; subjectId?: string },
  ) {
    const where: Prisma.assessmentsWhereInput = { tenant_id: tenantId };
    if (filters?.termId) where.term_id = filters.termId;
    if (filters?.classId) where.class_section_id = filters.classId;
    if (filters?.subjectId) where.subject_id = filters.subjectId;
    return this.prisma.assessments.findMany({
      where,
      orderBy: { created_at: 'desc' },
      take: 100,
    });
  }

  async findAssessmentById(id: string, tenantId: string) {
    const assessment = await this.prisma.assessments.findFirst({
      where: { id, tenant_id: tenantId },
    });
    if (!assessment)
      throw new DomainException(
        ErrorCode.GRADE_ASSESSMENT_NOT_FOUND,
        `Assessment ${id} not found`,
        { assessmentId: id },
      );
    return assessment;
  }

  async updateAssessment(
    id: string,
    tenantId: string,
    data: GradesUpdateAssessmentDto,
    caller?: AssessmentCaller,
  ) {
    const a = await this.findAssessmentById(id, tenantId);
    // Object-level auth (R88 parity): plain teacher bound to taught class/subject.
    await assertCallerCanMutateAssessment(this.prisma, a, tenantId, caller);
    // Sibling-parity locks: released/verified edit-lock + R16-03 FK guard + floor.
    await assertAssessmentUpdatable(this.prisma, id, tenantId, a, data);
    return this.prisma.assessments.update({
      where: { id },
      data: {
        ...(data.name && { name: data.name }),
        ...(data.type && { type: data.type }),
        ...(data.weight !== undefined && { weight: data.weight }),
        ...(data.max_marks !== undefined && { max_marks: data.max_marks }),
        ...(data.due_date && { due_date: new Date(data.due_date) }),
        // Keep workflow_status + is_published in lock-step with status (twin).
        ...(data.status && {
          status: data.status,
          workflow_status: data.status,
          is_published: ['published', 'verified', 'released'].includes(
            data.status,
          ),
        }),
        ...(data.subject_id && { subject_id: data.subject_id }),
        ...(data.class_section_id && {
          class_section_id: data.class_section_id,
        }),
        ...(data.term_id && { term_id: data.term_id }),
        updated_at: new Date(),
      },
    });
  }

  async deleteAssessment(id: string, tenantId: string) {
    await this.findAssessmentById(id, tenantId);
    // F-003: block the cascade that would destroy grades (incl. tombstones).
    await assertAssessmentHasNoGrades(this.prisma, id, tenantId);
    return this.prisma.assessments.update({
      where: { id, tenant_id: tenantId },
      data: { deleted_at: new Date() },
    });
  }

  async getAssessmentStatistics(id: string, tenantId: string) {
    // R33: aggregate the reported figures DB-side over the FULL cohort — the old
    // findMany({ take: 500 }) sample biased count/average/highest/lowest/passRate
    // into a truncated undercount for any assessment with more than 500 grades.
    return aggregateAssessmentStatistics(this.prisma, id, tenantId, (aid) =>
      this.findAssessmentById(aid, tenantId),
    );
  }

  async getAssessmentGrades(id: string, tenantId: string) {
    return this.prisma.grades.findMany({
      where: currentAssessmentGradeWhere(id, tenantId),
      include: {
        students: {
          select: {
            id: true,
            first_name: true,
            last_name: true,
            admission_number: true,
          },
        },
      },
      orderBy: { students: { last_name: 'asc' } },
      take: 100,
    });
  }

  async getAssessmentScores(id: string, tenantId: string) {
    const rows = await this.prisma.grades.findMany({
      where: currentAssessmentGradeWhere(id, tenantId),
      select: { marks_obtained: true },
      take: 1000,
    });
    return rows.map((r) => ({ score: Number(r.marks_obtained) }));
  }

  async importGrades(
    id: string,
    grades: { student_id: string; score: number }[],
    tenantId: string,
    userId: string,
    roles?: string[],
  ) {
    const assessment = await this.findAssessmentById(id, tenantId);
    await this.ownership.assertCanImport(
      assessment.class_section_id ?? '',
      assessment.subject_id ?? '',
      tenantId,
      userId,
      roles,
    );
    const gradeRanges = await this.gradesCrud.loadGradeRanges(tenantId);
    // `roles` MUST be threaded into the per-row upsert. Without it
    // GradesCrudService.upsert authorizes as `roles === undefined`, which is
    // neither privileged() nor isHodDeptBound(), so it falls through to the
    // "are you the assigned teacher?" lookup and throws Forbidden for every
    // row of an ADMIN's import — 120 rows in, 0 rows persisted, 201 returned.
    const ctx = { assessment, tenantId, userId, gradeRanges, roles };
    let imported = 0;
    let errors = 0;
    const errorList: Array<{ row: number; message: string }> = [];

    for (const g of grades) {
      try {
        // R11-08: helper enforces 0 <= score <= assessment.max_marks before upsert.
        await upsertImportedGrade(this.gradesCrud, g, ctx);
        imported++;
      } catch (e: unknown) {
        errors++;
        const message = e instanceof Error ? e.message : 'Unknown error';
        errorList.push({ row: imported + errors, message });
      }
    }
    return buildImportResult(imported, errorList, grades.length);
  }
}
