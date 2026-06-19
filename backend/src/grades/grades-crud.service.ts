import { Injectable, Inject, forwardRef } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { CreateGradeDto } from './dto/create-grade.dto';
import { UpdateGradeDto } from './dto/update-grade.dto';
import { GradesUpsertService } from './grades-upsert.service';
import { GradesOwnershipService } from './grades-ownership.service';
import { scopeAndAuthorizeGradeWrites } from './grades-tenant-guard';
import { assertGradeMarksWithinAssessmentMax } from './grades-marks-guard.helper';
import {
  type GradeRange,
  calculateLetterGrade,
  loadGradeRanges,
} from './grades-scale.helper';

// Re-exported for backward compatibility with prior `GradeRange` import sites.
export type { GradeRange } from './grades-scale.helper';

@Injectable()
export class GradesCrudService {
  constructor(
    private prisma: PrismaService,
    @Inject(forwardRef(() => AuditService)) private auditService: AuditService,
    private upsertService: GradesUpsertService,
    private ownership: GradesOwnershipService,
  ) {}

  calculateLetterGrade(
    percentage: number,
    gradeRanges?: GradeRange[] | null,
  ): string {
    return calculateLetterGrade(percentage, gradeRanges);
  }

  async loadGradeRanges(tenantId: string): Promise<GradeRange[] | null> {
    return loadGradeRanges(this.prisma, tenantId);
  }

  async create(createDto: CreateGradeDto, userId: string, roles?: string[]) {
    // Anti cross-tenant: force caller tenant + verify the student is theirs.
    // Object-level auth: a plain teacher must be assigned to the (class,
    // subject) — assertCanImportMany (same check the PATCH path reuses) 403s
    // BEFORE any write; privileged roles bypass.
    await scopeAndAuthorizeGradeWrites(
      this.prisma,
      this.ownership,
      [createDto],
      userId,
      roles,
    );
    const assessmentMax = await assertGradeMarksWithinAssessmentMax(
      this.prisma,
      createDto.assessment_id,
      createDto.tenant_id,
      createDto.marks_obtained,
    );
    const maxMarks = assessmentMax ?? createDto.max_marks ?? 100;
    const percentage =
      maxMarks > 0 ? (createDto.marks_obtained / maxMarks) * 100 : 0;
    const letterGrade =
      createDto.letter_grade || this.calculateLetterGrade(percentage);

    const grade = await this.upsertService.createOrRestore({
      tenant_id: createDto.tenant_id,
      student_id: createDto.student_id,
      subject_id: createDto.subject_id,
      assessment_id: createDto.assessment_id,
      class_section_id: createDto.class_id,
      term_id: createDto.term_id,
      marks_obtained: createDto.marks_obtained,
      max_marks: maxMarks, // server divisor (not client) — DB percentage gen
      letter_grade: letterGrade,
      points: createDto.points,
      remarks: createDto.remarks,
      entered_by: userId,
      entered_at: new Date(),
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

  private async findGradeOrThrow(id: string, tenantId: string) {
    const grade = await this.prisma.grades.findFirst({
      where: { deleted_at: null, id, tenant_id: tenantId },
    });
    if (!grade)
      throw new DomainException(
        ErrorCode.RESOURCE_NOT_FOUND,
        `Grade with ID ${id} not found`,
        { gradeId: id },
      );
    return grade;
  }

  async update(id: string, tenantId: string, updateDto: UpdateGradeDto) {
    const grade = await this.findGradeOrThrow(id, tenantId);
    // A verified (published) grade is locked; un-verify before changing.
    if (grade.verified_at)
      throw new DomainException(
        ErrorCode.GRADE_LOCKED,
        `Grade ${id} is verified and cannot be modified`,
        { gradeId: id },
      );
    // Mirror the create-path guard: bound marks_obtained by the assessment max.
    const effectiveMarks = updateDto.marks_obtained ?? grade.marks_obtained;
    const assessmentMax = await assertGradeMarksWithinAssessmentMax(
      this.prisma,
      grade.assessment_id,
      tenantId,
      Number(effectiveMarks),
    );
    // R106: persist the SERVER-authoritative divisor (percentage is DB-generated
    // marks/max*100), never raw client max_marks — mirrors create/upsert/sync.
    return this.prisma.grades.update({
      where: { id },
      data: {
        marks_obtained: updateDto.marks_obtained,
        max_marks:
          assessmentMax ?? updateDto.max_marks ?? Number(grade.max_marks),
        letter_grade: updateDto.letter_grade,
        points: updateDto.points,
        remarks: updateDto.remarks,
        updated_at: new Date(),
      },
    });
  }

  async publish(id: string, tenantId: string, userId: string) {
    await this.findGradeOrThrow(id, tenantId);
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
      where: { id: { in: ids }, tenant_id: tenantId, deleted_at: null },
      data: {
        verified_by: userId,
        verified_at: new Date(),
        updated_at: new Date(),
      },
    });
  }

  async remove(id: string, tenantId: string) {
    const grade = await this.findGradeOrThrow(id, tenantId);
    if (grade.verified_at)
      throw new DomainException(
        ErrorCode.GRADE_LOCKED,
        `Grade ${id} is verified and cannot be deleted`,
        { gradeId: id },
      );
    // BDB-3: soft delete — same { count } shape callers rely on.
    return this.prisma.grades.updateMany({
      where: { id, tenant_id: tenantId, deleted_at: null },
      data: { deleted_at: new Date() },
    });
  }

  async upsert(dto: CreateGradeDto, userId: string, roles?: string[]) {
    await scopeAndAuthorizeGradeWrites(
      this.prisma,
      this.ownership,
      [dto],
      userId,
      roles,
    );
    return this.upsertService.upsert(dto, userId);
  }
  async bulkUpsert(dtos: CreateGradeDto[], userId: string, roles?: string[]) {
    await scopeAndAuthorizeGradeWrites(
      this.prisma,
      this.ownership,
      dtos,
      userId,
      roles,
    );
    return this.upsertService.bulkUpsert(dtos, userId);
  }
}
