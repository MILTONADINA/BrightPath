import { Injectable, Inject, forwardRef } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { CreateGradeDto } from './dto/create-grade.dto';
import { UpdateGradeDto } from './dto/update-grade.dto';
import { SetupGradingSystemsDto } from './dto/setup-grading-systems.dto';
import { CreateAssessmentDto } from './dto/create-assessment.dto';
import { UpdateAssessmentDto } from './dto/update-assessment.dto';
import { Prisma } from '@prisma/client';

// Grade range entry from the grading_systems.grade_ranges JSON field
interface GradeRange {
  letter?: string;
  grade?: string;
  minScore?: number;
  maxScore?: number;
}

// Internal interfaces for report card and transcript generation
interface SubjectResult {
  subject: string | null;
  code: string | null;
  assessments: Array<{
    assessment: string;
    type: string | null | undefined;
    marks: number;
    maxMarks: number;
  }>;
  totalPoints: number;
  totalMaxMarks: number;
}

interface TranscriptTermEntry {
  termName: string;
  startDate: Date | null;
  subjects: Map<
    string,
    {
      name: string | null | undefined;
      code: string | null | undefined;
      totalPoints: number;
      totalMax: number;
    }
  >;
}

@Injectable()
export class GradesService {
  constructor(
    private prisma: PrismaService,
    @Inject(forwardRef(() => AuditService)) private auditService: AuditService,
  ) {}

  async create(createDto: CreateGradeDto, userId: string) {
    // Validate marks don't exceed assessment max
    const assessment = await this.prisma.assessments.findFirst({
      where: { id: createDto.assessment_id, tenant_id: createDto.tenant_id },
      select: { max_marks: true },
    });
    if (assessment && createDto.marks_obtained > assessment.max_marks) {
      throw new DomainException(ErrorCode.GRADE_OUT_OF_RANGE, `Marks obtained (${createDto.marks_obtained}) cannot exceed assessment max marks (${assessment.max_marks})`, { marksObtained: createDto.marks_obtained, maxMarks: assessment.max_marks });
    }

    // Auto-calculate letter grade if not explicitly provided
    const maxMarks = assessment?.max_marks ?? createDto.max_marks ?? 100;
    const percentage = maxMarks > 0 ? (createDto.marks_obtained / maxMarks) * 100 : 0;
    const letterGrade = createDto.letter_grade || this.calculateLetterGrade(percentage);

    const grade = await this.prisma.grades.create({
      data: {
        tenant_id: createDto.tenant_id,
        student_id: createDto.student_id,
        subject_id: createDto.subject_id,
        assessment_id: createDto.assessment_id,
        class_section_id: createDto.class_id,
        term_id: createDto.term_id,
        marks_obtained: createDto.marks_obtained,
        max_marks: createDto.max_marks,
        letter_grade: letterGrade,
        points: createDto.points,
        remarks: createDto.remarks,
        entered_by: userId,
        entered_at: new Date(),
      },
    });

    this.auditService.log({
      tenantId: createDto.tenant_id,
      userId,
      action: 'CREATE',
      resourceType: 'Grade',
      resourceId: grade.id,
      changes: { marksObtained: createDto.marks_obtained, letterGrade, studentId: createDto.student_id },
    });

    return grade;
  }

