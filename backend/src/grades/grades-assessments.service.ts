import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { assertGradeDraftsAuthorable } from './grades-write-authority.helper';
import { GradesCreateAssessmentDto } from './dto/create-assessment.dto';
import { GradesUpdateAssessmentDto } from './dto/update-assessment.dto';
import { Prisma } from '@prisma/client';
import { GradesCrudService } from './grades-crud.service';
import {
  assertCallerCanMutateAssessment,
  type AssessmentCaller,
} from '../assessments/assessment-ownership';
import {
  authorizeAssessmentCreate,
  dedupeOrCreateAssessment,
  resolveAssessmentOrganization,
} from '../assessments/assessment-tenant-guard';
import { assertAssessmentUpdatable } from './grades-assessment-update.guard';
import { buildAssessmentUpdateData } from './grades-assessment-update-data.helper';
import { aggregateAssessmentStatistics } from './assessment-stats.util';
import { importAssessmentGradeRows } from './grades-import.helper';
import { deleteGradesAssessment } from './grades-assessment-delete.helper';
import { updateAssessmentWithGradeFloor } from '../assessments/assessment-grade-floor-update.helper';
import { resolveTenantCalendarDateInput } from '../common/tenant-timezone.util';
import {
  assessmentReadScopeWhere,
  assertAssessmentReadable,
  type AssessmentReadCaller,
} from '../assessments/assessment-read.helper';
import {
  getReadableAssessmentGrades,
  getReadableAssessmentScores,
} from './grades-assessment-result-read.helper';
import { findGradesAssessment } from './grades-assessment-lookup.helper';
import { toCursorPage } from '../common/keyset-pagination.helper';
import {
  cappedListWindow,
  type CappedListPage,
} from './grades-capped-list.helper';

@Injectable()
export class GradesAssessmentsService {
  constructor(
    private prisma: PrismaService,
    private gradesCrud: GradesCrudService,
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
      undefined,
      await resolveAssessmentOrganization(
        this.prisma,
        tenantId,
        classSectionId,
      ),
    );
  }

  async findAllAssessments(
    tenantId: string,
    filters?: { termId?: string; classId?: string; subjectId?: string },
    caller?: AssessmentReadCaller,
    page?: CappedListPage,
  ) {
    const where: Prisma.assessmentsWhereInput = caller
      ? await assessmentReadScopeWhere(this.prisma, tenantId, caller)
      : { tenant_id: tenantId };
    if (filters?.termId) where.term_id = filters.termId;
    if (filters?.classId) where.class_section_id = filters.classId;
    if (filters?.subjectId) where.subject_id = filters.subjectId;
    const { limit, take, cursorArgs } = cappedListWindow(page);
    const [rows, total] = await Promise.all([
      this.prisma.assessments.findMany({
        where,
        orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
        ...cursorArgs,
        take,
      }),
      this.prisma.assessments.count({ where }),
    ]);
    return toCursorPage(rows, limit, total);
  }

  async findAssessmentById(
    id: string,
    tenantId: string,
    caller?: AssessmentReadCaller,
  ) {
    return findGradesAssessment(this.prisma, id, tenantId, caller);
  }

  async updateAssessment(
    id: string,
    tenantId: string,
    data: GradesUpdateAssessmentDto,
    caller?: AssessmentCaller,
  ) {
    const a = await this.findAssessmentById(id, tenantId);
    await assertCallerCanMutateAssessment(this.prisma, a, tenantId, caller);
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

  async deleteAssessment(
    id: string,
    tenantId: string,
    caller?: AssessmentReadCaller,
  ) {
    const assessment = await this.findAssessmentById(id, tenantId, caller);
    return deleteGradesAssessment(this.prisma, id, tenantId, {
      class_section_id: assessment.class_section_id,
      subject_id: assessment.subject_id,
    });
  }

  async getAssessmentStatistics(
    id: string,
    tenantId: string,
    caller?: AssessmentReadCaller,
  ) {
    if (caller)
      await assertAssessmentReadable(this.prisma, id, tenantId, caller);
    return aggregateAssessmentStatistics(this.prisma, id, tenantId, (aid) =>
      this.findAssessmentById(aid, tenantId),
    );
  }

  async getAssessmentGrades(
    id: string,
    tenantId: string,
    caller?: AssessmentReadCaller,
    page?: CappedListPage,
  ) {
    return getReadableAssessmentGrades(this.prisma, id, tenantId, caller, page);
  }

  async getAssessmentScores(
    id: string,
    tenantId: string,
    caller?: AssessmentReadCaller,
  ) {
    return getReadableAssessmentScores(this.prisma, id, tenantId, caller);
  }

  async importGrades(
    id: string,
    grades: { student_id: string; score: number }[],
    tenantId: string,
    userId: string,
    roles?: string[],
  ) {
    await assertGradeDraftsAuthorable(this.prisma, tenantId, userId, [id]);
    const caller = roles === undefined ? undefined : { userId, roles };
    const assessment = await this.findAssessmentById(id, tenantId, caller);
    const gradeRanges = await this.gradesCrud.loadGradeRanges(tenantId);
    const ctx = { assessment, tenantId, userId, gradeRanges, roles };
    return importAssessmentGradeRows(this.gradesCrud, grades, ctx);
  }
}
