import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateAssessmentDto } from './dto/create-assessment.dto';
import { UpdateAssessmentDto } from './dto/update-assessment.dto';
import { Prisma } from '@prisma/client';
import { AssessmentsGradesService } from './assessments-grades.service';
import { type AssessmentCaller } from './assessment-ownership';
import {
  authorizeAssessmentCreate,
  findDuplicateAssessment,
} from './assessment-tenant-guard';
import { clampCreateAssessmentStatus } from './assessment-status-transition';

const ASSESSMENT_INCLUDE = {
  classes: { select: { name: true } },
  subjects: { select: { name: true, code: true } },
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
      },
    );
    // Idempotency: a double-submit must not create a duplicate. Dedup on the
    // natural key (tenant_id, name, subject_id, class_section_id, term_id) and
    // return the prior row (re-queried with the list include) on a hit. Clients
    // send no X-Idempotency-Key so the inert global interceptor cannot cover this.
    // FOLLOWUP(owner migration): a partial unique index makes this atomic.
    const dup = await findDuplicateAssessment(this.prisma, {
      tenantId,
      name: createDto.name,
      subject_id: createDto.subject_id,
      class_section_id: classSectionId,
      term_id: createDto.term_id,
    });
    if (dup) {
      return this.prisma.assessments.findFirst({
        where: { id: dup.id, tenant_id: tenantId },
        include: ASSESSMENT_INCLUDE,
      });
    }
    return this.prisma.assessments.create({
      data: {
        tenant_id: tenantId,
        name: createDto.name,
        description: createDto.description,
        type: createDto.type,
        subject_id: createDto.subject_id,
        class_section_id: classSectionId,
        term_id: createDto.term_id,
        max_marks: createDto.total_marks || 100,
        weight: createDto.weight,
        due_date: createDto.due_date ? new Date(createDto.due_date) : null,
        // Privilege-escalation guard: a create may only start in a
        // non-privileged initial state; verified/released are reachable only
        // via the role-gated transition/verify chain. See clamp helper.
        status: clampCreateAssessmentStatus(createDto.status),
        is_published:
          clampCreateAssessmentStatus(createDto.status) === 'published',
      },
      include: ASSESSMENT_INCLUDE,
    });
  }

  async findAll(
    tenantId: string,
    filters?: {
      classId?: string;
      termId?: string;
      subjectId?: string;
      status?: string;
      type?: string;
    },
  ) {
    const where: Prisma.assessmentsWhereInput = { tenant_id: tenantId };

    if (filters?.classId) where.class_section_id = filters.classId;
    if (filters?.termId) where.term_id = filters.termId;
    if (filters?.subjectId) where.subject_id = filters.subjectId;
    if (filters?.status) where.status = filters.status;
    if (filters?.type) where.type = filters.type;

    return this.prisma.assessments.findMany({
      where,
      include: {
        classes: { select: { name: true } },
        subjects: { select: { name: true, code: true } },
        terms: { select: { name: true, is_current: true } },
        _count: { select: { grades: { where: { deleted_at: null } } } },
      },
      orderBy: { due_date: 'desc' },
      take: 100,
    });
  }

  async findOne(id: string, tenantId: string) {
    const assessment = await this.prisma.assessments.findFirst({
      where: { id, tenant_id: tenantId },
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

  getStatistics(assessmentId: string, tenantId: string) {
    return this.gradesService.getStatistics(assessmentId, tenantId);
  }

  findGrades(assessmentId: string, tenantId: string) {
    return this.gradesService.findGrades(assessmentId, tenantId);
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