  async createBulk(grades: CreateGradeDto[], userId: string) {
    // Validate all grades against their assessment max marks
    const assessmentIds = [...new Set(grades.map(g => g.assessment_id))];
    const assessments = await this.prisma.assessments.findMany({
      where: { id: { in: assessmentIds } },
      select: { id: true, max_marks: true },
    });
    const maxMap = new Map(assessments.map(a => [a.id, a.max_marks]));
    for (const grade of grades) {
      const maxMarks = maxMap.get(grade.assessment_id);
      if (maxMarks !== undefined && grade.marks_obtained > maxMarks) {
        throw new DomainException(ErrorCode.GRADE_OUT_OF_RANGE, `Marks obtained (${grade.marks_obtained}) exceeds assessment max (${maxMarks}) for student ${grade.student_id}`, { marksObtained: grade.marks_obtained, maxMarks, studentId: grade.student_id });
      }
    }

    const gradesWithMeta = grades.map((grade) => ({
      tenant_id: grade.tenant_id,
      student_id: grade.student_id,
      subject_id: grade.subject_id,
      assessment_id: grade.assessment_id,
      class_section_id: grade.class_id,
      term_id: grade.term_id,
      marks_obtained: grade.marks_obtained,
      max_marks: grade.max_marks,
      letter_grade: grade.letter_grade,
      points: grade.points,
      remarks: grade.remarks,
      entered_by: userId,
      entered_at: new Date(),
    }));

    return this.prisma.grades.createMany({
      data: gradesWithMeta,
    });
  }

