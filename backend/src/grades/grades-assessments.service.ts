import { Injectable, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';

// Roles allowed to import grades for any class. A plain teacher may only import
// for a class+subject they are assigned to.
const PRIVILEGED_IMPORT_ROLES = [
  'admin',
  'school_admin',
  'principal',
  'owner',
  'hod',
  'exam_officer',
];
import { CreateAssessmentDto } from './dto/create-assessment.dto';
import { UpdateAssessmentDto } from './dto/update-assessment.dto';
import { Prisma } from '@prisma/client';
import { GradesCrudService } from './grades-crud.service';

@Injectable()
export class GradesAssessmentsService {
  constructor(
    private prisma: PrismaService,
    private gradesCrud: GradesCrudService,
  ) {}

  async createAssessment(data: CreateAssessmentDto, _userId: string) {
    return this.prisma.assessments.create({
      data: {
        tenant_id: data.tenant_id,
        name: data.name,
        type: data.type ?? 'exam',
        weight: data.weight,
        max_marks: data.max_marks,
        due_date: data.due_date ? new Date(data.due_date) : null,
        status: data.status,
        subject_id: data.subject_id,
        class_section_id: data.class_section_id ?? data.class_id,
        term_id: data.term_id,
        updated_at: new Date(),
      },
    });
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
    data: UpdateAssessmentDto,
  ) {
    await this.findAssessmentById(id, tenantId);
    return this.prisma.assessments.update({
      where: { id },
      data: {
        ...(data.name && { name: data.name }),
        ...(data.type && { type: data.type }),
        ...(data.weight !== undefined && { weight: data.weight }),
        ...(data.max_marks !== undefined && { max_marks: data.max_marks }),
        ...(data.due_date && { due_date: new Date(data.due_date) }),
        ...(data.status && { status: data.status }),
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
    return this.prisma.assessments.deleteMany({
      where: { id, tenant_id: tenantId },
    });
  }

  async getAssessmentStatistics(id: string, tenantId: string) {
    const grades = await this.prisma.grades.findMany({
      where: { assessment_id: id, tenant_id: tenantId },
      take: 500,
    });
    if (!grades.length)
      return { count: 0, average: 0, highest: 0, lowest: 0, passRate: 0 };
    const marks = grades.map((g) => Number(g.marks_obtained));
    const total = marks.reduce((a, b) => a + b, 0);
    const average = total / marks.length;
    const assessment = await this.findAssessmentById(id, tenantId);
    const passMark = Number(assessment.max_marks || 100) * 0.5;
    const passed = marks.filter((m) => m >= passMark).length;
    return {
      count: grades.length,
      average: Number(average.toFixed(2)),
      highest: Math.max(...marks),
      lowest: Math.min(...marks),
      passRate: Number(((passed / grades.length) * 100).toFixed(2)),
    };
  }

  async getAssessmentGrades(id: string, tenantId: string) {
    return this.prisma.grades.findMany({
      where: { assessment_id: id, tenant_id: tenantId },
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

  async getAssessmentDetailWithStats(id: string, tenantId: string) {
    const assessment = await this.findAssessmentById(id, tenantId);
    const stats = await this.getAssessmentStatistics(id, tenantId);
    return {
      ...assessment,
      grade_count: stats.count,
      average_score: stats.average,
    };
  }

  async importGrades(
    id: string,
    grades: { student_id: string; score: number }[],
    tenantId: string,
    userId: string,
    roles?: string[],
  ) {
    const assessment = await this.findAssessmentById(id, tenantId);
    // A plain teacher may only import grades for a class+subject they teach.
    const privileged = (roles ?? []).some((r) =>
      PRIVILEGED_IMPORT_ROLES.includes(r),
    );
    if (userId && !privileged) {
      const assigned = await this.prisma.class_subjects.findFirst({
        where: {
          tenant_id: tenantId,
          class_section_id: assessment.class_section_id ?? '',
          subject_id: assessment.subject_id ?? '',
          teacher_id: userId,
        },
        select: { id: true },
      });
      if (!assigned) {
        throw new ForbiddenException(
          'You can only import grades for a class/subject you are assigned to',
        );
      }
    }
    const gradeRanges = await this.gradesCrud.loadGradeRanges(tenantId);
    let imported = 0;
    let errors = 0;
    const errorList: Array<{ row: number; message: string }> = [];

    for (const g of grades) {
      try {
        await this.gradesCrud.upsert(
          {
            tenant_id: tenantId,
            student_id: g.student_id,
            subject_id: assessment.subject_id ?? '',
            assessment_id: assessment.id,
            class_id: assessment.class_section_id ?? '',
            term_id: assessment.term_id ?? '',
            marks_obtained: g.score,
            max_marks: Number(assessment.max_marks),
            letter_grade: this.gradesCrud.calculateLetterGrade(
              (g.score / Number(assessment.max_marks)) * 100,
              gradeRanges,
            ),
          },
          userId,
        );
        imported++;
      } catch (e: unknown) {
        errors++;
        const message = e instanceof Error ? e.message : 'Unknown error';
        errorList.push({ row: imported + errors, message });
      }
    }
    return {
      success: true,
      imported_count: imported,
      error_count: errors,
      errors: errorList,
    };
  }
}
