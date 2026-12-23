import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateAssessmentDto } from './dto/create-assessment.dto';
import { UpdateAssessmentDto } from './dto/update-assessment.dto';
import { Prisma } from '@prisma/client';
import { AssessmentsGradesService } from './assessments-grades.service';
import { requireAssessmentSoftDeleteSchema } from './assessment-soft-delete.proxy';
import { type AssessmentCaller } from './assessment-ownership';
import {
  authorizeAssessmentCreate,
  dedupeOrCreateAssessment,
  resolveAssessmentOrganization,
} from './assessment-tenant-guard';
import {
  AssessmentReadCaller,
  AssessmentReadFilters,
  findReadableAssessments,
} from './assessment-read.helper';
import { assertAssessmentByIdReadable } from './assessment-teacher-grant-read.helper';

const ASSESSMENT_INCLUDE = {
  classes: { select: { id: true, name: true } },
  courses: { select: { id: true, course_name: true, course_code: true } },
  subjects: { select: { id: true, name: true, code: true } },
  terms: { select: { name: true, is_current: true } },
} as const;

@Injectable()
export class AssessmentsService {
  constructor(
    private prisma: PrismaService,
    private gradesService: AssessmentsGradesService,
  ) {}

  async create(
    createDto: CreateAssessmentDto,
    userId: string,
    roles?: string[],
  ) {
    // R8-03: never trust body tenant_id (mass-assignment). Resolve the caller's
    // tenant server-side and confirm every referenced FK is theirs before the
    // create — the DB role bypasses RLS so isolation is code-enforced here.
    // classSectionId is the submitted class_sections.id resolved to its parent
    // classes.id (the FK target) — persist THAT, not the raw section id.
    const { tenantId, classSectionId } = await authorizeAssessmentCreate(
      this.prisma,
      userId,
      roles,
      {
        subject_id: createDto.subject_id,
        class_section_id: createDto.class_section_id,
        term_id: createDto.term_id,
        course_id: createDto.course_id,
      },
    );
    return dedupeOrCreateAssessment(
      this.prisma,
      tenantId,
      classSectionId,
      {
        name: createDto.name,
        description: createDto.description,
        type: createDto.type,
        subject_id: createDto.subject_id,
        course_id: createDto.course_id,
        term_id: createDto.term_id,
        max_marks: createDto.total_marks,
        passing_marks: createDto.passing_marks,
        weight: createDto.weight,
        due_date: createDto.due_date,
        date: createDto.date,
        status: createDto.status,
      },
      ASSESSMENT_INCLUDE,
      await resolveAssessmentOrganization(
        this.prisma,
        tenantId,
        classSectionId,
      ),
    );
  }

  async findAll(
    tenantId: string,
    filters: AssessmentReadFilters = {},
    caller?: AssessmentReadCaller,
  ) {
    if (caller) {
      return findReadableAssessments(this.prisma, tenantId, filters, caller);
    }
    const where: Prisma.assessmentsWhereInput = { tenant_id: tenantId };

    if (filters?.classId) where.class_section_id = filters.classId;
    if (filters?.termId) where.term_id = filters.termId;
    if (filters?.subjectId) where.subject_id = filters.subjectId;
    if (filters?.status) where.status = filters.status;
    if (filters?.type) where.type = filters.type;

    return requireAssessmentSoftDeleteSchema(() =>
      this.prisma.assessments.findMany({
        where,
        include: {
          classes: { select: { name: true } },
          subjects: { select: { name: true, code: true } },
          terms: { select: { name: true, is_current: true } },
          _count: { select: { grades: { where: { deleted_at: null } } } },
        },
        orderBy: { due_date: 'desc' },
        take: 100,
      }),
    );
  }

  async findOne(id: string, tenantId: string, caller?: AssessmentReadCaller) {
    const where = caller
      ? await assertAssessmentByIdReadable(this.prisma, id, tenantId, caller)
      : { id, tenant_id: tenantId };
    const assessment = await this.prisma.assessments.findFirst({
      where,
      include: {
        classes: { select: { name: true, capacity: true } },
        subjects: { select: { name: true, code: true } },
        terms: { select: { name: true, number: true, is_current: true } },
      },
    });

    if (!assessment) {
      throw new NotFoundException(`Assessment with ID ${id} not found`);
    }

    return assessment;
  }

  // ── Delegated to AssessmentsGradesService ──

  getStatistics(
    assessmentId: string,
    tenantId: string,
    caller?: AssessmentReadCaller,
  ) {
    return this.gradesService.getStatistics(assessmentId, tenantId, caller);
  }

  findGrades(
    assessmentId: string,
    tenantId: string,
    caller?: AssessmentReadCaller,
    limit?: number,
    after?: string,
  ) {
    return this.gradesService.findGrades(
      assessmentId,
      tenantId,
      caller,
      limit,
      after,
    );
  }

  update(
    id: string,
    tenantId: string,
    updateDto: UpdateAssessmentDto,
    caller?: AssessmentCaller,
  ) {
    return this.gradesService.update(id, tenantId, updateDto, caller);
  }

  updateStatus(
    id: string,
    tenantId: string,
    status: string,
    caller?: AssessmentCaller,
  ) {
    return this.gradesService.updateStatus(id, tenantId, status, caller);
  }

  delete(id: string, tenantId: string, caller?: AssessmentCaller) {
    return this.gradesService.delete(id, tenantId, caller);
  }
}