  async setupGradingSystems(
    dto: SetupGradingSystemsDto,
    tenantId: string,
    _userId: string,
  ) {
    return this.prisma.$transaction(async (tx) => {
      // Delete existing grading systems for this tenant
      await tx.grading_systems.deleteMany({
        where: { tenant_id: tenantId },
      });

      // Insert new grading systems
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

  async findAll(
    tenantId: string,
    filters?: {
      studentId?: string;
      subjectId?: string;
      classId?: string;
      termId?: string;
      assessmentId?: string;
      page?: number;
      limit?: number;
    },
  ) {
    const page = filters?.page ?? 1;
    const limit = filters?.limit ?? 25;
    const where: Prisma.gradesWhereInput = { tenant_id: tenantId };

    if (filters?.studentId) where.student_id = filters.studentId;
    if (filters?.subjectId) where.subject_id = filters.subjectId;
    if (filters?.classId) where.class_section_id = filters.classId;
    if (filters?.termId) where.term_id = filters.termId;
    if (filters?.assessmentId) where.assessment_id = filters.assessmentId;

    const [data, total] = await Promise.all([
      this.prisma.grades.findMany({
        where,
        include: {
          students: {
            select: {
              id: true,
              admission_number: true,
              first_name: true,
              last_name: true,
            },
          },
          subjects: {
            select: {
              id: true,
              name: true,
              code: true,
            },
          },
        },
        orderBy: [{ entered_at: 'desc' }, { created_at: 'desc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.grades.count({ where }),
    ]);

    return {
      data,
      meta: {
        total,
        page,
        limit,
        hasMore: page * limit < total,
      },
    };
  }

  async findByStudent(studentId: string, tenantId: string, termId?: string) {
    const where: Prisma.gradesWhereInput = {
      student_id: studentId,
      tenant_id: tenantId,
    };

    if (termId) {
      where.term_id = termId;
    }

    return this.prisma.grades.findMany({
      where,
      include: {
        subjects: true,
      },
      orderBy: [{ entered_at: 'desc' }],
      take: 100,
    });
  }

  async calculateStudentAverage(
    studentId: string,
    subjectId: string,
    termId: string,
    tenantId: string,
  ) {
    const grades = await this.prisma.grades.findMany({
      where: {
        student_id: studentId,
        subject_id: subjectId,
        term_id: termId,
        tenant_id: tenantId,
      },
    });

    if (grades.length === 0) {
      return { average: 0, totalWeight: 0, letterGrade: 'N/A' };
    }

    let weightedSum = 0;
    let totalWeight = 0;

    grades.forEach((grade) => {
      const maxMarks = Number(grade.max_marks);
      if (maxMarks <= 0) return; // Guard against division by zero (Fix #3)
      const percentage =
        (Number(grade.marks_obtained) / maxMarks) * 100;
      const weight = 1; // Weight field doesn't exist in schema yet
      weightedSum += percentage * weight;
      totalWeight += weight;
    });

    const average = totalWeight > 0 ? weightedSum / totalWeight : 0;

    // Load configured grading system for the tenant
    const gradeRanges = await this.loadGradeRanges(tenantId);
    const letterGrade = this.calculateLetterGrade(average, gradeRanges);

    return {
      average: Math.round(average * 100) / 100,
      totalWeight,
      letterGrade,
    };
  }

  async update(id: string, tenantId: string, updateDto: UpdateGradeDto) {
    const grade = await this.prisma.grades.findFirst({
      where: { id, tenant_id: tenantId },
    });

    if (!grade) {
      throw new DomainException(ErrorCode.RESOURCE_NOT_FOUND, `Grade with ID ${id} not found`, { gradeId: id });
    }

    return this.prisma.grades.update({
      where: { id },
      data: {
        marks_obtained: updateDto.marks_obtained,
        max_marks: updateDto.max_marks,
        letter_grade: updateDto.letter_grade,
        points: updateDto.points,
        remarks: updateDto.remarks,
        updated_at: new Date(),
      },
    });
  }

  async publish(id: string, tenantId: string, userId: string) {
    const grade = await this.prisma.grades.findFirst({
      where: { id, tenant_id: tenantId },
    });

    if (!grade) {
      throw new DomainException(ErrorCode.RESOURCE_NOT_FOUND, `Grade with ID ${id} not found`, { gradeId: id });
    }

    return this.prisma.grades.update({
      where: { id },
      data: {
        verified_by: userId,
        verified_at: new Date(),
        updated_at: new Date(),
      },
    });
  }

  async publishBulk(ids: string[], tenantId: string, userId: string) {
    return this.prisma.grades.updateMany({
      where: {
        id: { in: ids },
        tenant_id: tenantId,
      },
      data: {
        verified_by: userId,
        verified_at: new Date(),
        updated_at: new Date(),
      },
    });
  }

  async remove(id: string, tenantId: string) {
    const grade = await this.prisma.grades.findFirst({
      where: { id, tenant_id: tenantId },
    });

    if (!grade) {
      throw new DomainException(ErrorCode.RESOURCE_NOT_FOUND, `Grade with ID ${id} not found`, { gradeId: id });
    }

    // Hard delete since schema doesn't have deleted_at
    return this.prisma.grades.deleteMany({
      where: { id, tenant_id: tenantId },
    });
  }

  async upsert(dto: CreateGradeDto, userId: string) {
    // Use serializable transaction to prevent TOCTOU race condition
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.grades.findFirst({
        where: {
          student_id: dto.student_id,
          assessment_id: dto.assessment_id,
          tenant_id: dto.tenant_id,
        },
      });

      if (existing) {
        return tx.grades.update({
          where: { id: existing.id },
          data: {
            marks_obtained: dto.marks_obtained,
            letter_grade: dto.letter_grade,
            remarks: dto.remarks,
            updated_at: new Date(),
            entered_by: userId,
          },
        });
      } else {
        return tx.grades.create({
          data: {
            tenant_id: dto.tenant_id,
            student_id: dto.student_id,
            subject_id: dto.subject_id,
            assessment_id: dto.assessment_id,
            class_section_id: dto.class_id,
            term_id: dto.term_id,
            marks_obtained: dto.marks_obtained,
            max_marks: dto.max_marks,
            letter_grade: dto.letter_grade,
            points: dto.points,
            remarks: dto.remarks,
            entered_by: userId,
            entered_at: new Date(),
          },
        });
      }
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  }

  async bulkUpsert(dtos: CreateGradeDto[], userId: string) {
    return this.prisma.$transaction(async (tx) => {
      const results: Awaited<ReturnType<typeof this.create>>[] = [];
      for (const dto of dtos) {
        const existing = await tx.grades.findFirst({
          where: {
            student_id: dto.student_id,
            assessment_id: dto.assessment_id,
            tenant_id: dto.tenant_id,
          },
        });

        if (existing) {
          results.push(await tx.grades.update({
            where: { id: existing.id },
            data: {
              marks_obtained: dto.marks_obtained,
              letter_grade: dto.letter_grade,
              remarks: dto.remarks,
              updated_at: new Date(),
              entered_by: userId,
            },
          }));
        } else {
          results.push(await tx.grades.create({
            data: {
              tenant_id: dto.tenant_id,
              student_id: dto.student_id,
              subject_id: dto.subject_id,
              assessment_id: dto.assessment_id,
              class_section_id: dto.class_id,
              term_id: dto.term_id,
              marks_obtained: dto.marks_obtained,
              max_marks: dto.max_marks,
              letter_grade: dto.letter_grade,
              points: dto.points,
              remarks: dto.remarks,
              entered_by: userId,
              entered_at: new Date(),
            },
          }));
        }
      }
      return results;
    });
  }

  async getGradeStatistics(
    tenantId: string,
    classId: string,
    subjectId: string,
    assessmentId: string,
  ) {
    // Reuse logic or implement specific aggregation
    const grades = await this.prisma.grades.findMany({
      where: {
        tenant_id: tenantId,
        class_section_id: classId,
        subject_id: subjectId,
        assessment_id: assessmentId,
      },
      select: { marks_obtained: true, max_marks: true },
    });

    if (grades.length === 0) {
      return { count: 0, average: 0, passRate: 0 };
    }

    const total = grades.reduce((acc, g) => acc + Number(g.marks_obtained), 0);
    const passed = grades.filter(
      (g) => g.max_marks > 0 && Number(g.marks_obtained) / g.max_marks >= 0.5,
    ).length;

    return {
      count: grades.length,
      average: Math.round((total / grades.length) * 100) / 100,
      passRate: Math.round((passed / grades.length) * 100),
    };
  }

  // ... existing methods

  /**
   * Calculate letter grade from percentage using the tenant's configured grading system.
   * Falls back to hardcoded defaults if no grading system is configured.
   *
   * The grading system's grade_ranges JSON field is expected to be an array of:
   *   { letter: string, minScore: number, maxScore: number }
   * sorted by minScore descending.
   */
  private calculateLetterGrade(percentage: number, gradeRanges?: GradeRange[] | null): string {
    // Use configured grade ranges if available
    if (gradeRanges && Array.isArray(gradeRanges) && gradeRanges.length > 0) {
      // Sort by minScore descending so we match the highest applicable range first
      const sorted = [...gradeRanges].sort(
        (a, b) => (b.minScore ?? 0) - (a.minScore ?? 0),
      );
      for (const range of sorted) {
        if (percentage >= (range.minScore ?? 0)) {
          return range.letter ?? range.grade ?? 'N/A';
        }
      }
      // If percentage is below all ranges, return the last (lowest) grade
      const lowest = sorted[sorted.length - 1];
      return lowest?.letter ?? lowest?.grade ?? 'F';
    }

    // Hardcoded fallback
    if (percentage >= 90) return 'A';
    if (percentage >= 80) return 'B';
    if (percentage >= 70) return 'C';
    if (percentage >= 60) return 'D';
    if (percentage >= 50) return 'E';
    return 'F';
  }

  /**
   * Load the default grading system's grade_ranges for a tenant.
   * Returns null if no grading system is configured, triggering hardcoded fallback.
   */
  private async loadGradeRanges(tenantId: string): Promise<GradeRange[] | null> {
    // Try to find the default active grading system for this tenant
    const gradingSystem = await this.prisma.grading_systems.findFirst({
      where: {
        tenant_id: tenantId,
        is_active: true,
        is_default: true,
      },
    });

    // Fall back to any active grading system if no default
    const system = gradingSystem ?? await this.prisma.grading_systems.findFirst({
      where: {
        tenant_id: tenantId,
        is_active: true,
      },
    });

    if (!system?.grade_ranges) return null;

    // grade_ranges is stored as JSON — validate it's an array
    const ranges = system.grade_ranges as unknown;
    if (Array.isArray(ranges)) {
      return ranges as GradeRange[];
    }

    return null;
  }

  // ===========================================
  // ASSESSMENTS
  // ===========================================

  async createAssessment(data: CreateAssessmentDto, _userId: string) {
    return this.prisma.assessments.create({
      data: {
        tenant_id: data.tenant_id,
        name: data.name,
        type: data.type ?? 'exam', // Default to 'exam' if not provided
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
    if (!assessment) throw new DomainException(ErrorCode.GRADE_ASSESSMENT_NOT_FOUND, `Assessment ${id} not found`, { assessmentId: id });
    return assessment;
  }

  async updateAssessment(
    id: string,
    tenantId: string,
    data: UpdateAssessmentDto,
  ) {
    await this.findAssessmentById(id, tenantId); // Check existence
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
    await this.findAssessmentById(id, tenantId); // Check existence
    return this.prisma.assessments.deleteMany({ where: { id, tenant_id: tenantId } });
  }

  async getAssessmentStatistics(id: string, tenantId: string) {
    // Basic stats for an assessment
    // Using prisma aggregation
    const grades = await this.prisma.grades.findMany({
      where: { assessment_id: id, tenant_id: tenantId },
    });

    if (!grades.length) {
      return {
        count: 0,
        average: 0,
        highest: 0,
        lowest: 0,
        passRate: 0,
      };
    }

    const marks = grades.map((g) => Number(g.marks_obtained));
    const total = marks.reduce((a, b) => a + b, 0);
    const max = Math.max(...marks);
    const min = Math.min(...marks);
    const average = total / marks.length;

    // Assuming pass mark 50% of assessment max marks?
    // Need assessment max marks
    const assessment = await this.findAssessmentById(id, tenantId);
    const passMark = Number(assessment.max_marks || 100) * 0.5;
    const passed = marks.filter((m) => m >= passMark).length;
    return {
      count: grades.length,
      average: Number(average.toFixed(2)),
      highest: max,
      lowest: min,
      passRate: Number(((passed / grades.length) * 100).toFixed(2)),
    };
  }

  async updateAssessmentStatus(id: string, tenantId: string, status: string) {
    await this.findAssessmentById(id, tenantId);
    return this.prisma.assessments.update({
      where: { id },
      data: { status, updated_at: new Date() },
    });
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

  async verifyAssessmentAsHOD(
    id: string,
    approved: boolean,
    notes: string,
    userId: string,
    tenantId: string,
  ) {
    await this.findAssessmentById(id, tenantId);
    // Logic to verify. Maybe update status or add verification record
    // Since schema for verification is simple, we might just update status or notes.
    // For now, let's assume we update status to 'verified' if approved.
    if (approved) {
      return this.prisma.assessments.update({
        where: { id },
        data: { status: 'verified', updated_at: new Date() }, // Or custom field if exists
      });
    }
    // If rejected?
    return this.prisma.assessments.update({
      where: { id },
      data: { status: 'draft', updated_at: new Date() }, // Revert to draft?
    });
  }

  async verifyAssessmentAsExamOfficer(
    id: string,
    approved: boolean,
    notes: string,
    userId: string,
    tenantId: string,
  ) {
    // Similar to HOD
    await this.findAssessmentById(id, tenantId);
    if (approved) {
      return this.prisma.assessments.update({
        where: { id },
        data: { status: 'released', updated_at: new Date() }, // Final release?
      });
    }
    return null;
  }

  async releaseGrades(id: string, tenantId: string) {
    // Determine if we update all grades or just assessment status
    await this.findAssessmentById(id, tenantId);
    return this.prisma.assessments.update({
      where: { id },
      data: { status: 'released', updated_at: new Date() },
    });
  }

  async rejectAssessment(id: string, reason: string, tenantId: string) {
    await this.findAssessmentById(id, tenantId);
    return this.prisma.assessments.update({
      where: { id },
      data: { status: 'draft', updated_at: new Date() }, // Back to draft
    });
  }

  async importGrades(
    id: string,
    grades: { student_id: string; score: number }[],
    tenantId: string,
    userId: string,
  ) {
    const assessment = await this.findAssessmentById(id, tenantId);
    const gradeRanges = await this.loadGradeRanges(tenantId);
    let imported = 0;
    let errors = 0;
    const errorList: Array<{ row: number; message: string }> = [];

    for (const g of grades) {
      try {
        await this.upsert(
          {
            tenant_id: tenantId,
            student_id: g.student_id,
            subject_id: assessment.subject_id ?? '',
            assessment_id: assessment.id,
            class_id: assessment.class_section_id ?? '',
            term_id: assessment.term_id ?? '',
            marks_obtained: g.score,
            max_marks: Number(assessment.max_marks),
            letter_grade: this.calculateLetterGrade(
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
  // ===========================================
  // REPORTS & TRANSCRIPTS
  // ===========================================

  async generateReportCard(
    studentId: string,
    termId: string,
    tenantId: string,
  ) {
    // 1. Fetch Student Details (tenant-scoped)
    const student = await this.prisma.students.findFirst({
      where: { id: studentId, tenant_id: tenantId },
      select: {
        id: true,
        first_name: true,
        last_name: true,
        admission_number: true,
        student_enrollments: {
          where: { term_id: termId },
          take: 1,
          select: { class_sections: { select: { id: true, name: true } } },
        },
      },
    });

    if (!student) throw new DomainException(ErrorCode.STUDENT_NOT_FOUND, 'Student not found', { studentId });

    // 2. Fetch Term Details (tenant-scoped)
    const term = await this.prisma.terms.findFirst({
      where: { id: termId, tenant_id: tenantId },
    });

    // 3. Fetch Grades for Term
    const grades = await this.prisma.grades.findMany({
      where: {
        student_id: studentId,
        term_id: termId,
        tenant_id: tenantId,
      },
      include: {
        subjects: { select: { id: true, name: true, code: true } },
        assessments: {
          select: { id: true, name: true, type: true, max_marks: true },
        },
      },
      orderBy: { subjects: { name: 'asc' } },
      take: 1000, // Report generation - larger but still bounded
    });

    // 4. Aggregate by Subject
    const subjectResults = new Map<string, SubjectResult>();

    for (const grade of grades) {
      const subjectId = grade.subject_id;
      if (!subjectId) continue;

      if (!subjectResults.has(subjectId)) {
        subjectResults.set(subjectId, {
          subject: grade.subjects?.name ?? null,
          code: grade.subjects?.code ?? null,
          assessments: [],
          totalPoints: 0,
          totalMaxMarks: 0,
        });
      }

      const entry = subjectResults.get(subjectId)!;
      entry.assessments.push({
        assessment: grade.assessments?.name || 'Unknown',
        type: grade.assessments?.type,
        marks: Number(grade.marks_obtained),
        maxMarks: Number(grade.max_marks),
      });

      entry.totalPoints += Number(grade.marks_obtained);
      entry.totalMaxMarks += Number(grade.max_marks);
    }

    // 5. Load configured grading system for this tenant
    const gradeRanges = await this.loadGradeRanges(tenantId);

    // 6. Calculate Subject Totals & Grades
    const reportCardSubjects = Array.from(subjectResults.values()).map(
      (subj) => {
        const percentage =
          subj.totalMaxMarks > 0
            ? (subj.totalPoints / subj.totalMaxMarks) * 100
            : 0;

        return {
          ...subj,
          percentage: Math.round(percentage * 100) / 100,
          grade: this.calculateLetterGrade(percentage, gradeRanges),
        };
      },
    );

    // 7. Overall Stats
    const totalPercentage = reportCardSubjects.reduce(
      (acc, s) => acc + s.percentage,
      0,
    );
    const overallAverage =
      reportCardSubjects.length > 0
        ? Math.round((totalPercentage / reportCardSubjects.length) * 100) / 100
        : 0;

    return {
      student,
      term,
      generatedAt: new Date(),
      subjects: reportCardSubjects,
      summary: {
        average: overallAverage,
        grade: this.calculateLetterGrade(overallAverage, gradeRanges),
        subjectsCount: reportCardSubjects.length,
      },
    };
  }

  async generateTranscript(studentId: string, tenantId: string) {
    const student = await this.prisma.students.findFirst({
      where: { id: studentId, tenant_id: tenantId },
      include: {
        student_enrollments: {
          include: { class_sections: true },
          orderBy: { created_at: 'desc' },
          take: 1,
        },
      },
    });

    if (!student) throw new DomainException(ErrorCode.STUDENT_NOT_FOUND, 'Student not found', { studentId });

    const grades = await this.prisma.grades.findMany({
      where: { student_id: studentId, tenant_id: tenantId },
      include: {
        subjects: true,
        assessments: true,
      },
      orderBy: { created_at: 'asc' },
      take: 1000, // Transcript generation - larger but still bounded
    });

    const termIds = [...new Set(grades.map((g) => g.term_id).filter((id): id is string => Boolean(id)))];
    const terms = await this.prisma.terms.findMany({
      where: { id: { in: termIds }, tenant_id: tenantId },
    });
    const termMap = new Map(terms.map((t) => [t.id, t]));

    const transcript = new Map<string, TranscriptTermEntry>();

    for (const grade of grades) {
      if (!grade.term_id || !grade.subject_id) continue;

      const term = termMap.get(grade.term_id);
      if (!term) continue;

      if (!transcript.has(grade.term_id)) {
        transcript.set(grade.term_id, {
          termName: term.name,
          startDate: term.start_date,
          subjects: new Map<
            string,
            {
              name: string | null | undefined;
              code: string | null | undefined;
              totalPoints: number;
              totalMax: number;
            }
          >(),
        });
      }

      const termEntry = transcript.get(grade.term_id)!;

      if (!termEntry.subjects.has(grade.subject_id)) {
        termEntry.subjects.set(grade.subject_id, {
          name: grade.subjects?.name,
          code: grade.subjects?.code,
          totalPoints: 0,
          totalMax: 0,
        });
      }

      const subjEntry = termEntry.subjects.get(grade.subject_id)!;
      subjEntry.totalPoints += Number(grade.marks_obtained);
      subjEntry.totalMax += Number(grade.max_marks);
    }

    // Load configured grading system for this tenant
    const gradeRanges = await this.loadGradeRanges(tenantId);

    const history = Array.from(transcript.entries()).map(
      ([termId, data]: [string, TranscriptTermEntry]) => {
        const subjects = Array.from(data.subjects.values()).map((s) => {
          const pct = s.totalMax > 0 ? (s.totalPoints / s.totalMax) * 100 : 0;
          return {
            subject: s.name,
            code: s.code,
            percentage: Math.round(pct * 100) / 100,
            grade: this.calculateLetterGrade(pct, gradeRanges),
          };
        });

        const termAvg =
          subjects.length > 0
            ? subjects.reduce(
                (acc: number, s: { percentage: number }) => acc + s.percentage,
                0,
              ) / subjects.length
            : 0;

        return {
          termId,
          termName: data.termName,
          year: data.startDate ? new Date(data.startDate).getFullYear() : 'N/A',
          subjects,
          termAverage: Math.round(termAvg * 100) / 100,
        };
      },
    );

    return {
      student,
      generatedAt: new Date(),
      history,
      cumulativeAverage:
        history.length > 0
          ? Math.round(
              (history.reduce((a, b) => a + b.termAverage, 0) /
                history.length) *
                100,
            ) / 100
          : 0,
    };
  }
}
