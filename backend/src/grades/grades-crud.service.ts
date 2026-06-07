import { Injectable, Inject, forwardRef } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { CreateGradeDto } from './dto/create-grade.dto';
import { UpdateGradeDto } from './dto/update-grade.dto';
import { GradesUpsertService } from './grades-upsert.service';

// Grade range entry from the grading_systems.grade_ranges JSON field
export interface GradeRange {
  letter?: string;
  grade?: string;
  minScore?: number;
  maxScore?: number;
}

@Injectable()
export class GradesCrudService {
  constructor(
    private prisma: PrismaService,
    @Inject(forwardRef(() => AuditService)) private auditService: AuditService,
    private upsertService: GradesUpsertService,
  ) {}

  calculateLetterGrade(
    percentage: number,
    gradeRanges?: GradeRange[] | null,
  ): string {
    if (gradeRanges && Array.isArray(gradeRanges) && gradeRanges.length > 0) {
      const sorted = [...gradeRanges].sort(
        (a, b) => (b.minScore ?? 0) - (a.minScore ?? 0),
      );
      for (const range of sorted) {
        if (percentage >= (range.minScore ?? 0))
          return range.letter ?? range.grade ?? 'N/A';
      }
      const lowest = sorted[sorted.length - 1];
      return lowest?.letter ?? lowest?.grade ?? 'F';
    }
    if (percentage >= 90) return 'A';
    if (percentage >= 80) return 'B';
    if (percentage >= 70) return 'C';
    if (percentage >= 60) return 'D';
    if (percentage >= 50) return 'E';
    return 'F';
  }

  async loadGradeRanges(tenantId: string): Promise<GradeRange[] | null> {
    const gradingSystem = await this.prisma.grading_systems.findFirst({
      where: { tenant_id: tenantId, is_active: true, is_default: true },
    });
    const system =
      gradingSystem ??
      (await this.prisma.grading_systems.findFirst({
        where: { tenant_id: tenantId, is_active: true },
      }));
    if (!system?.grade_ranges) return null;
    const ranges = system.grade_ranges as unknown;
    if (Array.isArray(ranges)) return ranges as GradeRange[];
    return null;
  }

  async create(createDto: CreateGradeDto, userId: string) {
    const assessment = await this.prisma.assessments.findFirst({
      where: { id: createDto.assessment_id, tenant_id: createDto.tenant_id },
      select: { max_marks: true },
    });
    if (assessment && createDto.marks_obtained > assessment.max_marks) {
      throw new DomainException(
        ErrorCode.GRADE_OUT_OF_RANGE,
        `Marks obtained (${createDto.marks_obtained}) cannot exceed assessment max marks (${assessment.max_marks})`,
        {
          marksObtained: createDto.marks_obtained,
          maxMarks: assessment.max_marks,
        },
      );
    }
    const maxMarks = assessment?.max_marks ?? createDto.max_marks ?? 100;
    const percentage =
      maxMarks > 0 ? (createDto.marks_obtained / maxMarks) * 100 : 0;
    const letterGrade =
      createDto.letter_grade || this.calculateLetterGrade(percentage);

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
      changes: {
        marksObtained: createDto.marks_obtained,
        letterGrade,
        studentId: createDto.student_id,
      },
    });
    return grade;
  }

  async update(id: string, tenantId: string, updateDto: UpdateGradeDto) {
    const grade = await this.prisma.grades.findFirst({
      where: { id, tenant_id: tenantId },
    });
    if (!grade)
      throw new DomainException(
        ErrorCode.RESOURCE_NOT_FOUND,
        `Grade with ID ${id} not found`,
        { gradeId: id },
      );
    // A verified (published) grade is locked — it must be un-verified before it
    // can be changed, so results can't be silently altered after release.
    if (grade.verified_at)
      throw new DomainException(
        ErrorCode.GRADE_LOCKED,
        `Grade ${id} is verified and cannot be modified`,
        { gradeId: id },
      );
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
    if (!grade)
      throw new DomainException(
        ErrorCode.RESOURCE_NOT_FOUND,
        `Grade with ID ${id} not found`,
        { gradeId: id },
      );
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
      where: { id: { in: ids }, tenant_id: tenantId },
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
    if (!grade)
      throw new DomainException(
        ErrorCode.RESOURCE_NOT_FOUND,
        `Grade with ID ${id} not found`,
        { gradeId: id },
      );
    if (grade.verified_at)
      throw new DomainException(
        ErrorCode.GRADE_LOCKED,
        `Grade ${id} is verified and cannot be deleted`,
        { gradeId: id },
      );
    return this.prisma.grades.deleteMany({
      where: { id, tenant_id: tenantId },
    });
  }

  upsert(dto: CreateGradeDto, userId: string) {
    return this.upsertService.upsert(dto, userId);
  }
  bulkUpsert(dtos: CreateGradeDto[], userId: string) {
    return this.upsertService.bulkUpsert(dtos, userId);
  }
}
