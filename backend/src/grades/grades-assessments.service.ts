import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { GradesCreateAssessmentDto } from './dto/create-assessment.dto';
import { GradesUpdateAssessmentDto } from './dto/update-assessment.dto';
import { Prisma } from '@prisma/client';
import { GradesCrudService } from './grades-crud.service';
import { GradesOwnershipService } from './grades-ownership.service';
import {
  assertCallerCanMutateAssessment,
  type AssessmentCaller,
} from '../assessments/assessment-ownership';
import {
  authorizeAssessmentCreate,
  dedupeOrCreateAssessment,
} from '../assessments/assessment-tenant-guard';
import { assertAssessmentUpdatable } from './grades-assessment-update.guard';
import { buildAssessmentUpdateData } from './grades-assessment-update-data.helper';
import { aggregateAssessmentStatistics } from './assessment-stats.util';
import { currentAssessmentGradeWhere } from './grades-learner-visibility.helper';
import { importAssessmentGradeRows } from './grades-import.helper';
import { deleteGradesAssessment } from './grades-assessment-delete.helper';
import { updateAssessmentWithGradeFloor } from '../assessments/assessment-grade-floor-update.helper';
import { exhaustIdCursorPages } from './grades-complete-read.helper';
import { resolveTenantCalendarDateInput } from '../common/tenant-timezone.util';

@Injectable()
export class GradesAssessmentsService {
  constructor(
    private prisma: PrismaService,
    private gradesCrud: GradesCrudService,
    private ownership: GradesOwnershipService,
  ) {}
  async createAssessment(
    data: GradesCreateAssessmentDto,
    userId: string,
    roles?: string[],
  ) {
    const { tenantId, classSectionId } = await authorizeAssessmentCreate(
      this.prisma,
      userId,
      roles,
      data,
    );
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
    const { classSectionId } = await assertAssessmentUpdatable(
      this.prisma,
      id,
      tenantId,
      a,
      data,
      caller,
    );
    const dueDate = data.due_date
      ? await resolveTenantCalendarDateInput(
          this.prisma,
          tenantId,
          data.due_date,
        )
      : undefined;
    return updateAssessmentWithGradeFloor(
      this.prisma,
      id,
      tenantId,
      a.max_marks,
      data.max_marks,
      buildAssessmentUpdateData(data, classSectionId, dueDate),
      // Pin the write to the pair authorization actually inspected.
      { class_section_id: a.class_section_id, subject_id: a.subject_id },
      {
        name: data.name,
        subject_id: data.subject_id,
        class_section_id:
          data.class_section_id === undefined ? undefined : classSectionId,
        term_id: data.term_id,
      },
    );
  }

  async deleteAssessment(id: string, tenantId: string) {
    const assessment = await this.findAssessmentById(id, tenantId);
    return deleteGradesAssessment(this.prisma, id, tenantId, {
      class_section_id: assessment.class_section_id,
      subject_id: assessment.subject_id,
    });
  }

  async getAssessmentStatistics(id: string, tenantId: string) {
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
    // INV-TRUTH-004: the score distribution consumes every row, so follow all
    // stable id pages rather than presenting the first capped page as complete.
    const rows = await exhaustIdCursorPages((page) =>
      this.prisma.grades.findMany({
        // prisma-scan-allow-unbounded: page supplies take:500 + id cursor.
        where: currentAssessmentGradeWhere(id, tenantId),
        select: { id: true, marks_obtained: true },
        ...page,
      }),
    );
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
    const ctx = { assessment, tenantId, userId, gradeRanges, roles };
    return importAssessmentGradeRows(this.gradesCrud, grades, ctx);
  }
}
